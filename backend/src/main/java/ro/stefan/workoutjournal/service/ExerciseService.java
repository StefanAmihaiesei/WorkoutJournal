package ro.stefan.workoutjournal.service;
import org.springframework.stereotype.Service;
import ro.stefan.workoutjournal.model.Exercise;
import ro.stefan.workoutjournal.repository.ExerciseRepository;

import java.util.List;
@Service
public class ExerciseService {
    private final ExerciseRepository exerciseRepository;
    public ExerciseService(ExerciseRepository exerciseRepository){
        this.exerciseRepository = exerciseRepository;
    }
    public List<Exercise> getExercises(){
        return exerciseRepository.findAll();
    }
    public Exercise getExerciseById(Long id) {
        return exerciseRepository.findById(id).orElse(null);
    }

    public Exercise createExercise(String name){
        Exercise exercise = new Exercise(name);
        return exerciseRepository.save(exercise);
    }
}
