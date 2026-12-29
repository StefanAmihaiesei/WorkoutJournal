package ro.stefan.workoutjournal.dto;

import jakarta.validation.constraints.*;
import java.util.List;

public record CreateRoutineRequest(@NotBlank @Size(max=100) @Pattern(regexp="[^\\x00]*") String name,
                                   @Size(max=100) List<@NotNull @Positive Long> exercises) {}
