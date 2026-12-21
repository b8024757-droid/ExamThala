package com.examthala.repository;

import com.examthala.entity.PreparationStrategy;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PreparationStrategyRepository extends JpaRepository<PreparationStrategy, String>, JpaSpecificationExecutor<PreparationStrategy> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<PreparationStrategy> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT s FROM PreparationStrategy s
            JOIN s.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE s.slug = :slug
              AND s.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<PreparationStrategy> findPublicBySlug(@Param("slug") String slug);
}
