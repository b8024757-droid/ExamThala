package com.examthala.repository;

import com.examthala.entity.CurrentAffairsArticle;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CurrentAffairsArticleRepository extends JpaRepository<CurrentAffairsArticle, String>, JpaSpecificationExecutor<CurrentAffairsArticle> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<CurrentAffairsArticle> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    Optional<CurrentAffairsArticle> findBySlugAndEditorialStatus(String slug, String editorialStatus);

    @Query(value = """
            SELECT a FROM CurrentAffairsArticle a
            WHERE a.editorialStatus = 'published'
              AND (LOWER(a.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(a.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(a.topic) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(a.summary) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(a.tamilSummary, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY a.publishedDate DESC
            """,
            countQuery = """
            SELECT COUNT(a) FROM CurrentAffairsArticle a
            WHERE a.editorialStatus = 'published'
              AND (LOWER(a.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(a.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(a.topic) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(a.summary) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(a.tamilSummary, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<CurrentAffairsArticle> searchPublic(@Param("q") String q, Pageable pageable);
}
