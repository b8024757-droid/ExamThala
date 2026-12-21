package com.examthala.repository;

import com.examthala.entity.PreparationRoadmap;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PreparationRoadmapRepository extends JpaRepository<PreparationRoadmap, String>, JpaSpecificationExecutor<PreparationRoadmap> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<PreparationRoadmap> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT rm FROM PreparationRoadmap rm
            JOIN rm.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE rm.slug = :slug
              AND rm.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<PreparationRoadmap> findPublicBySlug(@Param("slug") String slug);
}
