package ro.stefan.workoutjournal.repository;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ro.stefan.workoutjournal.model.Exercise;

@Component
public class ExerciseCatalog implements ApplicationRunner {
    public record Item(long id, String name, String group, String keywords) {}
    private record Template(String name, String group, String keywords) {}

    private final Map<String, Template> templates = new LinkedHashMap<>();
    private final JdbcTemplate db;

    public ExerciseCatalog(JdbcTemplate db) throws IOException {
        this.db = db;
        var source = new ClassPathResource("exercises.txt").getContentAsString(StandardCharsets.UTF_8);
        for (String line : source.lines().filter(s -> !s.isBlank()).toList()) {
            var fields = line.split("\\|", -1);
            if (fields.length != 3 || fields[0].isBlank() || fields[0].length() > 100 ||
                    templates.putIfAbsent(key(fields[0]), new Template(fields[0], fields[1], fields[2])) != null) {
                throw new IllegalStateException("Invalid exercise template: " + line);
            }
        }
    }

    private String key(String name) {
        return name.strip().toLowerCase(Locale.ROOT);
    }

    public Item describe(Exercise exercise) {
        var template = templates.get(key(exercise.getName()));
        return new Item(exercise.getId(), exercise.getName(), template == null ? "Personale" : template.group(),
                template == null ? "" : template.keywords());
    }

    // Same transaction as registration. Existing rows, including imported names, keep their IDs.
    public void populate(long owner) {
        db.queryForObject("SELECT id FROM accounts WHERE id=? FOR UPDATE", Long.class, owner);
        String[] names = templates.values().stream().map(Template::name).toArray(String[]::new);
        db.update("""
                INSERT INTO exercises(owner_id,name)
                SELECT ?, seed.name FROM unnest(?::text[]) WITH ORDINALITY AS seed(name,position)
                WHERE NOT EXISTS (SELECT 1 FROM exercises e
                    WHERE e.owner_id=? AND lower(btrim(e.name))=lower(seed.name))
                ORDER BY seed.position
                """, owner, names, owner);
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        db.queryForList("SELECT id FROM accounts ORDER BY id", Long.class).forEach(this::populate);
    }
}
