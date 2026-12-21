package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.dto.content.CategoryRequest;
import com.examthala.dto.content.ExaminationRequest;
import com.examthala.dto.content.ExaminationResponse;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.ExaminationSelectionStage;
import com.examthala.entity.RecruitingBody;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.EditorialReviewRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.security.AuthenticatedUser;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TaxonomyAndExamServiceTest {

    @Mock private CategoryRepository categoryRepository;
    @Mock private RecruitingBodyRepository recruitingBodyRepository;
    @Mock private ExaminationRepository examinationRepository;
    @Mock private NotificationRepository notificationRepository;
    @Mock private StudyResourceRepository studyResourceRepository;
    @Mock private EditorialReviewRepository editorialReviewRepository;
    @Mock private AuditLogService auditLogService;

    private TaxonomyAndExamService service;

    private final AuthenticatedUser editor = new AuthenticatedUser(
            "u-editor", "editor@examthala.example", "Editor", 0,
            "CONTENT_EDITOR", "Content Editor",
            List.of("CONTENT_EDITOR"),
            List.of("exams:write")
    );

    @BeforeEach
    void setUp() {
        EditorialWorkflowService workflowService = new EditorialWorkflowService(editorialReviewRepository);
        service = new TaxonomyAndExamService(
                categoryRepository,
                recruitingBodyRepository,
                examinationRepository,
                notificationRepository,
                studyResourceRepository,
                workflowService,
                auditLogService,
                new ContentMapper(),
                new ContentQueryHelper()
        );
    }

    @Test
    void createCategoryRejectsDuplicateSlug() {
        when(categoryRepository.existsBySlugIgnoreCase("tnpsc")).thenReturn(true);
        CategoryRequest req = new CategoryRequest(
                "tnpsc", "TNPSC", "டி.என்.பி.எஸ்.சி", "State exams", "landmark", 1, "draft"
        );
        assertThatThrownBy(() -> service.createCategory(req, editor))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("already exists");
    }

    @Test
    void deleteCategoryBlocksWhenReferencedByExaminations() {
        Category cat = new Category();
        cat.setId("cat-1");
        cat.setName("TNPSC");
        when(categoryRepository.findById("cat-1")).thenReturn(Optional.of(cat));
        when(examinationRepository.existsByCategoryId("cat-1")).thenReturn(true);

        assertThatThrownBy(() -> service.deleteCategory("cat-1", editor))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("Archive it instead");
    }

    @Test
    void duplicateExaminationCreatesUnfeaturedDraftCopyWithUniqueSlugAndTamilText() {
        Category cat = new Category();
        cat.setId("cat-1");
        cat.setEditorialStatus("published");
        RecruitingBody body = new RecruitingBody();
        body.setId("rb-1");
        body.setEditorialStatus("published");

        Examination source = new Examination();
        source.setId("exam-1");
        source.setSlug("tnpsc-group-4");
        source.setTitle("TNPSC Group IV");
        source.setTamilTitle("டி.என்.பி.எஸ்.சி தொகுதி 4");
        source.setShortCode("GRP4");
        source.setCategory(cat);
        source.setRecruitingBody(body);
        source.setLevel("graduate");
        source.setSummary("Summary");
        source.setEligibilitySummary("SSLC");
        source.setAgeLimitSummary("18-32");
        source.setRecruitmentStatus("active");
        source.setEditorialStatus("published");
        source.setOfficialWebsiteUrl("https://www.tnpsc.gov.in");
        source.setFeatured(true);
        ExaminationSelectionStage st = new ExaminationSelectionStage();
        st.setStageOrder(1);
        st.setStageLabel("Written Exam");
        source.setSelectionStages(new ArrayList<>(List.of(st)));

        when(examinationRepository.findById("exam-1")).thenReturn(Optional.of(source));
        when(examinationRepository.existsBySlugIgnoreCase("tnpsc-group-4-copy")).thenReturn(true);
        when(examinationRepository.existsBySlugIgnoreCase("tnpsc-group-4-copy-2")).thenReturn(false);
        when(examinationRepository.save(any(Examination.class))).thenAnswer(inv -> {
            Examination e = inv.getArgument(0);
            e.setId("exam-copy-2");
            return e;
        });

        ExaminationResponse copy = service.duplicateExamination("exam-1", editor);

        assertThat(copy.slug()).isEqualTo("tnpsc-group-4-copy-2");
        assertThat(copy.editorialStatus()).isEqualTo("draft");
        assertThat(copy.featured()).isFalse();
        assertThat(copy.tamilTitle()).isEqualTo("டி.என்.பி.எஸ்.சி தொகுதி 4");
        assertThat(copy.selectionStages()).containsExactly("Written Exam");
        verify(auditLogService).recordForActor(any(), any(), any(), any(), any(), any());
    }

    @Test
    void createExaminationBlocksDirectPublishedStatusForEditor() {
        Category cat = new Category();
        cat.setId("cat-1");
        RecruitingBody body = new RecruitingBody();
        body.setId("rb-1");

        when(examinationRepository.existsBySlugIgnoreCase("upsc-cse")).thenReturn(false);
        when(categoryRepository.findById("cat-1")).thenReturn(Optional.of(cat));
        when(recruitingBodyRepository.findById("rb-1")).thenReturn(Optional.of(body));

        ExaminationRequest req = new ExaminationRequest(
                "upsc-cse", "UPSC CSE", "யு.பி.எஸ்.சி", "CSE", "cat-1", "rb-1", "graduate",
                "Civil services", "Degree", "21-32", List.of("Prelims", "Mains"),
                "upcoming", "published", LocalDate.now().plusDays(30), LocalDate.now().plusDays(90),
                "https://upsc.gov.in", false
        );

        assertThatThrownBy(() -> service.createExamination(req, editor))
                .isInstanceOf(ForbiddenException.class);
    }
}
