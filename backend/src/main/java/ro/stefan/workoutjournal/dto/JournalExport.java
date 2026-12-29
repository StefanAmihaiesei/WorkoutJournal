package ro.stefan.workoutjournal.dto;

import java.time.Instant;
import java.util.List;
import ro.stefan.workoutjournal.model.Exercise;

public record JournalExport(int version, Instant exportedAt, String username, List<Exercise> exercises,
                            List<Plan> routines, List<Workout> workouts) {
    public record Plan(long id, String name, List<Long> exercises) {}
}
