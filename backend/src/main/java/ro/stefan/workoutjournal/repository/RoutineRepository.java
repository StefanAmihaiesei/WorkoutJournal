package ro.stefan.workoutjournal.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.stefan.workoutjournal.model.Routine;

public interface RoutineRepository extends JpaRepository<Routine, Long> {
    java.util.List<Routine> findByOwnerIdOrderById(Long ownerId);
    java.util.Optional<Routine> findByIdAndOwnerId(Long id, Long ownerId);
}
