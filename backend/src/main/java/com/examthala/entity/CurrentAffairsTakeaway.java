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
@Table(name = "current_affairs_takeaways")
public class CurrentAffairsTakeaway {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "article_id", columnDefinition = "CHAR(36)", nullable = false)
    private CurrentAffairsArticle article;

    @Column(name = "takeaway_order", nullable = false)
    private int takeawayOrder;

    @Column(name = "takeaway_text", length = 500, nullable = false)
    private String takeawayText;

    public CurrentAffairsTakeaway() {
    }

    public CurrentAffairsTakeaway(CurrentAffairsArticle article, int takeawayOrder, String takeawayText) {
        this.article = article;
        this.takeawayOrder = takeawayOrder;
        this.takeawayText = takeawayText;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public CurrentAffairsArticle getArticle() {
        return article;
    }

    public void setArticle(CurrentAffairsArticle article) {
        this.article = article;
    }

    public int getTakeawayOrder() {
        return takeawayOrder;
    }

    public void setTakeawayOrder(int takeawayOrder) {
        this.takeawayOrder = takeawayOrder;
    }

    public String getTakeawayText() {
        return takeawayText;
    }

    public void setTakeawayText(String takeawayText) {
        this.takeawayText = takeawayText;
    }
}
