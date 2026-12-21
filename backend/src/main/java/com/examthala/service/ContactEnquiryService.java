package com.examthala.service;

import com.examthala.config.AppProperties;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.platform.ContactEnquiryResponse;
import com.examthala.dto.platform.ContactEnquirySubmittedResponse;
import com.examthala.dto.platform.SubmitContactEnquiryRequest;
import com.examthala.dto.platform.UpdateContactEnquiryStatusRequest;
import com.examthala.entity.ContactEnquiry;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.exception.TooManyRequestsException;
import com.examthala.repository.ContactEnquiryRepository;
import com.examthala.security.AuthenticatedUser;
import jakarta.persistence.criteria.Predicate;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles public contact enquiry submissions (with validation, honeypot spam guard,
 * rate limiting, and honest email-delivery status) and authorized admin triage APIs.
 */
@Service
public class ContactEnquiryService {

    private static final Set<String> VALID_STATUSES = Set.of("new", "in_review", "resolved", "spam", "archived");
    private static final Set<String> VALID_TOPICS = Set.of(
            "Exam Information Correction",
            "Mock Test Feedback",
            "Syllabus or Resource Request",
            "General Enquiry"
    );
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "createdAt", "createdAt",
            "updatedAt", "updatedAt",
            "status", "status",
            "topic", "topic"
    );
    private static final HexFormat HEX = HexFormat.of();

    private final ContactEnquiryRepository repository;
    private final ContactEnquiryRateLimiter rateLimiter;
    private final AppProperties appProperties;
    private final AuditLogService auditLogService;
    private final ContentQueryHelper queryHelper;

    public ContactEnquiryService(
            ContactEnquiryRepository repository,
            ContactEnquiryRateLimiter rateLimiter,
            AppProperties appProperties,
            AuditLogService auditLogService,
            ContentQueryHelper queryHelper
    ) {
        this.repository = repository;
        this.rateLimiter = rateLimiter;
        this.appProperties = appProperties;
        this.auditLogService = auditLogService;
        this.queryHelper = queryHelper;
    }

    @Transactional
    public ContactEnquirySubmittedResponse submitEnquiry(SubmitContactEnquiryRequest request, String clientIp) {
        // Honeypot spam trap: real users leave hidden `website` field blank
        if (request.website() != null && !request.website().isBlank()) {
            throw new BadRequestException("Enquiry rejected by spam safeguard.");
        }

        String topic = request.topic().trim();
        if (!VALID_TOPICS.contains(topic)) {
            throw new BadRequestException("Invalid enquiry topic.");
        }

        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (!rateLimiter.allowSubmission(clientIp, email)) {
            throw new TooManyRequestsException("Too many enquiries submitted recently. Please try again later.");
        }

        boolean emailConfigured = appProperties.contact() != null
                && appProperties.contact().effectiveEmailNotificationsEnabled();
        String deliveryStatus = emailConfigured ? "pending" : "not_configured";

        ContactEnquiry enquiry = new ContactEnquiry();
        enquiry.setFullName(request.fullName().trim());
        enquiry.setEmail(email);
        enquiry.setTopic(topic);
        enquiry.setMessage(request.message().trim());
        enquiry.setStatus("new");
        enquiry.setEmailDeliveryStatus(deliveryStatus);
        enquiry.setIpHash(hashIp(clientIp));

        ContactEnquiry saved = repository.saveAndFlush(enquiry);

        String receiptMessage = emailConfigured
                ? "Your enquiry has been recorded. Email notification is queued."
                : "Your enquiry has been saved for editorial review. Outbound email delivery is not configured in this environment.";

        return new ContactEnquirySubmittedResponse(
                saved.getId(),
                saved.getTopic(),
                saved.getStatus(),
                saved.getEmailDeliveryStatus(),
                receiptMessage,
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public PagedResponse<ContactEnquiryResponse> listEnquiries(
            String status,
            String topic,
            String q,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normStatus = queryHelper.normalizeFilter(status, VALID_STATUSES, "status");
        String normTopic = queryHelper.trimToNull(topic);
        String normQuery = queryHelper.normalizeSearchQuery(q);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SORT_FIELDS, "createdAt", Sort.Direction.DESC);

        Specification<ContactEnquiry> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normStatus != null) {
                predicates.add(cb.equal(root.get("status"), normStatus));
            }
            if (normTopic != null) {
                predicates.add(cb.equal(root.get("topic"), normTopic));
            }
            if (normQuery != null) {
                String pattern = queryHelper.escapeLikePattern(normQuery);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("fullName")), pattern, '\\'),
                        cb.like(cb.lower(root.get("email")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\'),
                        cb.like(cb.lower(root.get("message")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<ContactEnquiry> result = repository.findAll(spec, pageable);
        List<ContactEnquiryResponse> items = result.getContent().stream()
                .map(this::toResponse)
                .toList();
        return new PagedResponse<>(
                items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ContactEnquiryResponse getEnquiry(String id) {
        ContactEnquiry enquiry = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Contact enquiry not found: " + id));
        return toResponse(enquiry);
    }

    @Transactional
    public ContactEnquiryResponse updateStatus(
            String id,
            UpdateContactEnquiryStatusRequest request,
            AuthenticatedUser actor
    ) {
        String normStatus = request.status().trim().toLowerCase(Locale.ROOT);
        if (!VALID_STATUSES.contains(normStatus)) {
            throw new BadRequestException("Invalid contact enquiry status: " + normStatus);
        }

        ContactEnquiry enquiry = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Contact enquiry not found: " + id));

        enquiry.setStatus(normStatus);
        if (request.adminNote() != null) {
            enquiry.setAdminNote(queryHelper.trimToNull(request.adminNote()));
        }
        if (actor != null) {
            enquiry.setHandledByUserId(actor.getId());
        }
        enquiry.setHandledAt(Instant.now());

        ContactEnquiry saved = repository.saveAndFlush(enquiry);
        auditLogService.recordForActor(
                actor,
                "CONTACT_ENQUIRY_UPDATED",
                "contact_enquiry",
                saved.getId(),
                saved.getTopic(),
                "Updated contact enquiry status to '" + saved.getStatus() + "'."
        );
        return toResponse(saved);
    }

    private ContactEnquiryResponse toResponse(ContactEnquiry e) {
        return new ContactEnquiryResponse(
                e.getId(),
                e.getFullName(),
                e.getEmail(),
                e.getTopic(),
                e.getMessage(),
                e.getStatus(),
                e.getEmailDeliveryStatus(),
                e.getAdminNote(),
                e.getHandledByUserId(),
                e.getHandledAt(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }

    private String hashIp(String ip) {
        if (ip == null || ip.isBlank()) {
            return null;
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HEX.formatHex(md.digest(ip.trim().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            return null;
        }
    }
}
