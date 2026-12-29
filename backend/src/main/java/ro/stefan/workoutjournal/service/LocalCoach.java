package ro.stefan.workoutjournal.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class LocalCoach {
    private static final Pattern ANSWER = Pattern.compile("([A-Z])([1-9])");
    private final Semaphore slot = new Semaphore(1);
    private final Path bin;
    private final Path model;

    public LocalCoach(@Value("${JOURNAL_AI_DIR:${user.home}/.local/share/workoutjournal/ai}") String directory) {
        var root = Path.of(directory).toAbsolutePath();
        bin = root.resolve("runtime/build/bin");
        model = root.resolve("qwen.gguf");
    }

    public record Selection(int comparison, int suggestion) {}

    // Limit generation to valid indices. No generated numbers or instructions reach the user.
    public Optional<Selection> select(String prompt, int comparisons, int suggestions) {
        var cli = bin.resolve("llama-cli");
        if (!Files.isExecutable(cli) || !Files.isReadable(model) || !slot.tryAcquire()) return Optional.empty();
        Process process = null;
        try {
            String grammar = "root ::= [" + "ABCDEFGHIJKLMNOPQRSTUVWXYZ".substring(0, comparisons)
                    + "] [" + "123456789".substring(0, suggestions) + "]";
            var builder = new ProcessBuilder(cli.toString(), "-m", model.toString(), "-t", "6",
                    "-c", "2048", "-n", "5", "--temp", "0", "--no-conversation", "--no-display-prompt",
                    "--grammar", grammar, "-f", "/dev/stdin");
            builder.directory(bin.toFile());
            builder.environment().clear();
            builder.environment().put("LD_LIBRARY_PATH", bin.toString());
            builder.redirectError(ProcessBuilder.Redirect.DISCARD);
            process = builder.start();
            try (var input = process.getOutputStream()) {
                input.write(prompt.getBytes(StandardCharsets.UTF_8));
            }
            if (!process.waitFor(40, TimeUnit.SECONDS) || process.exitValue() != 0) return Optional.empty();
            String text = new String(process.getInputStream().readNBytes(256), StandardCharsets.UTF_8);
            var match = ANSWER.matcher(text.strip());
            if (!match.lookingAt()) return Optional.empty();
            int fact = match.group(1).charAt(0) - 'A';
            int goal = match.group(2).charAt(0) - '1';
            if (fact < comparisons && goal < suggestions) return Optional.of(new Selection(fact, goal));
        } catch (IOException ignored) {
            // The journal remains usable on machines without a compatible runtime.
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } finally {
            if (process != null && process.isAlive()) process.destroyForcibly();
            slot.release();
        }
        return Optional.empty();
    }
}
