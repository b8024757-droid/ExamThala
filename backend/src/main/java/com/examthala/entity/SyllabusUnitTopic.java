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
@Table(name = "syllabus_unit_topics")
public class SyllabusUnitTopic {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "unit_id", columnDefinition = "CHAR(36)", nullable = false)
    private SyllabusUnit unit;

    @Column(name = "topic_order", nullable = false)
    private int topicOrder;

    @Column(name = "topic_text", length = 500, nullable = false)
    private String topicText;

    public SyllabusUnitTopic() {
    }

    public SyllabusUnitTopic(SyllabusUnit unit, int topicOrder, String topicText) {
        this.unit = unit;
        this.topicOrder = topicOrder;
        this.topicText = topicText;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public SyllabusUnit getUnit() {
        return unit;
    }

    public void setUnit(SyllabusUnit unit) {
        this.unit = unit;
    }

    public int getTopicOrder() {
        return topicOrder;
    }

    public void setTopicOrder(int topicOrder) {
        this.topicOrder = topicOrder;
    }

    public String getTopicText() {
        return topicText;
    }

    public void setTopicText(String topicText) {
        this.topicText = topicText;
    }
}
