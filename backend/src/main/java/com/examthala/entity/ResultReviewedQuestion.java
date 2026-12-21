package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "result_reviewed_questions")
public class ResultReviewedQuestion {

    @Id
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @Column(name = "attempt_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String attemptId;

    @Column(name = "question_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String questionId;

    @Column(name = "question_number", nullable = false)
    private int questionNumber;

    @Column(name = "section_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String sectionId;

    @Column(name = "subject", length = 160, nullable = false)
    private String subject;

    @Column(name = "topic", length = 200, nullable = false)
    private String topic;

    @Column(name = "text_en", columnDefinition = "TEXT", nullable = false)
    private String textEn;

    @Column(name = "text_ta", columnDefinition = "TEXT")
    private String textTa;

    @Column(name = "options_json", columnDefinition = "JSON", nullable = false)
    private String optionsJson;

    @Column(name = "selected_option_id", length = 36, columnDefinition = "CHAR(36)")
    private String selectedOptionId;

    @Column(name = "correct_option_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String correctOptionId;

    @Column(name = "explanation_en", columnDefinition = "TEXT")
    private String explanationEn;

    @Column(name = "explanation_ta", columnDefinition = "TEXT")
    private String explanationTa;

    @Column(name = "marks_earned", precision = 6, scale = 2, nullable = false)
    private BigDecimal marksEarned;

    @Column(name = "outcome", length = 16, nullable = false)
    private String outcome;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getAttemptId() {
        return attemptId;
    }

    public void setAttemptId(String attemptId) {
        this.attemptId = attemptId;
    }

    public String getQuestionId() {
        return questionId;
    }

    public void setQuestionId(String questionId) {
        this.questionId = questionId;
    }

    public int getQuestionNumber() {
        return questionNumber;
    }

    public void setQuestionNumber(int questionNumber) {
        this.questionNumber = questionNumber;
    }

    public String getSectionId() {
        return sectionId;
    }

    public void setSectionId(String sectionId) {
        this.sectionId = sectionId;
    }

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getTopic() {
        return topic;
    }

    public void setTopic(String topic) {
        this.topic = topic;
    }

    public String getTextEn() {
        return textEn;
    }

    public void setTextEn(String textEn) {
        this.textEn = textEn;
    }

    public String getTextTa() {
        return textTa;
    }

    public void setTextTa(String textTa) {
        this.textTa = textTa;
    }

    public String getOptionsJson() {
        return optionsJson;
    }

    public void setOptionsJson(String optionsJson) {
        this.optionsJson = optionsJson;
    }

    public String getSelectedOptionId() {
        return selectedOptionId;
    }

    public void setSelectedOptionId(String selectedOptionId) {
        this.selectedOptionId = selectedOptionId;
    }

    public String getCorrectOptionId() {
        return correctOptionId;
    }

    public void setCorrectOptionId(String correctOptionId) {
        this.correctOptionId = correctOptionId;
    }

    public String getExplanationEn() {
        return explanationEn;
    }

    public void setExplanationEn(String explanationEn) {
        this.explanationEn = explanationEn;
    }

    public String getExplanationTa() {
        return explanationTa;
    }

    public void setExplanationTa(String explanationTa) {
        this.explanationTa = explanationTa;
    }

    public BigDecimal getMarksEarned() {
        return marksEarned;
    }

    public void setMarksEarned(BigDecimal marksEarned) {
        this.marksEarned = marksEarned;
    }

    public String getOutcome() {
        return outcome;
    }

    public void setOutcome(String outcome) {
        this.outcome = outcome;
    }
}
