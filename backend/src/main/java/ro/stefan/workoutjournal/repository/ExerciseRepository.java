package ro.stefan.workoutjournal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.stefan.workoutjournal.model.Exercise;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {
    java.util.List<Exercise> findByOwnerIdOrderById(Long ownerId);
    java.util.Optional<Exercise> findByIdAndOwnerId(Long id, Long ownerId);
    java.util.List<Exercise> findByOwnerIdAndIdIn(Long ownerId, java.util.Collection<Long> ids);
}
