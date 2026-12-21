package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.entity.User;
import com.examthala.exception.ConflictException;
import com.examthala.repository.SecurityAuditEventRepository;
import com.examthala.repository.UserRepository;
import com.examthala.service.SuperAdminBootstrapService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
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

        assertThatThrownBy(() -> bootstrapService.bootstrapInitialSuperAdmin("Second", "second@examthala.example", password))
                .isInstanceOf(ConflictException.class);
    }
}
