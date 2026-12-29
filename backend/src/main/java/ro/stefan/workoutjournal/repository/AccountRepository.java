package ro.stefan.workoutjournal.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class AccountRepository {
    private final JdbcTemplate db;

    private final ExerciseCatalog catalog;

    public AccountRepository(JdbcTemplate db, ExerciseCatalog catalog) {
        this.catalog = catalog;
        this.db = db;
    }

    public record Login(long id, String passwordHash) {}

    public Optional<Login> login(String username) {
        return db.query("SELECT id,password_hash FROM accounts WHERE username=?",
                (rs, i) -> new Login(rs.getLong("id"), rs.getString("password_hash")), username)
                .stream().findFirst();
    }

    public String username(long id) {
        return db.queryForObject("SELECT username FROM accounts WHERE id=?", String.class, id);
    }

    @Transactional
    public Optional<Long> register(String username, String passwordHash, boolean claimLegacy) {
        List<Long> ids = db.queryForList("""
                INSERT INTO accounts(username,password_hash) VALUES (?,?) ON CONFLICT DO NOTHING RETURNING id
                """, Long.class, username, passwordHash);
        if (ids.isEmpty()) return Optional.empty();
        long owner = ids.getFirst();
        if (claimLegacy) {
            db.update("UPDATE exercises SET owner_id=? WHERE owner_id IS NULL", owner);
            db.update("UPDATE routines SET owner_id=? WHERE owner_id IS NULL", owner);
        }
        catalog.populate(owner);
        db.update("""
                INSERT INTO routines(owner_id,name)
                SELECT ?, seed.name FROM unnest(?::text[]) WITH ORDINALITY AS seed(name,position)
                WHERE NOT EXISTS (SELECT 1 FROM routines r WHERE r.owner_id=? AND r.name=seed.name)
                ORDER BY seed.position
                """, owner, new String[]{"Upper A", "Lower A", "Upper B", "Lower B"}, owner);
        return Optional.of(owner);
    }
}
