package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "test_version_option_snapshots")
public class TestVersionOptionSnapshot {

    @Id
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_snapshot_id", nullable = false)
    private TestVersionQuestionSnapshot questionSnapshot;

    @Column(name = "original_option_id", length = 36, columnDefinition = "CHAR(36)", nullable = false)
    private String originalOptionId;

    @Column(name = "option_order", nullable = false)
    private int optionOrder;

    @Column(name = "label", length = 8, nullable = false)
    private String label;

    @Column(name = "text_en", columnDefinition = "TEXT", nullable = false)
    private String textEn;

    @Column(name = "text_ta", columnDefinition = "TEXT")
    private String textTa;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public TestVersionQuestionSnapshot getQuestionSnapshot() {
        return questionSnapshot;
    }

    public void setQuestionSnapshot(TestVersionQuestionSnapshot questionSnapshot) {
        this.questionSnapshot = questionSnapshot;
    }

    public String getOriginalOptionId() {
        return originalOptionId;
    }

    public void setOriginalOptionId(String originalOptionId) {
        this.originalOptionId = originalOptionId;
    }

    public int getOptionOrder() {
        return optionOrder;
    }

    public void setOptionOrder(int optionOrder) {
        this.optionOrder = optionOrder;
    }

    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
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
}
