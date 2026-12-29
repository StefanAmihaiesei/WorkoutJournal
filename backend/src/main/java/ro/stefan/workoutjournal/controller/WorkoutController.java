package ro.stefan.workoutjournal.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.stefan.workoutjournal.dto.Workout;
import ro.stefan.workoutjournal.dto.Workout.Snapshot;
import ro.stefan.workoutjournal.service.WorkoutService;

@RestController
@RequestMapping("/api/workouts")
public class WorkoutController {
    private final WorkoutService workouts;

    public WorkoutController(WorkoutService workouts) {
        this.workouts = workouts;
    }

    @GetMapping
    public List<Workout> list() {
        return workouts.list();
    }

    @GetMapping("/{id}")
    public Workout get(@PathVariable long id) {
        return workouts.get(id);
    }

    @PostMapping
    public ResponseEntity<Workout> start(@Valid @RequestBody Snapshot data) {
        Workout created = workouts.start(data);
        return ResponseEntity.created(URI.create("/api/workouts/" + created.id())).body(created);
    }

    public record Saved(int revision) {}

    @PutMapping("/{id}")
    public Saved save(@PathVariable long id, @RequestParam @Min(0) int revision,
                      @RequestParam boolean finish, @Valid @RequestBody Snapshot data) {
        return new Saved(workouts.save(id, revision, finish, data));
    }

    @DeleteMapping("/{id}")
    public void discard(@PathVariable long id, @RequestParam @Min(0) int revision) {
        workouts.discard(id, revision);
    }
}
