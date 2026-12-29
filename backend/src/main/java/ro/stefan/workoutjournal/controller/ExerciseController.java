package ro.stefan.workoutjournal.controller;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import ro.stefan.workoutjournal.dto.CreateExerciseRequest;
import ro.stefan.workoutjournal.dto.ProgressPoint;
import ro.stefan.workoutjournal.repository.ExerciseCatalog;
import ro.stefan.workoutjournal.repository.ExerciseCatalog.Item;
import ro.stefan.workoutjournal.service.ExerciseService;
import ro.stefan.workoutjournal.service.CoachService;
import ro.stefan.workoutjournal.dto.Workout.Mode;
import ro.stefan.workoutjournal.service.JournalService;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/exercises")
public class ExerciseController {
    private final ExerciseService exercises;
    private final JournalService journal;

    private final ExerciseCatalog catalog;
    private final CoachService coach;

    public ExerciseController(ExerciseService exercises, JournalService journal, ExerciseCatalog catalog, CoachService coach) {
        this.coach = coach;
        this.catalog = catalog;
        this.journal = journal;
        this.exercises = exercises;
    }

    @GetMapping
    public List<Item> list() {
        return exercises.getExercises().stream().map(catalog::describe).toList();
    }

    @GetMapping("/{id}")
    public Item get(@PathVariable long id) {
        return catalog.describe(exercises.getExerciseById(id));
    }

    @GetMapping("/{id}/progress")
    public List<ProgressPoint> progress(@PathVariable long id) {
        return journal.progress(id);
    }

    @PostMapping("/{id}/analysis")
    public CoachService.Analysis analyze(@PathVariable long id, @RequestParam Mode mode) {
        return coach.analyze(id, mode);
    }

    @PostMapping
    @ResponseStatus(CREATED)
    public Item create(@Valid @RequestBody CreateExerciseRequest request) {
        return catalog.describe(exercises.createExercise(request.name()));
    }
}
