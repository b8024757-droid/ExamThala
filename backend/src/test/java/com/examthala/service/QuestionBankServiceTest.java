package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.cbt.QuestionMediaAttachmentDto;
import com.examthala.dto.cbt.QuestionRequest;
import com.examthala.dto.cbt.QuestionResponse;
import com.examthala.entity.Examination;
import com.examthala.entity.Question;
import com.examthala.exception.BadRequestException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.QuestionRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class QuestionBankServiceTest {

    @Mock private QuestionRepository questionRepository;
    @Mock private TaxonomyAndExamService taxonomyAndExamService;
    @Mock private AuditLogService auditLogService;

    private QuestionBankService service;

    @BeforeEach
    void setUp() {
        CbtMapper mapper = new CbtMapper(JsonMapper.builder().build());
        ContentQueryHelper helper = new ContentQueryHelper();
        service = new QuestionBankService(questionRepository, taxonomyAndExamService, mapper, helper, auditLogService);
    }

    @Test
    void createsBilingualVerifiedQuestionWithTableMedia() {
        Examination exam = new Examination();
        exam.setId("exam-1");
        String optAId = UUID.randomUUID().toString();
        String optBId = UUID.randomUUID().toString();

        when(taxonomyAndExamService.findExaminationOrThrow("exam-1")).thenReturn(exam);
        when(questionRepository.saveAndFlush(any(Question.class))).thenAnswer(inv -> {
            Question q = inv.getArgument(0);
            q.setId("q-new");
            return q;
        });

        QuestionRequest request = new QuestionRequest(
                "exam-1",
                "History",
                "Sangam Age",
                "moderate",
                "bilingual",
                "manual",
                null,
                null,
                "Match the Sangam texts with their themes.",
                "சங்க இலக்கியங்களைப் பொருத்துக.",
                List.of(
                        new AnswerOptionDto(optAId, "A", "Puram - War", "புறம் - வீரம்"),
                        new AnswerOptionDto(optBId, "B", "Akam - War", "அகம் - வீரம்")
                ),
                optAId,
                "Purananuru deals with war and governance.",
                "புறநானூறு வீரம் மற்றும் ஆட்சி பற்றிப் பேசுகிறது.",
                BigDecimal.valueOf(1.5),
                BigDecimal.valueOf(0.5),
                new QuestionMediaAttachmentDto(
                        "table",
                        "Sangam Texts",
                        "Reference table",
                        List.of("Text", "Theme"),
                        List.of(List.of("Purananuru", "War"))
                ),
                "verified",
                null,
                null,
                false
        );

        QuestionResponse response = service.createQuestion(request);

        assertThat(response.id()).isEqualTo("q-new");
        assertThat(response.correctOptionId()).isEqualTo(optAId);
        assertThat(response.verificationStatus()).isEqualTo("verified");
        assertThat(response.textTa()).contains("சங்க");
        assertThat(response.media()).isNotNull();
        assertThat(response.media().type()).isEqualTo("table");
    }

    @Test
    void rejectsVerifiedQuestionWithoutCorrectOptionId() {
        Examination exam = new Examination();
        exam.setId("exam-1");
        when(taxonomyAndExamService.findExaminationOrThrow("exam-1")).thenReturn(exam);

        QuestionRequest request = new QuestionRequest(
                "exam-1", "Polity", "Constitution", "easy", "en", "manual", null, null,
                "Which Article abolishes untouchability?", null,
                List.of(
                        new AnswerOptionDto(null, "A", "Article 17", null),
                        new AnswerOptionDto(null, "B", "Article 18", null)
                ),
                null, null, null, BigDecimal.ONE, BigDecimal.ZERO, null, "verified", null, null, false
        );

        assertThatThrownBy(() -> service.createQuestion(request))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("correctOptionId");
    }

    @Test
    void rejectsDuplicateOptionsAndUnsafeImageMediaUrl() {
        Examination exam = new Examination();
        exam.setId("exam-1");
        when(taxonomyAndExamService.findExaminationOrThrow("exam-1")).thenReturn(exam);

        QuestionRequest dupOptions = new QuestionRequest(
                "exam-1", "Polity", "Rights", "easy", "en", "manual", null, null,
                "Which Article guarantees equality?", null,
                List.of(
                        new AnswerOptionDto(null, "A", "Article 14", null),
                        new AnswerOptionDto(null, "B", "article 14", null)
                ),
                null, null, null, BigDecimal.ONE, BigDecimal.ZERO, null, "missing_answer", null, null, false
        );
        assertThatThrownBy(() -> service.createQuestion(dupOptions))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Duplicate answer option");

        QuestionRequest unsafeImg = new QuestionRequest(
                "exam-1", "Polity", "Rights", "easy", "en", "manual", null, null,
                "Identify the emblem shown in the image.", null,
                List.of(
                        new AnswerOptionDto(null, "A", "Lion Capital", null),
                        new AnswerOptionDto(null, "B", "Ashoka Chakra", null)
                ),
                null, null, null, BigDecimal.ONE, BigDecimal.ZERO,
                new QuestionMediaAttachmentDto("image", "Emblem", "javascript:alert(1)", null, null),
                "missing_answer", null, null, false
        );
        assertThatThrownBy(() -> service.createQuestion(unsafeImg))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("http:// or https://");
    }
}
