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
@Table(name = "roadmap_phase_objectives")
public class RoadmapPhaseObjective {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "phase_id", columnDefinition = "CHAR(36)", nullable = false)
    private RoadmapPhase phase;

    @Column(name = "item_order", nullable = false)
    private int itemOrder;

    @Column(name = "objective_text", length = 500, nullable = false)
    private String objectiveText;

    public RoadmapPhaseObjective() {
    }

    public RoadmapPhaseObjective(RoadmapPhase phase, int itemOrder, String objectiveText) {
        this.phase = phase;
        this.itemOrder = itemOrder;
        this.objectiveText = objectiveText;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public RoadmapPhase getPhase() {
        return phase;
    }

    public void setPhase(RoadmapPhase phase) {
        this.phase = phase;
    }

    public int getItemOrder() {
        return itemOrder;
    }

    public void setItemOrder(int itemOrder) {
        this.itemOrder = itemOrder;
    }

    public String getObjectiveText() {
        return objectiveText;
    }

    public void setObjectiveText(String objectiveText) {
        this.objectiveText = objectiveText;
    }
}
