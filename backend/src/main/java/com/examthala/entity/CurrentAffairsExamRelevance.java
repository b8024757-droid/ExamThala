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
@Table(name = "current_affairs_exam_relevance")
public class CurrentAffairsExamRelevance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "article_id", columnDefinition = "CHAR(36)", nullable = false)
    private CurrentAffairsArticle article;

    @Column(name = "item_order", nullable = false)
    private int itemOrder;

    @Column(name = "exam_label", length = 160, nullable = false)
    private String examLabel;

    public CurrentAffairsExamRelevance() {
    }

    public CurrentAffairsExamRelevance(CurrentAffairsArticle article, int itemOrder, String examLabel) {
        this.article = article;
        this.itemOrder = itemOrder;
        this.examLabel = examLabel;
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

    public int getItemOrder() {
        return itemOrder;
    }

    public void setItemOrder(int itemOrder) {
        this.itemOrder = itemOrder;
    }

    public String getExamLabel() {
        return examLabel;
    }

    public void setExamLabel(String examLabel) {
        this.examLabel = examLabel;
    }
}
