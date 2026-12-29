package ro.stefan.workoutjournal.service;

import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.dto.ProgressPoint;
import ro.stefan.workoutjournal.dto.Workout.Mode;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class CoachService {
    public record Analysis(boolean ai, int sessions, String explanation, String suggestion) {}
    private record Option(String description, String text) {}
    private record Key(long exercise, Mode mode, long workout) {}

    private final JournalService journal;
    private final LocalCoach model;
    private final Map<Key, Analysis> cache = Collections.synchronizedMap(new LinkedHashMap<>() {
        @Override protected boolean removeEldestEntry(Map.Entry<Key, Analysis> entry) {
            return size() > 128;
        }
    });

    public CoachService(JournalService journal, LocalCoach model) {
        this.journal = journal;
        this.model = model;
    }

    public Analysis analyze(long id, Mode mode) {
        // Verifies ownership before any cache access. Finished workouts are immutable.
        var history = journal.progress(id).stream().filter(p -> p.mode() == mode).toList();
        if (history.isEmpty()) throw new ResponseStatusException(NOT_FOUND);
        var key = new Key(id, mode, history.getLast().workoutId());
        var cached = cache.get(key);
        if (cached != null) return cached;
        var recent = history.subList(Math.max(0, history.size() - 12), history.size());
        var result = evaluate(recent);
        if (result.ai()) cache.put(key, result);
        return result;
    }

    private String weight(ProgressPoint p) {
        String unit = switch (p.mode()) {
            case side -> "kg/parte";
            case dumbbell -> "kg/ganteră";
            default -> "kg";
        };
        return p.bestWeight().stripTrailingZeros().toPlainString().replace('.', ',') + " " + unit;
    }

    private String peak(ProgressPoint p) {
        return weight(p) + " × " + p.repsAtBestWeight();
    }

    private String reps(int n) {
        return n == 1 ? "o repetare" : n + " repetări";
    }

    private String compare(ProgressPoint prior, ProgressPoint last) {
        int load = last.bestWeight().compareTo(prior.bestWeight());
        int delta = last.repsAtBestWeight() - prior.repsAtBestWeight();
        if (load == 0) {
            if (delta == 0) return "Ai repetat același rezultat la setul de vârf.";
            return "La aceeași greutate ai făcut " + reps(Math.abs(delta)) + (delta > 0 ? " în plus." : " în minus.");
        }
        if (delta == 0) return "Ai păstrat numărul de repetări cu o greutate " + (load > 0 ? "mai mare." : "mai mică.");
        if (load > 0 && delta > 0) return "Au crescut atât greutatea înregistrată, cât și repetările la vârf.";
        if (load < 0 && delta < 0) return "Ambele valori au scăzut. O singură comparație nu stabilește un regres.";
        return load > 0 ? "Ai folosit o greutate mai mare, dar ai făcut mai puține repetări. Compară și seturi la aceeași greutate."
                : "Ai făcut mai multe repetări cu o greutate mai mică. Seturile nu sunt direct comparabile.";
    }

    Analysis evaluate(List<ProgressPoint> points) {
        var last = points.getLast();
        var facts = new ArrayList<Option>();
        var goals = new ArrayList<Option>();
        var before = points.subList(0, points.size() - 1);
        var same = before.stream().filter(p -> p.bestWeight().compareTo(last.bestWeight()) == 0).toList();
        if (before.isEmpty()) {
            facts.add(new Option("Baseline only", "Ai un prim reper de " + peak(last)
                    + ". Pentru a observa o schimbare, ai nevoie de încă o ședință în același mod de notare."));
        } else {
            var previous = before.getLast();
            facts.add(new Option("Compare the latest two peaks",
                    "Față de ședința precedentă ai trecut de la " + peak(previous) + " la " + peak(last) + ". "
                            + compare(previous, last)));
            if (!same.isEmpty() && same.getLast() != previous) {
                var match = same.getLast();
                facts.add(new Option("Compare with the last equal load",
                        "Ultima dată la " + weight(last) + " ai făcut " + reps(match.repsAtBestWeight())
                        + ", iar acum " + reps(last.repsAtBestWeight()) + ". " + compare(match, last)));
            }
            if (points.size() >= 3) {
                var first = points.getFirst();
                facts.add(new Option("Compare first and last for the longer trend",
                        "În ultimele " + points.size() + " ședințe, setul de vârf a trecut de la "
                                + peak(first) + " la " + peak(last) + ". " + compare(first, last)));
            }
            if (last.sets() == previous.sets() && last.sets() > 1 && last.totalReps() != previous.totalReps()) {
                facts.add(new Option("Compare total reps across equal set counts",
                        "La același număr de seturi (" + last.sets() + "), ai trecut de la " + previous.totalReps()
                        + " la " + last.totalReps() + " repetări în total. Verifică și greutățile fiecărui set înainte de a compara volumul."));
            }
        }

        goals.add(new Option("Check reproducibility of the last peak",
                "Dacă te simți confortabil, repetă setul de " + peak(last)
                        + " cu aceeași tehnică și notează cât de solicitant a fost."));
        if (!same.isEmpty() && same.getLast().repsAtBestWeight() <= last.repsAtBestWeight()
                && last.repsAtBestWeight() < 9999) {
            goals.add(new Option("Try one more controlled rep at the same load",
                    "Păstrează " + weight(last) + ". Dacă ultimele repetări rămân controlate și mai ai rezervă, încearcă "
                            + (last.repsAtBestWeight() + 1) + " repetări într-un singur set."));
        }
        if (last.sets() > 1) {
            goals.add(new Option("Compare total reps with the same set count and loads",
                    "Păstrează cele " + last.sets() + " seturi și aceleași greutăți. Compară totalul cu cele "
                            + last.totalReps() + " repetări din ultima ședință."));
        }
        goals.add(new Option("Standardize rest and technique to improve comparability",
                "Folosește aceeași variantă de exercițiu și notează pauza de dinaintea setului la "
                        + weight(last) + ". Vei putea compara repetările în condiții similare."));

        var choice = model.select(prompt(points, facts, goals), facts.size(), goals.size());
        var selected = choice.orElse(new LocalCoach.Selection(0, 0));
        return new Analysis(choice.isPresent(), points.size(), facts.get(selected.comparison()).text(),
                goals.get(selected.suggestion()).text());
    }

    private String prompt(List<ProgressPoint> points, List<Option> facts, List<Option> goals) {
        var prompt = new StringBuilder("""
                <|im_start|>system
                Analyze a strength log. Select the most informative comparison and a practical next step.
                Prioritize equal loads for reps, long trends over single fluctuations, and repeatability for
                sparse or inconsistent data. Only favor an extra rep after consistent performance.
                Select one letter and one digit.<|im_end|>
                <|im_start|>user
                In chronological order: peak load, reps at peak, set count, total reps.
                """);
        for (var p : points) prompt.append(p.bestWeight()).append(' ').append(p.repsAtBestWeight())
                .append(' ').append(p.sets()).append(' ').append(p.totalReps()).append('\n');
        for (int i = 0; i < facts.size(); i++) prompt.append((char) ('A' + i)).append(' ').append(facts.get(i).description()).append('\n');
        for (int i = 0; i < goals.size(); i++) prompt.append(i + 1).append(' ').append(goals.get(i).description()).append('\n');
        return prompt.append("<|im_end|>\n<|im_start|>assistant\n").toString();
    }
}
