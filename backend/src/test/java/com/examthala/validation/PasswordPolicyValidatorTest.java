package com.examthala.validation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PasswordPolicyValidatorTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "StrongPass#2026!",
            "ExamThala@Admin99",
            "Aa1!abcdefgh"
    })
    void acceptsStrongPasswords(String password) {
        assertThat(StrongPasswordValidator.isStrong(password)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "",
            "   ",
            "Short#1a",
            "alllowercase123!",
            "ALLUPPERCASE123!",
            "NoDigitsHere!@#",
            "NoSpecialChars123"
    })
    void rejectsWeakPasswords(String password) {
        assertThat(StrongPasswordValidator.isStrong(password)).isFalse();
    }

    @Test
    void rejectsNullOrExcessivelyLongPassword() {
        assertThat(StrongPasswordValidator.isStrong(null)).isFalse();
        assertThat(StrongPasswordValidator.isStrong("Aa1!" + "x".repeat(125))).isFalse();
    }
}
