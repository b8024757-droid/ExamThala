package com.examthala.service;

import com.examthala.entity.SecurityAuditEvent;
import com.examthala.repository.SecurityAuditEventRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.RequestMetadataUtil;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Append-only security audit event writer.
 * Use the {@code *InTransaction} ({@code Propagation.REQUIRED}) methods for successful
 * state-changing operations so audit rows commit atomically with the business transaction
 * and can reference newly inserted uncommitted user rows under foreign-key constraints.
 * Use the default ({@code Propagation.REQUIRES_NEW}) methods for failures, lockouts,
 * token reuse detections, and denied actions so they are durably recorded even when the
 * caller's transaction rolls back.
 * Never record passwords, JWTs, refresh tokens, or invitation secrets in summaries.
 */
@Service
public class SecurityAuditService {

    private static final int MAX_SUMMARY_LENGTH = 500;
    private final SecurityAuditEventRepository repository;

    public SecurityAuditService(SecurityAuditEventRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordForCurrentActor(
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        writeForCurrentActor(eventType, entityType, entityId, targetUserId, outcome, summary, request);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void recordForCurrentActorInTransaction(
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        writeForCurrentActor(eventType, entityType, entityId, targetUserId, outcome, summary, request);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordWithExplicitActor(
            String actorUserId,
            String actorEmail,
            String actorRole,
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        writeWithExplicitActor(
                actorUserId, actorEmail, actorRole, eventType, entityType, entityId,
                targetUserId, outcome, summary, request);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void recordWithExplicitActorInTransaction(
            String actorUserId,
            String actorEmail,
            String actorRole,
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        writeWithExplicitActor(
                actorUserId, actorEmail, actorRole, eventType, entityType, entityId,
                targetUserId, outcome, summary, request);
    }

    private void writeForCurrentActor(
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        AuthenticatedUser actor = resolveCurrentActor();
        SecurityAuditEvent event = new SecurityAuditEvent();
        if (actor != null) {
            event.setActorUserId(actor.getId());
            event.setActorEmail(actor.getEmail());
            event.setActorRole(actor.getPrimaryRoleCode());
        }
        populateAndSave(event, eventType, entityType, entityId, targetUserId, outcome, summary, request);
    }

    private void writeWithExplicitActor(
            String actorUserId,
            String actorEmail,
            String actorRole,
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        SecurityAuditEvent event = new SecurityAuditEvent();
        event.setActorUserId(actorUserId);
        event.setActorEmail(RequestMetadataUtil.truncate(actorEmail, 190));
        event.setActorRole(RequestMetadataUtil.truncate(actorRole, 120));
        populateAndSave(event, eventType, entityType, entityId, targetUserId, outcome, summary, request);
    }

    private void populateAndSave(
            SecurityAuditEvent event,
            String eventType,
            String entityType,
            String entityId,
            String targetUserId,
            String outcome,
            String summary,
            HttpServletRequest request
    ) {
        event.setTargetUserId(targetUserId);
        event.setEventType(RequestMetadataUtil.truncate(eventType, 64));
        event.setEntityType(RequestMetadataUtil.truncate(entityType, 64));
        event.setEntityId(RequestMetadataUtil.truncate(entityId, 64));
        event.setOutcome(RequestMetadataUtil.truncate(outcome, 16));
        event.setSummary(RequestMetadataUtil.truncate(summary, MAX_SUMMARY_LENGTH));
        event.setIpAddress(RequestMetadataUtil.extractIpAddress(request));
        event.setUserAgent(RequestMetadataUtil.extractUserAgent(request));
        event.setCorrelationId(RequestMetadataUtil.resolveCorrelationId(request));
        repository.save(event);
    }

    private AuthenticatedUser resolveCurrentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
            return user;
        }
        return null;
    }
}
