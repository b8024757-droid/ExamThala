package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.dto.LoginRequest;
import com.examthala.entity.User;
import com.examthala.exception.ConflictException;
import com.examthala.exception.UnauthorizedException;
import com.examthala.repository.SecurityAuditEventRepository;
import com.examthala.repository.UserRepository;
import com.examthala.service.AuthService;
import com.examthala.service.SuperAdminBootstrapService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.context.ActiveProfiles;

/**
 * Conditional end-to-end integration test requiring a live MySQL 8.0+ database
 * with Flyway V1, V2, and V3 migrations applied.
 *
 * Execute locally with:
 *   RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlAuthIntegrationTest
 */
@SpringBootTest
@ActiveProfiles("dev")
@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_INTEGRATION_TESTS", matches = "true")
class MySqlAuthIntegrationTest {

    @Autowired
    private SuperAdminBootstrapService bootstrapService;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SecurityAuditEventRepository securityAuditEventRepository;

    @Test
    void bootstrapRunsExactlyOnceAgainstMySqlAndPreventsDuplicates() {
        String email = "verify-bootstrap@examthala.example";
        String password = System.getenv("TEST_BOOTSTRAP_PASSWORD");
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("Set TEST_BOOTSTRAP_PASSWORD to a strong test password before running MySqlAuthIntegrationTest.");
        }

        User created = bootstrapService.bootstrapInitialSuperAdmin("Bootstrap Verify", email, password);
        assertThat(created.getId()).isNotBlank();
        assertThat(userRepository.findByEmailIgnoreCaseAndDeletedAtIsNull(email)).isPresent();
        var auditEvents = securityAuditEventRepository
                .findByEventTypeOrderByCreatedAtDesc("SUPER_ADMIN_BOOTSTRAPPED", PageRequest.of(0, 5))
                .getContent();
        assertThat(auditEvents).isNotEmpty();
        assertThat(auditEvents.getFirst().getActorUserId()).isEqualTo(created.getId());
        assertThat(auditEvents.getFirst().getTargetUserId()).isEqualTo(created.getId());
        assertThat(auditEvents.getFirst().getOutcome()).isEqualTo("SUCCESS");

        MockHttpServletRequest wrongPwdReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        wrongPwdReq.setRemoteAddr("127.0.0.1");
        assertThatThrownBy(() -> authService.login(new LoginRequest(email, "WrongPassword!1234"), wrongPwdReq))
                .isInstanceOf(UnauthorizedException.class)
                .hasFieldOrPropertyWithValue("errorCode", "INVALID_CREDENTIALS");

        MockHttpServletRequest loginReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        loginReq.setRemoteAddr("127.0.0.1");
        AuthService.AuthSessionResult session = authService.login(new LoginRequest(email, password), loginReq);
        assertThat(session.body().accessToken()).isNotBlank();
        assertThat(session.refreshCookie()).isNotNull();
        assertThat(session.body().user().id()).isEqualTo(created.getId());
        assertThat(session.body().user().status()).isEqualTo("active");
        assertThat(session.body().user().roles()).contains("SUPER_ADMIN");

        assertThatThrownBy(() -> bootstrapService.bootstrapInitialSuperAdmin("Second", "second@examthala.example", password))
                .isInstanceOf(ConflictException.class);
    }
}
