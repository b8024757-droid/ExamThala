package com.examthala.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Validates that a URL uses an explicit http:// or https:// scheme and contains no whitespace,
 * rejecting dangerous schemes such as javascript: or data:.
 */
@Documented
@Constraint(validatedBy = SafeHttpUrlValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface SafeHttpUrl {

    String message() default "URL must be a valid http:// or https:// web address.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
