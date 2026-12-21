package com.examthala.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "syllabus_units")
public class SyllabusUnit {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "syllabus_id", columnDefinition = "CHAR(36)", nullable = false)
    private Syllabus syllabus;

    @Column(name = "unit_order", nullable = false)
    private int unitOrder;

    @Column(name = "unit_number", length = 40, nullable = false)
    private String unitNumber;

    @Column(name = "title", length = 260, nullable = false)
    private String title;

    @Column(name = "tamil_title", length = 360)
    private String tamilTitle;

    @Column(name = "weightage_hint", length = 160, nullable = false)
    private String weightageHint;

    @OneToMany(mappedBy = "unit", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("topicOrder ASC")
    private List<SyllabusUnitTopic> topics = new ArrayList<>();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Syllabus getSyllabus() {
        return syllabus;
    }

    public void setSyllabus(Syllabus syllabus) {
        this.syllabus = syllabus;
    }

    public int getUnitOrder() {
        return unitOrder;
    }

    public void setUnitOrder(int unitOrder) {
        this.unitOrder = unitOrder;
    }

    public String getUnitNumber() {
        return unitNumber;
    }

    public void setUnitNumber(String unitNumber) {
        this.unitNumber = unitNumber;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getTamilTitle() {
        return tamilTitle;
    }

    public void setTamilTitle(String tamilTitle) {
        this.tamilTitle = tamilTitle;
    }

    public String getWeightageHint() {
        return weightageHint;
    }

    public void setWeightageHint(String weightageHint) {
        this.weightageHint = weightageHint;
    }

    public List<SyllabusUnitTopic> getTopics() {
        return topics;
    }

    public void setTopics(List<SyllabusUnitTopic> topics) {
        this.topics = topics;
    }
}
