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
@Table(name = "strategy_tactics")
public class StrategyTactic {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "strategy_id", columnDefinition = "CHAR(36)", nullable = false)
    private PreparationStrategy strategy;

    @Column(name = "tactic_order", nullable = false)
    private int tacticOrder;

    @Column(name = "tactic_text", length = 500, nullable = false)
    private String tacticText;

    public StrategyTactic() {
    }

    public StrategyTactic(PreparationStrategy strategy, int tacticOrder, String tacticText) {
        this.strategy = strategy;
        this.tacticOrder = tacticOrder;
        this.tacticText = tacticText;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public PreparationStrategy getStrategy() {
        return strategy;
    }

    public void setStrategy(PreparationStrategy strategy) {
        this.strategy = strategy;
    }

    public int getTacticOrder() {
        return tacticOrder;
    }

    public void setTacticOrder(int tacticOrder) {
        this.tacticOrder = tacticOrder;
    }

    public String getTacticText() {
        return tacticText;
    }

    public void setTacticText(String tacticText) {
        this.tacticText = tacticText;
    }
}
