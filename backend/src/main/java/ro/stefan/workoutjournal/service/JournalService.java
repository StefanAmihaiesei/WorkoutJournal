package ro.stefan.workoutjournal.service;

import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.dto.JournalExport;
import ro.stefan.workoutjournal.dto.ProgressPoint;
import ro.stefan.workoutjournal.repository.*;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class JournalService {
    private final CurrentUser user;
    private final AccountRepository accounts;
    private final ExerciseRepository exercises;
    private final WorkoutRepository workouts;
    private final JournalRepository journal;

    public JournalService(CurrentUser user, AccountRepository accounts, ExerciseRepository exercises,
                          WorkoutRepository workouts, JournalRepository journal) {
        this.user = user;
        this.accounts = accounts;
        this.exercises = exercises;
        this.workouts = workouts;
        this.journal = journal;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public JournalExport export() {
        long owner = user.id();
        return new JournalExport(1, Instant.now(), accounts.username(owner), exercises.findByOwnerIdOrderById(owner),
                journal.plans(owner), workouts.list(owner));
    }

    public List<ProgressPoint> progress(long exerciseId) {
        long owner = user.id();
        if (exercises.findByIdAndOwnerId(exerciseId, owner).isEmpty()) throw new ResponseStatusException(NOT_FOUND);
        return journal.progress(owner, exerciseId);
    }
}
