package com.examthala.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SafeHttpUrlValidatorTest {

    private final SafeHttpUrlValidator validator = new SafeHttpUrlValidator();

    @Test
    void acceptsValidHttpsAndHttpUrls() {
        assertThat(validator.isValid("https://www.tnpsc.gov.in", null)).isTrue();
        assertThat(validator.isValid("https://upsc.gov.in/examinations/notice?year=2026", null)).isTrue();
        assertThat(validator.isValid("http://localhost:3000/exams", null)).isTrue();
        assertThat(validator.isValid(null, null)).isTrue();
        assertThat(validator.isValid("", null)).isTrue();
    }

    @Test
    void rejectsUnsafeOrMalformedUrls() {
        assertThat(validator.isValid("javascript:alert(1)", null)).isFalse();
        assertThat(validator.isValid("data:text/html,<script>alert(1)</script>", null)).isFalse();
        assertThat(validator.isValid("ftp://example.com/file.pdf", null)).isFalse();
        assertThat(validator.isValid("https://", null)).isFalse();
        assertThat(validator.isValid("not a url", null)).isFalse();
    }
}
