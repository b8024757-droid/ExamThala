package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.config.AppProperties;
import com.examthala.dto.platform.ContactEnquiryResponse;
import com.examthala.dto.platform.ContactEnquirySubmittedResponse;
import com.examthala.dto.platform.SubmitContactEnquiryRequest;
import com.examthala.dto.platform.UpdateContactEnquiryStatusRequest;
import com.examthala.entity.ContactEnquiry;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.TooManyRequestsException;
import com.examthala.repository.ContactEnquiryRepository;
import com.examthala.security.AuthenticatedUser;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class ContactEnquiryServiceTest {

    private ContactEnquiryRepository repository;
    private AuditLogService auditLogService;
    private ContactEnquiryService service;

    @BeforeEach
    void setUp() {
        repository = mock(ContactEnquiryRepository.class);
        auditLogService = mock(AuditLogService.class);
        AppProperties props = new AppProperties(
                "ExamThala", "1.0", null, null, null, null, null,
                new AppProperties.ContactProperties(2, 2, false)
        );
        ContactEnquiryRateLimiter rateLimiter = new ContactEnquiryRateLimiter(props);
        service = new ContactEnquiryService(repository, rateLimiter, props, auditLogService, new ContentQueryHelper());
    }

    @Test
    void persistsValidEnquiryWithHonestNotConfiguredEmailStatusAndHashedIp() {
        when(repository.saveAndFlush(any(ContactEnquiry.class))).thenAnswer(inv -> {
            ContactEnquiry e = inv.getArgument(0);
            e.setId(UUID.randomUUID().toString());
            e.setCreatedAt(Instant.now());
            return e;
        });

        ContactEnquirySubmittedResponse receipt = service.submitEnquiry(
                new SubmitContactEnquiryRequest(
                        "Anitha Raman",
                        "Anitha@Example.com",
                        "Syllabus or Resource Request",
                        "Please add the updated TNPSC Group 2 mains syllabus notes.",
                        ""
                ),
                "203.0.113.10"
        );

        assertThat(receipt.status()).isEqualTo("new");
        assertThat(receipt.emailDeliveryStatus()).isEqualTo("not_configured");
        assertThat(receipt.message()).contains("not configured");

        ArgumentCaptor<ContactEnquiry> captor = ArgumentCaptor.forClass(ContactEnquiry.class);
        verify(repository).saveAndFlush(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("anitha@example.com");
        assertThat(captor.getValue().getIpHash()).isNotBlank().doesNotContain("203.0.113.10");
    }

    @Test
    void rejectsHoneypotSpamSubmissions() {
        assertThatThrownBy(() -> service.submitEnquiry(
                new SubmitContactEnquiryRequest(
                        "Bot User",
                        "bot@example.com",
                        "General Enquiry",
                        "Automated message trying to submit through hidden field.",
                        "https://spam.example"
                ),
                "198.51.100.5"
        )).isInstanceOf(BadRequestException.class);

        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void enforcesSlidingWindowRateLimitPerIpAndEmail() {
        when(repository.saveAndFlush(any(ContactEnquiry.class))).thenAnswer(inv -> {
            ContactEnquiry e = inv.getArgument(0);
            e.setId(UUID.randomUUID().toString());
            e.setCreatedAt(Instant.now());
            return e;
        });

        SubmitContactEnquiryRequest valid = new SubmitContactEnquiryRequest(
                "Karthik S",
                "karthik@example.com",
                "Mock Test Feedback",
                "Question 12 in Group 4 mock test has an unclear Tamil option.",
                ""
        );

        service.submitEnquiry(valid, "198.51.100.20");
        service.submitEnquiry(valid, "198.51.100.20");

        assertThatThrownBy(() -> service.submitEnquiry(valid, "198.51.100.20"))
                .isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void updatesStatusRecordsHandlerAndAuditLog() {
        ContactEnquiry existing = new ContactEnquiry();
        existing.setId("enq-1");
        existing.setFullName("Anitha");
        existing.setEmail("anitha@example.com");
        existing.setTopic("General Enquiry");
        existing.setMessage("Follow-up regarding resource availability.");
        existing.setStatus("new");
        existing.setEmailDeliveryStatus("not_configured");
        when(repository.findById("enq-1")).thenReturn(Optional.of(existing));
        when(repository.saveAndFlush(any(ContactEnquiry.class))).thenAnswer(inv -> inv.getArgument(0));

        AuthenticatedUser admin = new AuthenticatedUser(
                "u-admin", "admin@examthala.example", "Admin", 0,
                "SUPER_ADMIN", "Super Admin", List.of("SUPER_ADMIN"), List.of("settings:write")
        );

        ContactEnquiryResponse updated = service.updateStatus(
                "enq-1",
                new UpdateContactEnquiryStatusRequest("resolved", "Updated syllabus link."),
                admin
        );

        assertThat(updated.status()).isEqualTo("resolved");
        assertThat(updated.handledByUserId()).isEqualTo("u-admin");
        assertThat(updated.handledAt()).isNotNull();
        assertThat(updated.adminNote()).isEqualTo("Updated syllabus link.");
        verify(auditLogService).recordForActor(
                eq(admin), eq("CONTACT_ENQUIRY_UPDATED"), eq("contact_enquiry"),
                eq("enq-1"), eq("General Enquiry"), any()
        );
    }
}
