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
@Table(name = "roadmap_phases")
public class RoadmapPhase {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "roadmap_id", columnDefinition = "CHAR(36)", nullable = false)
    private PreparationRoadmap roadmap;

    @Column(name = "phase_order", nullable = false)
    private int phaseOrder;

    @Column(name = "phase_number", nullable = false)
    private int phaseNumber;

    @Column(name = "title", length = 240, nullable = false)
    private String title;

    @Column(name = "duration_label", length = 120, nullable = false)
    private String durationLabel;

    @OneToMany(mappedBy = "phase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("itemOrder ASC")
    private List<RoadmapPhaseObjective> objectives = new ArrayList<>();

    @OneToMany(mappedBy = "phase", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("itemOrder ASC")
    private List<RoadmapPhaseResource> recommendedResources = new ArrayList<>();

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public PreparationRoadmap getRoadmap() {
        return roadmap;
    }

    public void setRoadmap(PreparationRoadmap roadmap) {
        this.roadmap = roadmap;
    }

    public int getPhaseOrder() {
        return phaseOrder;
    }

    public void setPhaseOrder(int phaseOrder) {
        this.phaseOrder = phaseOrder;
    }

    public int getPhaseNumber() {
        return phaseNumber;
    }

    public void setPhaseNumber(int phaseNumber) {
        this.phaseNumber = phaseNumber;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDurationLabel() {
        return durationLabel;
    }

    public void setDurationLabel(String durationLabel) {
        this.durationLabel = durationLabel;
    }

    public List<RoadmapPhaseObjective> getObjectives() {
        return objectives;
    }

    public void setObjectives(List<RoadmapPhaseObjective> objectives) {
        this.objectives = objectives;
    }

    public List<RoadmapPhaseResource> getRecommendedResources() {
        return recommendedResources;
    }

    public void setRecommendedResources(List<RoadmapPhaseResource> recommendedResources) {
        this.recommendedResources = recommendedResources;
    }
}
