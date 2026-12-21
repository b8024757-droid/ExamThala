package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.AuditEntryResponse;
import com.examthala.entity.AuditLog;
import com.examthala.entity.SecurityAuditEvent;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.AuditLogRepository;
import com.examthala.repository.SecurityAuditEventRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.RequestMetadataUtil;
import jakarta.persistence.criteria.Predicate;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Append-only editorial and security audit log service.
 * Always derives actor identity from the verified Spring Security principal
 * and redacts sensitive secrets/tokens/passwords from summaries.
 */
@Service
public class AuditLogService {

    private static final Set<String> VALID_SOURCES = Set.of("all", "editorial", "security");
    private static final Pattern SENSITIVE_VALUE_PATTERN = Pattern.compile(
            "(?i)(password|secret|token|authorization|cookie|bearer|api[_-]?key|invite[_-]?code)\\s*[:=]\\s*\\S+"
    );

    private final AuditLogRepository auditLogRepository;
    private final SecurityAuditEventRepository securityAuditEventRepository;
    private final ContentMapper contentMapper;
    private final ContentQueryHelper queryHelper;

    public AuditLogService(
            AuditLogRepository auditLogRepository,
            SecurityAuditEventRepository securityAuditEventRepository,
            ContentMapper contentMapper,
            ContentQueryHelper queryHelper
    ) {
        this.auditLogRepository = auditLogRepository;
        this.securityAuditEventRepository = securityAuditEventRepository;
        this.contentMapper = contentMapper;
        this.queryHelper = queryHelper;
    }

    @Transactional
    public void record(
            String action,
            String entityType,
            String entityId,
            String entityTitle,
            String summary
    ) {
        AuthenticatedUser actor = queryHelper.currentActor();
        recordForActor(actor, action, entityType, entityId, entityTitle, summary);
    }

    @Transactional
    public void recordForActor(
            AuthenticatedUser actor,
            String action,
            String entityType,
            String entityId,
            String entityTitle,
            String summary
    ) {
        AuditLog log = new AuditLog();
        log.setActorUserId(actor != null ? actor.getId() : null);
        log.setActorName(RequestMetadataUtil.truncate(
                actor != null && actor.getDisplayName() != null ? actor.getDisplayName() : "System",
                160
        ));
        log.setActorRole(RequestMetadataUtil.truncate(
                actor != null && actor.getPrimaryRoleName() != null ? actor.getPrimaryRoleName() : "System",
                80
        ));
        log.setAction(RequestMetadataUtil.truncate(action, 120));
        log.setEntityType(RequestMetadataUtil.truncate(entityType, 80));
        log.setEntityId(RequestMetadataUtil.truncate(entityId, 64));
        log.setEntityTitle(RequestMetadataUtil.truncate(entityTitle, 320));
        log.setSummary(RequestMetadataUtil.truncate(redactSensitiveText(summary), 500));
        log.setCorrelationId(resolveCurrentCorrelationId());
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public PagedResponse<AuditEntryResponse> listAuditLogs(String entityType, int page, int size) {
        return listUnifiedAuditLogs("editorial", entityType, null, null, null, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public PagedResponse<AuditEntryResponse> listUnifiedAuditLogs(
            String source,
            String entityType,
            String action,
            String actorRole,
            String q,
            Instant from,
            Instant to,
            int page,
            int size
    ) {
        String normSource = queryHelper.normalizeFilter(source, VALID_SOURCES, "source");
        if (normSource == null) {
            normSource = "all";
        }
        String normEntityType = queryHelper.trimToNull(entityType);
        String normAction = queryHelper.trimToNull(action);
        String normActorRole = queryHelper.trimToNull(actorRole);
        String normQuery = queryHelper.normalizeSearchQuery(q);

        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? 20 : Math.min(size, ContentQueryHelper.MAX_PAGE_SIZE);

        if ("editorial".equals(normSource)) {
            Page<AuditLog> result = auditLogRepository.findAll(
                    editorialSpec(normEntityType, normAction, normActorRole, normQuery, from, to),
                    PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
            );
            List<AuditEntryResponse> content = result.getContent().stream()
                    .map(this::toSafeEditorialEntry)
                    .toList();
            return new PagedResponse<>(
                    content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
        }

        if ("security".equals(normSource)) {
            Page<SecurityAuditEvent> result = securityAuditEventRepository.findAll(
                    securitySpec(normEntityType, normAction, normActorRole, normQuery, from, to),
                    PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
            );
            List<AuditEntryResponse> content = result.getContent().stream()
                    .map(this::toSafeSecurityEntry)
                    .toList();
            return new PagedResponse<>(
                    content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
        }

        // Combined view: fetch top window covering requested page from both append-only tables
        int fetchLimit = Math.min((safePage + 1) * safeSize, 500);
        Pageable window = PageRequest.of(0, fetchLimit, Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<AuditLog> editorialPage = auditLogRepository.findAll(
                editorialSpec(normEntityType, normAction, normActorRole, normQuery, from, to), window);
        Page<SecurityAuditEvent> securityPage = securityAuditEventRepository.findAll(
                securitySpec(normEntityType, normAction, normActorRole, normQuery, from, to), window);

        List<AuditEntryResponse> merged = new ArrayList<>(
                editorialPage.getContent().size() + securityPage.getContent().size());
        for (AuditLog a : editorialPage.getContent()) {
            merged.add(toSafeEditorialEntry(a));
        }
        for (SecurityAuditEvent s : securityPage.getContent()) {
            merged.add(toSafeSecurityEntry(s));
        }
        merged.sort(Comparator.comparing(
                AuditEntryResponse::timestamp, Comparator.nullsLast(Comparator.reverseOrder())));

        long totalElements = editorialPage.getTotalElements() + securityPage.getTotalElements();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / safeSize);
        int fromIdx = safePage * safeSize;
        if (fromIdx >= merged.size()) {
            return new PagedResponse<>(List.of(), safePage, safeSize, totalElements, totalPages);
        }
        int toIdx = Math.min(fromIdx + safeSize, merged.size());
        return new PagedResponse<>(merged.subList(fromIdx, toIdx), safePage, safeSize, totalElements, totalPages);
    }

    @Transactional(readOnly = true)
    public List<AuditEntryResponse> listRecent(int limit) {
        int safeLimit = limit <= 0 ? 10 : Math.min(limit, 50);
        return listUnifiedAuditLogs("all", null, null, null, null, null, null, 0, safeLimit).content();
    }

    public String redactSensitiveText(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        return SENSITIVE_VALUE_PATTERN.matcher(raw).replaceAll("$1=[REDACTED]");
    }

    private AuditEntryResponse toSafeEditorialEntry(AuditLog log) {
        AuditEntryResponse mapped = contentMapper.toAuditEntryResponse(log);
        return new AuditEntryResponse(
                mapped.id(),
                mapped.actorName(),
                mapped.actorRole(),
                mapped.action(),
                mapped.entityType(),
                mapped.entityTitle(),
                redactSensitiveText(mapped.summary()),
                mapped.timestamp()
        );
    }

    private AuditEntryResponse toSafeSecurityEntry(SecurityAuditEvent event) {
        String actor = (event.getActorEmail() != null && !event.getActorEmail().isBlank())
                ? event.getActorEmail()
                : "System";
        String role = (event.getActorRole() != null && !event.getActorRole().isBlank())
                ? event.getActorRole()
                : "Security";
        String entityTitle = (event.getOutcome() != null && !event.getOutcome().isBlank())
                ? "Security Event (" + event.getOutcome() + ")"
                : "Security Event";
        // Intentionally omits raw IP, userAgent, token hashes, and target credentials
        return new AuditEntryResponse(
                event.getId(),
                actor,
                role,
                event.getEventType(),
                event.getEntityType(),
                entityTitle,
                redactSensitiveText(event.getSummary()),
                event.getCreatedAt()
        );
    }

    private Specification<AuditLog> editorialSpec(
            String entityType, String action, String actorRole, String q, Instant from, Instant to
    ) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (entityType != null) p.add(cb.equal(root.get("entityType"), entityType));
            if (action != null) p.add(cb.equal(root.get("action"), action));
            if (actorRole != null) p.add(cb.equal(cb.lower(root.get("actorRole")), actorRole.toLowerCase()));
            if (from != null) p.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            if (to != null) p.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            if (q != null) {
                String pattern = queryHelper.escapeLikePattern(q);
                p.add(cb.or(
                        cb.like(cb.lower(root.get("actorName")), pattern, '\\'),
                        cb.like(cb.lower(root.get("action")), pattern, '\\'),
                        cb.like(cb.lower(root.get("entityTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\')
                ));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }

    private Specification<SecurityAuditEvent> securitySpec(
            String entityType, String action, String actorRole, String q, Instant from, Instant to
    ) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (entityType != null) p.add(cb.equal(root.get("entityType"), entityType));
            if (action != null) p.add(cb.equal(root.get("eventType"), action));
            if (actorRole != null) p.add(cb.equal(cb.lower(root.get("actorRole")), actorRole.toLowerCase()));
            if (from != null) p.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            if (to != null) p.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            if (q != null) {
                String pattern = queryHelper.escapeLikePattern(q);
                p.add(cb.or(
                        cb.like(cb.lower(root.get("actorEmail")), pattern, '\\'),
                        cb.like(cb.lower(root.get("eventType")), pattern, '\\'),
                        cb.like(cb.lower(root.get("entityType")), pattern, '\\'),
                        cb.like(cb.lower(root.get("summary")), pattern, '\\')
                ));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }

    private String resolveCurrentCorrelationId() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest request = attrs.getRequest();
            return RequestMetadataUtil.resolveCorrelationId(request);
        }
        return RequestMetadataUtil.resolveCorrelationId(null);
    }
}
