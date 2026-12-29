package ro.stefan.workoutjournal.service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.dto.Workout;
import ro.stefan.workoutjournal.dto.Workout.*;
import ro.stefan.workoutjournal.model.Exercise;
import ro.stefan.workoutjournal.repository.ExerciseRepository;
import ro.stefan.workoutjournal.repository.WorkoutRepository;

import static org.springframework.http.HttpStatus.*;

@Service
public class WorkoutService {
    private final WorkoutRepository workouts;
    private final ExerciseRepository exercises;
    private final CurrentUser user;

    public WorkoutService(WorkoutRepository workouts, ExerciseRepository exercises, CurrentUser user) {
        this.workouts = workouts;
        this.exercises = exercises;
        this.user = user;
    }

    public List<Workout> list() {
        return workouts.list(user.id());
    }

    public Workout get(long id) {
        return workouts.get(user.id(), id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    private void validate(long owner, Snapshot data, boolean finish) {
        var ids = data.entries().stream().map(Entry::exerciseId).distinct().toList();
        Map<Long, String> catalog = exercises.findByOwnerIdAndIdIn(owner, ids).stream()
                .collect(Collectors.toMap(Exercise::getId, Exercise::getName));
        boolean confirmed = false;
        for (Entry entry : data.entries()) {
            if (!entry.name().equals(catalog.get(entry.exerciseId()))) {
                throw new ResponseStatusException(BAD_REQUEST, "Exercițiu invalid.");
            }
            for (Lift set : entry.sets()) {
                if (!set.done()) continue;
                if (set.weight() == null || set.reps() == null || (entry.mode() == Mode.bar && entry.bar() == null)) {
                    throw new ResponseStatusException(BAD_REQUEST, "Set confirmat incomplet.");
                }
                confirmed = true;
            }
        }
        if (finish && !confirmed) {
            throw new ResponseStatusException(BAD_REQUEST, "Confirmă cel puțin un set.");
        }
    }

    @Transactional
    public Workout start(Snapshot data) {
        long owner = user.id();
        validate(owner, data, false);
        return workouts.start(owner, data).orElseThrow(() -> new ResponseStatusException(CONFLICT));
    }

    @Transactional
    public int save(long id, int revision, boolean finish, Snapshot data) {
        long owner = user.id();
        validate(owner, data, finish);
        if (!workouts.save(owner, id, revision, finish, data)) {
            throw new ResponseStatusException(CONFLICT, "Verifică ultima versiune a antrenamentului.");
        }
        return revision + 1;
    }

    public void discard(long id, int revision) {
        if (!workouts.discard(user.id(), id, revision)) throw new ResponseStatusException(CONFLICT);
    }
}
