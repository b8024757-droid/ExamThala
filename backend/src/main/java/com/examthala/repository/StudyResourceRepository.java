package com.examthala.repository;

import com.examthala.entity.StudyResource;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudyResourceRepository extends JpaRepository<StudyResource, String>, JpaSpecificationExecutor<StudyResource> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    boolean existsByCategoryId(String categoryId);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<StudyResource> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT r FROM StudyResource r
            JOIN r.examination e
            JOIN r.category c
            JOIN e.category ec
            JOIN e.recruitingBody rb
            WHERE r.slug = :slug
              AND r.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND ec.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<StudyResource> findPublicBySlug(@Param("slug") String slug);

    @Query(value = """
            SELECT r FROM StudyResource r
            JOIN r.examination e
            JOIN r.category c
            JOIN e.category ec
            JOIN e.recruitingBody rb
            WHERE r.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND ec.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(r.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(r.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(r.subject) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(r.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY r.publishedDate DESC
            """,
            countQuery = """
            SELECT COUNT(r) FROM StudyResource r
            JOIN r.examination e
            JOIN r.category c
            JOIN e.category ec
            JOIN e.recruitingBody rb
            WHERE r.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND ec.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(r.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(r.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(r.subject) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(r.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<StudyResource> searchPublic(@Param("q") String q, Pageable pageable);
}
