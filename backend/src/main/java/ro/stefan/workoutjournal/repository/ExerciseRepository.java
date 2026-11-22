package ro.stefan.workoutjournal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.stefan.workoutjournal.model.Exercise;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {
}
