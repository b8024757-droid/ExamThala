package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "attempt_responses")
public class AttemptResponseEntity {

    @Id
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @Column(name = "attempt_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String attemptId;

    @Column(name = "question_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String questionId;

    @Column(name = "selected_option_id", length = 36, columnDefinition = "CHAR(36)")
    private String selectedOptionId;

    @Column(name = "status", length = 24, nullable = false)
    private String status = "not_visited";

    @Column(name = "time_spent_seconds", nullable = false)
    private int timeSpentSeconds = 0;

    @Column(name = "option_order_json", columnDefinition = "JSON", nullable = false)
    private String optionOrderJson;

    @Column(name = "updated_at", columnDefinition = "DATETIME(3)", nullable = false)
    private Instant updatedAt = Instant.now();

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

    public String getSelectedOptionId() {
        return selectedOptionId;
    }

    public void setSelectedOptionId(String selectedOptionId) {
        this.selectedOptionId = selectedOptionId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public int getTimeSpentSeconds() {
        return timeSpentSeconds;
    }

    public void setTimeSpentSeconds(int timeSpentSeconds) {
        this.timeSpentSeconds = timeSpentSeconds;
    }

    public String getOptionOrderJson() {
        return optionOrderJson;
    }

    public void setOptionOrderJson(String optionOrderJson) {
        this.optionOrderJson = optionOrderJson;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
