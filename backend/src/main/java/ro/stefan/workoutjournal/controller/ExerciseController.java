package ro.stefan.workoutjournal.controller;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import ro.stefan.workoutjournal.dto.CreateExerciseRequest;
import ro.stefan.workoutjournal.model.Exercise;
import ro.stefan.workoutjournal.service.ExerciseService;

import java.util.List;
@RestController
public class ExerciseController {
    private final ExerciseService exerciseService;
    public ExerciseController(ExerciseService exerciseService){
        this.exerciseService = exerciseService;
    }
    @GetMapping("/api/exercises")
    public List<Exercise> getExercises(){
        return exerciseService.getExercises();
    }
    @GetMapping("/api/exercises/{id}")
    public Exercise getExerciseById(@PathVariable("id") Long id){
       Exercise result = exerciseService.getExerciseById(id);
       if (result == null){
           throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exercitiul nu exista");
       }
       else
           return result;
    }
    @PostMapping("/api/exercises")
    @ResponseStatus(HttpStatus.CREATED)
    public Exercise createExercise(@Valid @RequestBody CreateExerciseRequest request){
            return exerciseService.createExercise(request.name());
    }
}
