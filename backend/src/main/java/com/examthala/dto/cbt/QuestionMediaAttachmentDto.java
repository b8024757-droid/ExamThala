package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record QuestionMediaAttachmentDto(
        @NotBlank @Pattern(regexp = "image|diagram|math|table", message = "Media type must be image, diagram, math, or table.")
        String type,
        @NotBlank @Size(max = 240) String label,
        @NotBlank @Size(max = 10000) String content,
        List<@Size(max = 200) String> tableHeaders,
        List<List<@Size(max = 500) String>> tableRows
) {
}
