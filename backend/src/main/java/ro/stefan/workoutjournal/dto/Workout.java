package ro.stefan.workoutjournal.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record Workout(long id, int revision, Instant started, Instant finished, Snapshot data) {
    public enum Mode { total, dumbbell, bar, side }

    public record Lift(@Min(0) @Max(9999) BigDecimal weight,
                       @Min(1) @Max(9999) Integer reps, @NotNull Boolean done) {}

    public record Entry(@Positive long exerciseId, @NotBlank @Size(max=100) String name,
                        @NotNull Mode mode, @Min(0) @Max(999) BigDecimal bar,
                        @NotNull @Size(max=2000) @Pattern(regexp="[^\\x00]*") String note,
                        @NotNull @Size(max=100) List<@NotNull @Valid Lift> sets) {}

    public record Snapshot(@NotBlank @Size(max=100) @Pattern(regexp="[^\\x00]*") String name,
                           @NotNull @Size(max=100) List<@NotNull @Valid Entry> entries) {}
}
