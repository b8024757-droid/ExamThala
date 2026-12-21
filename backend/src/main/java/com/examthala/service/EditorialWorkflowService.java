package com.examthala.service;

import com.examthala.entity.Category;
import com.examthala.entity.EditorialReview;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.Examination;
import com.examthala.entity.RecruitingBody;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.repository.EditorialReviewRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.RequestMetadataUtil;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Centralized editorial lifecycle guard enforcing:
 * 1. Valid transitions across all 7 EditorialStatus values.
 * 2. Strict server-side RBAC checks so editors cannot bypass review/approval/publish gates.
 * 3. Parent-published invariants so children cannot be published while required parents are unpublished.
 * 4. Immutable editorial_reviews history records.
 */
@Service
public class EditorialWorkflowService {

    public static final String PERMISSION_APPROVALS_MANAGE = "approvals:manage";
    public static final String PERMISSION_NOTIFICATIONS_PUBLISH = "notifications:publish";

    private static final Map<EditorialStatus, Set<EditorialStatus>> ALLOWED_TRANSITIONS =
            new EnumMap<>(EditorialStatus.class);

    static {
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.DRAFT,
                EnumSet.of(EditorialStatus.PENDING_REVIEW, EditorialStatus.ARCHIVED)
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.PENDING_REVIEW,
                EnumSet.of(
                        EditorialStatus.APPROVED,
                        EditorialStatus.CHANGES_REQUESTED,
                        EditorialStatus.REJECTED,
                        EditorialStatus.ARCHIVED
                )
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.CHANGES_REQUESTED,
                EnumSet.of(EditorialStatus.PENDING_REVIEW, EditorialStatus.DRAFT, EditorialStatus.ARCHIVED)
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.APPROVED,
                EnumSet.of(EditorialStatus.PUBLISHED, EditorialStatus.CHANGES_REQUESTED, EditorialStatus.ARCHIVED)
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.PUBLISHED,
                EnumSet.of(EditorialStatus.ARCHIVED, EditorialStatus.DRAFT)
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.REJECTED,
                EnumSet.of(EditorialStatus.DRAFT, EditorialStatus.PENDING_REVIEW, EditorialStatus.ARCHIVED)
        );
        ALLOWED_TRANSITIONS.put(
                EditorialStatus.ARCHIVED,
                EnumSet.of(EditorialStatus.DRAFT)
        );
    }

    private static final Set<EditorialStatus> APPROVAL_RESTRICTED_TARGETS = EnumSet.of(
            EditorialStatus.APPROVED,
            EditorialStatus.PUBLISHED,
            EditorialStatus.CHANGES_REQUESTED,
            EditorialStatus.REJECTED
    );

    private final EditorialReviewRepository editorialReviewRepository;

    public EditorialWorkflowService(EditorialReviewRepository editorialReviewRepository) {
        this.editorialReviewRepository = editorialReviewRepository;
    }

    public boolean canApproveOrPublish(AuthenticatedUser actor, boolean isNotification) {
        if (actor == null) {
            return false;
        }
        if (actor.hasPermission(PERMISSION_APPROVALS_MANAGE)) {
            return true;
        }
        return isNotification && actor.hasPermission(PERMISSION_NOTIFICATIONS_PUBLISH);
    }

    /**
     * Resolves editorial status on POST creation. Non-approvers may only create records as
     * draft or pending_review; attempts to jump straight to approved/published/rejected/changes_requested
     * are rejected with 403 Forbidden.
     */
    public EditorialStatus resolveInitialStatus(String requestedStatus, AuthenticatedUser actor, boolean isNotification) {
        if (requestedStatus == null || requestedStatus.isBlank()) {
            return EditorialStatus.DRAFT;
        }
        EditorialStatus target = parseEditorialStatus(requestedStatus);
        if (target == EditorialStatus.DRAFT || target == EditorialStatus.PENDING_REVIEW) {
            return target;
        }
        if (target == EditorialStatus.ARCHIVED) {
            throw new BadRequestException("New records cannot be created directly in archived status.");
        }
        if (!canApproveOrPublish(actor, isNotification)) {
            throw new ForbiddenException(
                    "Creating records directly in '" + target.getValue() + "' status requires approval permission."
            );
        }
        // Even approvers cannot bypass the editorial workflow into published on creation.
        throw new BadRequestException(
                "New records must start in 'draft' or 'pending_review' before progressing through editorial review."
        );
    }

    /**
     * Resolves editorial status on ordinary PUT updates. Prevents silently bypassing the
     * editorial workflow or changing status without the required permission.
     */
    public EditorialStatus resolveUpdatedStatus(
            EditorialStatus current,
            String requestedStatus,
            AuthenticatedUser actor,
            boolean isNotification
    ) {
        if (requestedStatus == null || requestedStatus.isBlank()) {
            return current;
        }
        EditorialStatus target = parseEditorialStatus(requestedStatus);
        if (target == current) {
            return current;
        }
        assertTransitionAllowed(current, target, actor, isNotification);
        return target;
    }

    public void assertTransitionAllowed(
            EditorialStatus from,
            EditorialStatus to,
            AuthenticatedUser actor,
            boolean isNotification
    ) {
        if (from == to) {
            throw new BadRequestException("Record is already in '" + to.getValue() + "' status.");
        }
        Set<EditorialStatus> allowed = ALLOWED_TRANSITIONS.getOrDefault(from, Set.of());
        if (!allowed.contains(to)) {
            throw new ConflictException(
                    "Invalid editorial transition from '" + from.getValue() + "' to '" + to.getValue() + "'."
            );
        }
        if (APPROVAL_RESTRICTED_TARGETS.contains(to) && !canApproveOrPublish(actor, isNotification)) {
            throw new ForbiddenException(
                    "Transitioning content to '" + to.getValue() + "' requires approval permission."
            );
        }
        if (from == EditorialStatus.PUBLISHED && !canApproveOrPublish(actor, isNotification)) {
            throw new ForbiddenException(
                    "Unpublishing or archiving published content requires approval permission."
            );
        }
    }

    public EditorialStatus parseEditorialStatus(String raw) {
        try {
            return EditorialStatus.fromValue(raw);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid editorial status: " + raw);
        }
    }

    public void assertPublishedParent(Category category, String childLabel) {
        if (category == null || !EditorialStatus.PUBLISHED.getValue().equals(category.getEditorialStatus())) {
            throw new ConflictException(
                    "Cannot publish " + childLabel + " because its parent category is not published."
            );
        }
    }

    public void assertPublishedParent(RecruitingBody recruitingBody, String childLabel) {
        if (recruitingBody == null || !EditorialStatus.PUBLISHED.getValue().equals(recruitingBody.getEditorialStatus())) {
            throw new ConflictException(
                    "Cannot publish " + childLabel + " because its parent recruiting body is not published."
            );
        }
    }

    public void assertPublishedParent(Examination examination, String childLabel) {
        if (examination == null || !EditorialStatus.PUBLISHED.getValue().equals(examination.getEditorialStatus())) {
            throw new ConflictException(
                    "Cannot publish " + childLabel + " because its parent examination is not published."
            );
        }
        assertPublishedParent(examination.getCategory(), childLabel);
        assertPublishedParent(examination.getRecruitingBody(), childLabel);
    }

    public void assertExaminationParentsPublished(Category category, RecruitingBody recruitingBody) {
        assertPublishedParent(category, "examination");
        assertPublishedParent(recruitingBody, "examination");
    }

    public void assertNotificationParentsPublished(Examination examination, Category category, RecruitingBody recruitingBody) {
        assertPublishedParent(examination, "notification");
        assertPublishedParent(category, "notification");
        assertPublishedParent(recruitingBody, "notification");
    }

    public void assertStudyResourceParentsPublished(Examination examination, Category category) {
        assertPublishedParent(examination, "study resource");
        assertPublishedParent(category, "study resource");
    }

    @Transactional
    public EditorialReview recordReview(
            String entityType,
            String entityId,
            String entityTitle,
            EditorialStatus fromStatus,
            EditorialStatus toStatus,
            String comment,
            AuthenticatedUser actor
    ) {
        EditorialReview review = new EditorialReview();
        review.setEntityType(RequestMetadataUtil.truncate(entityType, 80));
        review.setEntityId(RequestMetadataUtil.truncate(entityId, 36));
        review.setEntityTitle(RequestMetadataUtil.truncate(entityTitle, 320));
        review.setFromStatus(fromStatus.getValue());
        review.setToStatus(toStatus.getValue());
        review.setReviewComment(comment != null && !comment.isBlank() ? comment.trim() : null);
        review.setReviewerUserId(actor != null ? actor.getId() : null);
        review.setReviewerName(RequestMetadataUtil.truncate(
                actor != null && actor.getDisplayName() != null ? actor.getDisplayName() : "System",
                160
        ));
        review.setReviewerRole(RequestMetadataUtil.truncate(
                actor != null && actor.getPrimaryRoleName() != null ? actor.getPrimaryRoleName() : "System",
                80
        ));
        return editorialReviewRepository.save(review);
    }
}
