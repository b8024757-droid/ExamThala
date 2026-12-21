package com.examthala.validation;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class SlugValidatorTest {

    private final SlugValidator validator = new SlugValidator();

    @Test
    void acceptsValidSlugs() {
        assertTrue(validator.isValid("tnpsc-group-2", null));
        assertTrue(validator.isValid("upsc-cse-2026", null));
        assertTrue(validator.isValid("ssc", null));
        assertTrue(validator.isValid(null, null));
    }

    @Test
    void rejectsInvalidSlugs() {
        assertFalse(validator.isValid("ab", null));
        assertFalse(validator.isValid("TNPSC-Group-2", null));
        assertFalse(validator.isValid("-leading-hyphen", null));
        assertFalse(validator.isValid("trailing-hyphen-", null));
        assertFalse(validator.isValid("has space", null));
        assertFalse(validator.isValid("bad_underscore", null));
    }
}
