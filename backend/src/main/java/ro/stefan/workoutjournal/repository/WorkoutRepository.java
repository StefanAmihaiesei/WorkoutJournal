package ro.stefan.workoutjournal.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import ro.stefan.workoutjournal.dto.Workout;
import ro.stefan.workoutjournal.dto.Workout.Snapshot;
import tools.jackson.databind.ObjectMapper;

@Repository
public class WorkoutRepository {
    private final JdbcTemplate db;
    private final ObjectMapper json;

    public WorkoutRepository(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    private Workout map(ResultSet rs, int index) throws SQLException {
        var finished = rs.getTimestamp("finished");
        return new Workout(rs.getLong("id"), rs.getInt("revision"), rs.getTimestamp("started").toInstant(),
                finished == null ? null : finished.toInstant(), json.readValue(rs.getString("snapshot"), Snapshot.class));
    }

    public List<Workout> list(long owner) {
        return db.query("SELECT * FROM workouts WHERE owner_id=? ORDER BY finished DESC NULLS FIRST, id DESC",
                this::map, owner);
    }

    public Optional<Workout> get(long owner, long id) {
        return db.query("SELECT * FROM workouts WHERE owner_id=? AND id=?", this::map, owner, id).stream().findFirst();
    }

    public Optional<Workout> start(long owner, Snapshot data) {
        return db.query("""
                INSERT INTO workouts(owner_id,snapshot) VALUES (?,?::jsonb)
                ON CONFLICT DO NOTHING RETURNING *
                """, this::map, owner, json.writeValueAsString(data)).stream().findFirst();
    }

    public boolean save(long owner, long id, int revision, boolean finish, Snapshot data) {
        String snapshot = json.writeValueAsString(data);
        int changed = db.update("""
                UPDATE workouts SET snapshot=?::jsonb, revision=revision+1,
                    finished=CASE WHEN ? THEN statement_timestamp() ELSE NULL END
                WHERE owner_id=? AND id=? AND revision=? AND finished IS NULL
                """, snapshot, finish, owner, id, revision);
        if (changed == 1) return true;

        // A concurrent identical PUT may have committed while UPDATE waited on its row lock.
        // Read a fresh PostgreSQL snapshot. A retry must match the entire last transition.
        return Boolean.TRUE.equals(db.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM workouts
                    WHERE owner_id=? AND id=? AND revision - 1 = ?
                    AND (finished IS NOT NULL)=? AND snapshot=?::jsonb)
                """, Boolean.class, owner, id, revision, finish, snapshot));
    }

    public boolean discard(long owner, long id, int revision) {
        return db.update("""
                DELETE FROM workouts WHERE owner_id=? AND id=? AND revision=? AND finished IS NULL
                """, owner, id, revision) == 1;
    }
}
