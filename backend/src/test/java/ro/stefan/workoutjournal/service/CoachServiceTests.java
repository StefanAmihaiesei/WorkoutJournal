package ro.stefan.workoutjournal.service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.dto.ProgressPoint;
import ro.stefan.workoutjournal.dto.Workout.Mode;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CoachServiceTests {
    private final JournalService journal = mock(JournalService.class);
    private final LocalCoach ai = mock(LocalCoach.class);
    private final CoachService coach = new CoachService(journal, ai);

    private ProgressPoint point(long id, Mode mode, int reps) {
        return new ProgressPoint(id, Instant.ofEpochSecond(id), mode, 1, reps, BigDecimal.valueOf(50), reps);
    }

    @Test void filtersModesCachesOnlyAfterAuthorizationAndInvalidatesAfterFinish() {
        var a = point(1, Mode.bar, 8);
        var b = point(2, Mode.bar, 10);
        var c = point(3, Mode.side, 15);
        when(journal.progress(5)).thenReturn(List.of(a, b, c));
        when(ai.select(anyString(), eq(1), eq(3))).thenReturn(Optional.of(new LocalCoach.Selection(0, 1)));
        var result = coach.analyze(5, Mode.bar);
        assertTrue(result.ai());
        assertEquals(2, result.sessions());
        assertTrue(result.explanation().contains("2 repetări în plus"));
        assertTrue(result.suggestion().contains("11 repetări"));
        assertSame(result, coach.analyze(5, Mode.bar));
        verify(ai).select(anyString(), anyInt(), anyInt());
        when(journal.progress(5)).thenReturn(List.of(a, b, c, point(4, Mode.bar, 7)));
        assertEquals(3, coach.analyze(5, Mode.bar).sessions());
        when(journal.progress(5)).thenReturn(List.of());
        assertThrows(ResponseStatusException.class, () -> coach.analyze(5, Mode.bar));
    }

    @Test void unavailableModelIsNotPresentedAsAi() {
        var result = coach.evaluate(List.of(point(1, Mode.side, 9)));
        assertFalse(result.ai());
        assertTrue(result.explanation().contains("prim reper"));
        assertTrue(result.explanation().contains("50 kg/parte"));
        assertFalse(result.suggestion().contains("10 repetări"));
    }

    @Test void onlyTwelveRecentSessionsArePassedToModel() {
        var history = LongStream.rangeClosed(1, 15).mapToObj(i -> point(i, Mode.dumbbell, (int) i)).toList();
        when(journal.progress(5)).thenReturn(history);
        var result = coach.analyze(5, Mode.dumbbell);
        assertEquals(12, result.sessions());
        assertTrue(result.explanation().contains("kg/ganteră"));
        verify(ai).select(argThat(prompt -> !prompt.contains("50 3 1 3\n") && prompt.contains("50 15 1 15\n")),
                anyInt(), anyInt());
    }
}
