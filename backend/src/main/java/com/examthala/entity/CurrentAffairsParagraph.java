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
@Table(name = "current_affairs_paragraphs")
public class CurrentAffairsParagraph {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", length = 36, columnDefinition = "CHAR(36)", nullable = false, updatable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "article_id", columnDefinition = "CHAR(36)", nullable = false)
    private CurrentAffairsArticle article;

    @Column(name = "paragraph_order", nullable = false)
    private int paragraphOrder;

    @Column(name = "body_text", columnDefinition = "TEXT", nullable = false)
    private String bodyText;

    public CurrentAffairsParagraph() {
    }

    public CurrentAffairsParagraph(CurrentAffairsArticle article, int paragraphOrder, String bodyText) {
        this.article = article;
        this.paragraphOrder = paragraphOrder;
        this.bodyText = bodyText;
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

    public int getParagraphOrder() {
        return paragraphOrder;
    }

    public void setParagraphOrder(int paragraphOrder) {
        this.paragraphOrder = paragraphOrder;
    }

    public String getBodyText() {
        return bodyText;
    }

    public void setBodyText(String bodyText) {
        this.bodyText = bodyText;
    }
}
