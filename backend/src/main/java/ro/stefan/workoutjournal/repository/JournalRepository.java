package ro.stefan.workoutjournal.repository;

import java.util.Arrays;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import ro.stefan.workoutjournal.dto.Workout.Mode;
import ro.stefan.workoutjournal.dto.JournalExport.Plan;
import ro.stefan.workoutjournal.dto.ProgressPoint;

@Repository
public class JournalRepository {
    private final JdbcTemplate db;

    public JournalRepository(JdbcTemplate db) {
        this.db = db;
    }

    public List<Plan> plans(long owner) {
        return db.query("""
                SELECT r.id, r.name, ARRAY(
                    SELECT e.id FROM routine_exercises re JOIN exercises e ON e.id=re.exercise_id
                    WHERE re.routine_id=r.id AND e.owner_id=r.owner_id ORDER BY re.position
                ) AS exercises
                FROM routines r WHERE r.owner_id=? ORDER BY r.id
                """, (rs, i) -> new Plan(rs.getLong("id"), rs.getString("name"),
                        Arrays.asList((Long[]) rs.getArray("exercises").getArray())), owner);
    }

    public List<ProgressPoint> progress(long owner, long exerciseId) {
        return db.query("""
                SELECT workout_id, finished, mode, count(*) AS sets, sum(reps) AS total_reps,
                       max(kg) AS best_weight, (array_agg(reps ORDER BY kg DESC, reps DESC))[1] AS best_reps
                FROM journal_sets WHERE owner_id=? AND exercise_id=?
                GROUP BY workout_id, finished, mode ORDER BY finished, workout_id, mode
                """, (rs, i) -> new ProgressPoint(rs.getLong("workout_id"), rs.getTimestamp("finished").toInstant(),
                        Mode.valueOf(rs.getString("mode")), rs.getInt("sets"), rs.getInt("total_reps"),
                        rs.getBigDecimal("best_weight"), rs.getInt("best_reps")), owner, exerciseId);
    }
}
