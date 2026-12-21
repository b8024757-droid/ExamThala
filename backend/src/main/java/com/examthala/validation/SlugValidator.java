package com.examthala.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.util.regex.Pattern;

public class SlugValidator implements ConstraintValidator<Slug, String> {

    private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9]+(?:-[a-z0-9]+)*$");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null) {
            return true; // Pair with @NotBlank when required
        }
        String trimmed = value.trim();
        return trimmed.length() >= 3 && trimmed.length() <= 180 && SLUG_PATTERN.matcher(trimmed).matches();
    }
}
