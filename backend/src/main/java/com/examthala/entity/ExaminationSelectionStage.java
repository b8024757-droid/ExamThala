package com.examthala.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "examination_selection_stages")
public class ExaminationSelectionStage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "examination_id", columnDefinition = "CHAR(36)", nullable = false)
    private Examination examination;

    @Column(name = "stage_order", nullable = false)
    private int stageOrder;

    @Column(name = "stage_label", length = 200, nullable = false)
    private String stageLabel;

    public ExaminationSelectionStage() {
    }

    public ExaminationSelectionStage(Examination examination, int stageOrder, String stageLabel) {
        this.examination = examination;
        this.stageOrder = stageOrder;
        this.stageLabel = stageLabel;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Examination getExamination() {
        return examination;
    }

    public void setExamination(Examination examination) {
        this.examination = examination;
    }

    public int getStageOrder() {
        return stageOrder;
    }

    public void setStageOrder(int stageOrder) {
        this.stageOrder = stageOrder;
    }

    public String getStageLabel() {
        return stageLabel;
    }

    public void setStageLabel(String stageLabel) {
        this.stageLabel = stageLabel;
    }
}
