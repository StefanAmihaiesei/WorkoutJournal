package ro.stefan.workoutjournal.controller;


import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.dto.CreateRoutineRequest;
import ro.stefan.workoutjournal.model.Routine;
import ro.stefan.workoutjournal.service.RoutineService;

import java.util.List;
@RestController
public class RoutineController {
    private final RoutineService routineService;
    public RoutineController(RoutineService routineService) {
        this.routineService = routineService;
    }

    @GetMapping("/api/routines")
    public List<Routine> getRoutines(){
        return routineService.getRoutines();
    }
    @GetMapping("/api/routines/{id}")
   public Routine getRoutineById(@PathVariable("id") Long id){
        Routine result = routineService.getRoutineById(id);
        if (result == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rutina nu exista!");
        }
        else
            return result;
    }
    @PostMapping("/api/routines")
    @ResponseStatus(HttpStatus.CREATED)
    public Routine createRoutine(@Valid @RequestBody CreateRoutineRequest request){
        return routineService.createRoutine(request.name());
    }
}
