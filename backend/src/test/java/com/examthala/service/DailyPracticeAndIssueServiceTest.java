package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.DailyPracticeCheckRequest;
import com.examthala.dto.cbt.DailyPracticeCheckResponse;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.exception.ForbiddenException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.QuestionIssueReportRepository;
import com.examthala.repository.QuestionRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class DailyPracticeAndIssueServiceTest {

    @Mock private QuestionRepository questionRepository;
    @Mock private MockTestRepository mockTestRepository;
    @Mock private QuestionIssueReportRepository issueReportRepository;
    @Mock private CbtAttemptEngineService attemptEngineService;
    @Mock private AuditLogService auditLogService;

    private DailyPracticeAndIssueService service;

    @BeforeEach
    void setUp() {
        service = new DailyPracticeAndIssueService(
                questionRepository,
                mockTestRepository,
                issueReportRepository,
                attemptEngineService,
                new CbtMapper(JsonMapper.builder().build()),
                new ContentQueryHelper(),
                auditLogService
        );
    }

    @Test
    void blocksCheckingAnswerWhenQuestionBelongsToPublishedMockTestSnapshot() {
        Question q = verifiedQuestion("q-pub", "opt-a");
        when(questionRepository.findById("q-pub")).thenReturn(Optional.of(q));
        when(questionRepository.isReferencedByPublishedTestSnapshot("q-pub")).thenReturn(true);

        assertThatThrownBy(() -> service.checkDailyPracticeAnswer("q-pub", new DailyPracticeCheckRequest("opt-a")))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("published mock test");
    }

    @Test
    void blocksCheckingAnswerWhenQuestionBelongsToPublishedMockTestVersion() {
        Question q = verifiedQuestion("q-ver", "opt-a");
        when(questionRepository.findById("q-ver")).thenReturn(Optional.of(q));
        when(questionRepository.isReferencedByPublishedTestSnapshot("q-ver")).thenReturn(false);
        when(questionRepository.isReferencedByPublishedTestVersion("q-ver")).thenReturn(true);

        assertThatThrownBy(() -> service.checkDailyPracticeAnswer("q-ver", new DailyPracticeCheckRequest("opt-a")))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void allowsCheckingAnswerForStandaloneDailyPracticeQuestion() {
        Question q = verifiedQuestion("q-dp", "opt-a");
        when(questionRepository.findById("q-dp")).thenReturn(Optional.of(q));
        when(questionRepository.isReferencedByPublishedTestSnapshot("q-dp")).thenReturn(false);
        when(questionRepository.isReferencedByPublishedTestVersion("q-dp")).thenReturn(false);

        DailyPracticeCheckResponse res = service.checkDailyPracticeAnswer(
                "q-dp", new DailyPracticeCheckRequest("opt-a"));

        assertThat(res.correct()).isTrue();
        assertThat(res.correctOptionId()).isEqualTo("opt-a");
        assertThat(res.explanationEn()).isEqualTo("Explanation");
    }

    private Question verifiedQuestion(String id, String correctOptionId) {
        Question q = new Question();
        q.setId(id);
        q.setArchived(false);
        q.setVerificationStatus("verified");
        q.setCorrectOptionId(correctOptionId);
        q.setExplanationEn("Explanation");

        QuestionOption a = new QuestionOption();
        a.setId("opt-a");
        a.setQuestion(q);
        a.setOptionOrder(1);
        a.setLabel("A");
        a.setTextEn("Correct");

        QuestionOption b = new QuestionOption();
        b.setId("opt-b");
        b.setQuestion(q);
        b.setOptionOrder(2);
        b.setLabel("B");
        b.setTextEn("Wrong");

        q.setOptions(List.of(a, b));
        return q;
    }
}
