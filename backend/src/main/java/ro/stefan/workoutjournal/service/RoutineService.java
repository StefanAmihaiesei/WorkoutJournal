package ro.stefan.workoutjournal.service;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.model.Routine;
import ro.stefan.workoutjournal.repository.PlanRepository;
import ro.stefan.workoutjournal.repository.RoutineRepository;

import static org.springframework.http.HttpStatus.*;

@Service
public class RoutineService {
    private final CurrentUser user;
    private final RoutineRepository routines;
    private final PlanRepository plans;

    public RoutineService(RoutineRepository routines, PlanRepository plans, CurrentUser user) {
        this.user = user;
        this.routines = routines;
        this.plans = plans;
    }

    public List<Routine> getRoutines() {
        return routines.findByOwnerIdOrderById(user.id());
    }

    public Routine getRoutineById(long id) {
        return routines.findByIdAndOwnerId(id, user.id()).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    @Transactional(readOnly = true)
    public List<Long> exercises(long id) {
        getRoutineById(id);
        return plans.exercises(id, user.id());
    }

    @Transactional
    public Routine create(String name, List<Long> exercises) {
        long owner = user.id();
        Routine routine = routines.save(new Routine(name, owner));
        if (exercises != null) insertAll(routine.getId(), owner, exercises);
        return routine;
    }

    private void insertAll(long id, long owner, List<Long> exercises) {
        if (!exercises.isEmpty() && plans.insertAll(id, owner, exercises) != exercises.size()) {
            throw new ResponseStatusException(CONFLICT, "Un exercițiu nu aparține contului.");
        }
    }

    private long lock(long id) {
        long owner = user.id();
        if (!plans.lock(id, owner)) throw new ResponseStatusException(NOT_FOUND);
        return owner;
    }

    @Transactional
    public void add(long id, long exerciseId, int position) {
        long owner = lock(id);
        if (!plans.add(id, owner, exerciseId, position)) throw new ResponseStatusException(CONFLICT);
    }

    @Transactional
    public void update(long id, String name, List<Long> exercises) {
        long owner = lock(id);
        getRoutineById(id).rename(name);
        plans.clear(id);
        insertAll(id, owner, exercises);
    }

    @Transactional
    public void delete(long id) {
        lock(id);
        plans.clear(id);
        routines.delete(getRoutineById(id));
    }
}
