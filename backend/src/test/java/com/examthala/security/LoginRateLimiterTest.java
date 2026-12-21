package com.examthala.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LoginRateLimiterTest {

    @Test
    void throttlesRepeatedAttemptsFromSameIpAndEmail() {
        AuthSecurityProperties props = new AuthSecurityProperties(5, 15, 48, 10, false);
        LoginRateLimiter limiter = new LoginRateLimiter(props);

        // Account limit is max(5, 10/2) = 5 per minute per IP+email
        for (int i = 0; i < 5; i++) {
            assertThat(limiter.allowAttempt("127.0.0.1", "staff@examthala.example")).isTrue();
        }
        assertThat(limiter.allowAttempt("127.0.0.1", "staff@examthala.example")).isFalse();
        // Different IP still permitted within its own bucket
        assertThat(limiter.allowAttempt("127.0.0.2", "staff@examthala.example")).isTrue();
    }
}
