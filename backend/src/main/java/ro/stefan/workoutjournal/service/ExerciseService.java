package ro.stefan.workoutjournal.service;

import org.springframework.stereotype.Service;
import ro.stefan.workoutjournal.model.Exercise;
import ro.stefan.workoutjournal.repository.ExerciseRepository;

import org.springframework.web.server.ResponseStatusException;
import java.util.List;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class ExerciseService {
    private final CurrentUser user;
    private final ExerciseRepository exerciseRepository;

    public ExerciseService(ExerciseRepository exerciseRepository, CurrentUser user) {
        this.user = user;
        this.exerciseRepository = exerciseRepository;
    }

    public List<Exercise> getExercises() {
        return exerciseRepository.findByOwnerIdOrderById(user.id());
    }

    public Exercise getExerciseById(Long id) {
        return exerciseRepository.findByIdAndOwnerId(id, user.id()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    public Exercise createExercise(String name) {
        Exercise exercise = new Exercise(name, user.id());
        return exerciseRepository.save(exercise);
    }
}
