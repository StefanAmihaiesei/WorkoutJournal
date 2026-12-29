package ro.stefan.workoutjournal.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import ro.stefan.workoutjournal.dto.CreateRoutineRequest;
import ro.stefan.workoutjournal.model.Routine;
import ro.stefan.workoutjournal.service.RoutineService;

import static org.springframework.http.HttpStatus.CREATED;

@RestController
@RequestMapping("/api/routines")
public class RoutineController {
    private final RoutineService routines;

    public RoutineController(RoutineService routines) {
        this.routines = routines;
    }

    @GetMapping
    public List<Routine> list() {
        return routines.getRoutines();
    }

    @GetMapping("/{id}")
    public Routine get(@PathVariable long id) {
        return routines.getRoutineById(id);
    }

    @PostMapping
    @ResponseStatus(CREATED)
    public Routine create(@Valid @RequestBody CreateRoutineRequest request) {
        return routines.create(request.name(), request.exercises());
    }

    public record Plan(@NotBlank @Size(max=100) @Pattern(regexp="[^\\x00]*") String name,
                       @NotNull @Size(max=100) List<@NotNull @Positive Long> exercises) {}
    public record Addition(@Positive long exerciseId, @Positive @Max(100) int position) {}

    @GetMapping("/{id}/exercises")
    public List<Long> exercises(@PathVariable long id) {
        return routines.exercises(id);
    }

    @PostMapping("/{id}/exercises")
    @ResponseStatus(CREATED)
    public void add(@PathVariable long id, @Valid @RequestBody Addition item) {
        routines.add(id, item.exerciseId(), item.position());
    }

    @PutMapping("/{id}")
    public void update(@PathVariable long id, @Valid @RequestBody Plan plan) {
        routines.update(id, plan.name(), plan.exercises());
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable long id) {
        routines.delete(id);
    }
}
