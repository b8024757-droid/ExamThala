package com.examthala.repository;

import com.examthala.entity.Syllabus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SyllabusRepository extends JpaRepository<Syllabus, String>, JpaSpecificationExecutor<Syllabus> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<Syllabus> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT s FROM Syllabus s
            JOIN s.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE s.slug = :slug
              AND s.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<Syllabus> findPublicBySlug(@Param("slug") String slug);

    @Query(value = """
            SELECT DISTINCT s FROM Syllabus s
            JOIN s.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            LEFT JOIN s.units u
            WHERE s.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(s.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(s.overview) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(u.title, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(u.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY s.updatedAt DESC
            """,
            countQuery = """
            SELECT COUNT(DISTINCT s) FROM Syllabus s
            JOIN s.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            LEFT JOIN s.units u
            WHERE s.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(s.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(s.overview) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(u.title, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(u.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Syllabus> searchPublic(@Param("q") String q, Pageable pageable);
}
