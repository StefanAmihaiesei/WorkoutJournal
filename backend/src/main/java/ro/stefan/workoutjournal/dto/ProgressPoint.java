package ro.stefan.workoutjournal.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProgressPoint(long workoutId, Instant finished, Workout.Mode mode, int sets, int totalReps,
                            BigDecimal bestWeight, int repsAtBestWeight) {}
