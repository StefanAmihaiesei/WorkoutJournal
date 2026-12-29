package ro.stefan.workoutjournal.repository;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PlanRepository {
    private final JdbcTemplate db;

    public PlanRepository(JdbcTemplate db) {
        this.db = db;
    }

    public boolean lock(long id, long owner) {
        return !db.queryForList("SELECT id FROM routines WHERE id=? AND owner_id=? FOR UPDATE",
                Long.class, id, owner).isEmpty();
    }

    public List<Long> exercises(long id, long owner) {
        return db.queryForList("""
                SELECT e.id FROM routine_exercises re
                JOIN exercises e ON e.id=re.exercise_id
                JOIN routines r ON r.id=re.routine_id AND r.owner_id=e.owner_id
                WHERE r.id=? AND r.owner_id=? ORDER BY re.position
                """, Long.class, id, owner);
    }

    public boolean add(long id, long owner, long exerciseId, int position) {
        return db.update("""
                INSERT INTO routine_exercises(routine_id,exercise_id,position)
                SELECT ?,id,? FROM exercises WHERE id=? AND owner_id=?
                ON CONFLICT DO NOTHING
                """, id, position, exerciseId, owner) == 1;
    }

    public int insertAll(long id, long owner, List<Long> exercises) {
        // WITH ORDINALITY keeps the requested order, including repeated exercises.
        return db.update("""
                INSERT INTO routine_exercises(routine_id,exercise_id,position)
                SELECT ?, e.id, item.position
                FROM unnest(?::bigint[]) WITH ORDINALITY AS item(id,position)
                JOIN exercises e ON e.id=item.id AND e.owner_id=?
                """, id, exercises.toArray(Long[]::new), owner);
    }

    public void clear(long id) {
        db.update("DELETE FROM routine_exercises WHERE routine_id=?", id);
    }
}
