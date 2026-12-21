package com.examthala.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.jsonwebtoken.JwtException;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private String secret;
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        byte[] randomKey = new byte[48];
        for (int i = 0; i < randomKey.length; i++) {
            randomKey[i] = (byte) (i + 17);
        }
        secret = Base64.getEncoder().encodeToString(randomKey);
        JwtProperties properties = new JwtProperties(secret, "examthala-api", "examthala-admin", 15, 7);
        jwtService = new JwtService(properties);
    }

    @Test
    void issuesAndValidatesTokenWithExpectedClaims() {
        JwtService.IssuedAccessToken issued = jwtService.issueAccessToken(
                "user-123",
                "admin@examthala.example",
                3,
                List.of("SUPER_ADMIN"),
                List.of("users:manage", "audit_logs:read")
        );

        JwtService.ParsedAccessToken parsed = jwtService.parseAndValidate(issued.token());
        assertThat(parsed.userId()).isEqualTo("user-123");
        assertThat(parsed.email()).isEqualTo("admin@examthala.example");
        assertThat(parsed.tokenVersion()).isEqualTo(3);
        assertThat(parsed.roles()).containsExactly("SUPER_ADMIN");
        assertThat(parsed.permissions()).containsExactly("users:manage", "audit_logs:read");
        assertThat(issued.expiresInSeconds()).isEqualTo(900L);
    }

    @Test
    void rejectsTokenSignedWithDifferentKey() {
        JwtProperties otherProps = new JwtProperties(
                Base64.getEncoder().encodeToString("different-key-bytes-must-be-at-least-32-bytes-long!".getBytes()),
                "examthala-api",
                "examthala-admin",
                15,
                7
        );
        JwtService otherService = new JwtService(otherProps);
        String foreignToken = otherService.issueAccessToken(
                "user-123", "a@b.com", 0, List.of("SUPER_ADMIN"), List.of("users:manage")).token();

        assertThatThrownBy(() -> jwtService.parseAndValidate(foreignToken))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsWrongAudienceAndIssuer() {
        JwtService wrongAudience = new JwtService(new JwtProperties(secret, "examthala-api", "other-aud", 15, 7));
        String tokenWrongAud = wrongAudience.issueAccessToken("u1", "a@b.com", 0, List.of(), List.of()).token();
        assertThatThrownBy(() -> jwtService.parseAndValidate(tokenWrongAud))
                .isInstanceOf(JwtException.class);

        JwtService wrongIssuer = new JwtService(new JwtProperties(secret, "other-iss", "examthala-admin", 15, 7));
        String tokenWrongIss = wrongIssuer.issueAccessToken("u1", "a@b.com", 0, List.of(), List.of()).token();
        assertThatThrownBy(() -> jwtService.parseAndValidate(tokenWrongIss))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsMissingOrWeakSecret() {
        assertThatThrownBy(() -> new JwtService(new JwtProperties("", "iss", "aud", 15, 7)))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService(new JwtProperties("too-short", "iss", "aud", 15, 7)))
                .isInstanceOf(IllegalStateException.class);
    }
}
