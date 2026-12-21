package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.AuditEntryResponse;
import com.examthala.entity.AuditLog;
import com.examthala.entity.SecurityAuditEvent;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.AuditLogRepository;
import com.examthala.repository.SecurityAuditEventRepository;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

class AuditLogServiceTest {

    @Test
    @SuppressWarnings("unchecked")
    void mergesEditorialAndSecurityLogsSortedDescAndRedactsSecretsAndOmitsRawIp() {
        AuditLogRepository auditRepo = mock(AuditLogRepository.class);
        SecurityAuditEventRepository secRepo = mock(SecurityAuditEventRepository.class);
        AuditLogService service = new AuditLogService(
                auditRepo, secRepo, new ContentMapper(), new ContentQueryHelper()
        );

        Instant t1 = Instant.parse("2026-06-01T10:00:00Z");
        Instant t2 = Instant.parse("2026-06-01T11:00:00Z");

        AuditLog editorial = new AuditLog();
        editorial.setId("a-1");
        editorial.setActorName("Editor Priya");
        editorial.setActorRole("Content Editor");
        editorial.setAction("EXAM_UPDATED");
        editorial.setEntityType("examination");
        editorial.setEntityTitle("TNPSC Group 2");
        editorial.setSummary("Updated summary with token=supersecret123 and password=myPass!");
        editorial.setCreatedAt(t1);

        SecurityAuditEvent sec = new SecurityAuditEvent();
        sec.setId("s-1");
        sec.setActorEmail("admin@examthala.example");
        sec.setActorRole("SUPER_ADMIN");
        sec.setEventType("USER_LOGIN_FAILED");
        sec.setEntityType("user");
        sec.setOutcome("DENIED");
        sec.setSummary("Failed login attempt api_key=abc12345");
        sec.setIpAddress("203.0.113.55");
        sec.setUserAgent("Mozilla/5.0 SecretAgent");
        sec.setCreatedAt(t2);

        when(auditRepo.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(editorial)));
        when(secRepo.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(sec)));

        PagedResponse<AuditEntryResponse> page = service.listUnifiedAuditLogs(
                "all", null, null, null, null, null, null, 0, 10
        );

        assertThat(page.totalElements()).isEqualTo(2L);
        assertThat(page.content()).hasSize(2);
        // Most recent (security event at t2) first
        assertThat(page.content().get(0).id()).isEqualTo("s-1");
        assertThat(page.content().get(0).summary()).contains("api_key=[REDACTED]");
        assertThat(page.content().get(0).summary()).doesNotContain("abc12345");
        assertThat(page.content().get(0).toString()).doesNotContain("203.0.113.55").doesNotContain("SecretAgent");

        assertThat(page.content().get(1).id()).isEqualTo("a-1");
        assertThat(page.content().get(1).summary()).contains("token=[REDACTED]").contains("password=[REDACTED]");
        assertThat(page.content().get(1).summary()).doesNotContain("supersecret123").doesNotContain("myPass!");
    }
}
