package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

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
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class EditorialWorkflowServiceTest {

    @Mock
    private EditorialReviewRepository editorialReviewRepository;

    @InjectMocks
    private EditorialWorkflowService workflowService;

    private final AuthenticatedUser editor = new AuthenticatedUser(
            "u-editor", "editor@examthala.example", "Editor", 0,
            "CONTENT_EDITOR", "Content Editor",
            List.of("CONTENT_EDITOR"),
            List.of("exams:write", "notifications:draft", "study_resources:write", "current_affairs:write")
    );

    private final AuthenticatedUser publisher = new AuthenticatedUser(
            "u-admin", "admin@examthala.example", "Approver", 0,
            "SUPER_ADMIN", "Super Administrator",
            List.of("SUPER_ADMIN"),
            List.of("approvals:manage", "notifications:publish")
    );

    @Test
    void initialStatusAllowsDraftOrPendingReviewOnly() {
        assertThat(workflowService.resolveInitialStatus(null, editor, false)).isEqualTo(EditorialStatus.DRAFT);
        assertThat(workflowService.resolveInitialStatus("pending_review", editor, false))
                .isEqualTo(EditorialStatus.PENDING_REVIEW);

        assertThatThrownBy(() -> workflowService.resolveInitialStatus("published", editor, false))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> workflowService.resolveInitialStatus("published", publisher, false))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> workflowService.resolveInitialStatus("archived", editor, false))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void blocksInvalidTransitionsAndWorkflowBypasses() {
        assertThatThrownBy(() -> workflowService.assertTransitionAllowed(
                EditorialStatus.DRAFT, EditorialStatus.PUBLISHED, publisher, false))
                .isInstanceOf(ConflictException.class);

        assertThatThrownBy(() -> workflowService.assertTransitionAllowed(
                EditorialStatus.PENDING_REVIEW, EditorialStatus.APPROVED, editor, false))
                .isInstanceOf(ForbiddenException.class);

        assertThatThrownBy(() -> workflowService.assertTransitionAllowed(
                EditorialStatus.PUBLISHED, EditorialStatus.ARCHIVED, editor, false))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void allowsValidNotificationPublisherTransitions() {
        AuthenticatedUser notifPublisher = new AuthenticatedUser(
                "u-pub", "pub@examthala.example", "Publisher", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("notifications:draft", "notifications:publish")
        );

        workflowService.assertTransitionAllowed(
                EditorialStatus.PENDING_REVIEW, EditorialStatus.APPROVED, notifPublisher, true);
        workflowService.assertTransitionAllowed(
                EditorialStatus.APPROVED, EditorialStatus.PUBLISHED, notifPublisher, true);

        assertThatThrownBy(() -> workflowService.assertTransitionAllowed(
                EditorialStatus.APPROVED, EditorialStatus.PUBLISHED, notifPublisher, false))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void blocksPublishingWhenParentEntityIsNotPublished() {
        Category draftCategory = new Category();
        draftCategory.setEditorialStatus("draft");
        RecruitingBody publishedBody = new RecruitingBody();
        publishedBody.setEditorialStatus("published");

        assertThatThrownBy(() -> workflowService.assertExaminationParentsPublished(draftCategory, publishedBody))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("parent category is not published");

        Examination draftExam = new Examination();
        draftExam.setEditorialStatus("pending_review");
        draftExam.setCategory(draftCategory);
        draftExam.setRecruitingBody(publishedBody);

        assertThatThrownBy(() -> workflowService.assertPublishedParent(draftExam, "syllabus"))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("parent examination is not published");
    }

    @Test
    void recordReviewPersistsReviewerIdentityFromAuthenticatedActor() {
        when(editorialReviewRepository.save(any(EditorialReview.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        EditorialReview saved = workflowService.recordReview(
                "examination", "exam-1", "TNPSC Group IV",
                EditorialStatus.PENDING_REVIEW, EditorialStatus.APPROVED,
                "Verified against official bulletin", publisher
        );

        assertThat(saved.getReviewerUserId()).isEqualTo("u-admin");
        assertThat(saved.getReviewerName()).isEqualTo("Approver");
        assertThat(saved.getFromStatus()).isEqualTo("pending_review");
        assertThat(saved.getToStatus()).isEqualTo("approved");
    }
}
