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
@Table(name = "roadmap_phase_resources")
public class RoadmapPhaseResource {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "phase_id", columnDefinition = "CHAR(36)", nullable = false)
    private RoadmapPhase phase;

    @Column(name = "item_order", nullable = false)
    private int itemOrder;

    @Column(name = "resource_label", length = 300, nullable = false)
    private String resourceLabel;

    public RoadmapPhaseResource() {
    }

    public RoadmapPhaseResource(RoadmapPhase phase, int itemOrder, String resourceLabel) {
        this.phase = phase;
        this.itemOrder = itemOrder;
        this.resourceLabel = resourceLabel;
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

    public String getResourceLabel() {
        return resourceLabel;
    }

    public void setResourceLabel(String resourceLabel) {
        this.resourceLabel = resourceLabel;
    }
}
