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
@Table(name = "study_resource_highlights")
public class StudyResourceHighlight {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "study_resource_id", columnDefinition = "CHAR(36)", nullable = false)
    private StudyResource studyResource;

    @Column(name = "highlight_order", nullable = false)
    private int highlightOrder;

    @Column(name = "highlight_text", length = 500, nullable = false)
    private String highlightText;

    public StudyResourceHighlight() {
    }

    public StudyResourceHighlight(StudyResource studyResource, int highlightOrder, String highlightText) {
        this.studyResource = studyResource;
        this.highlightOrder = highlightOrder;
        this.highlightText = highlightText;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public StudyResource getStudyResource() {
        return studyResource;
    }

    public void setStudyResource(StudyResource studyResource) {
        this.studyResource = studyResource;
    }

    public int getHighlightOrder() {
        return highlightOrder;
    }

    public void setHighlightOrder(int highlightOrder) {
        this.highlightOrder = highlightOrder;
    }

    public String getHighlightText() {
        return highlightText;
    }

    public void setHighlightText(String highlightText) {
        this.highlightText = highlightText;
    }
}
