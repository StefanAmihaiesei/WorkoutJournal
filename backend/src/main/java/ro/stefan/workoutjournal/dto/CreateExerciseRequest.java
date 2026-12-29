package ro.stefan.workoutjournal.dto;

import jakarta.validation.constraints.*;

public record CreateExerciseRequest(@NotBlank @Size(max=100) @Pattern(regexp="[^\\x00]*") String name) {}
