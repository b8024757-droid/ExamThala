package com.examthala.repository;

import com.examthala.entity.Examination;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExaminationRepository extends JpaRepository<Examination, String>, JpaSpecificationExecutor<Examination> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    boolean existsByCategoryId(String categoryId);

    boolean existsByRecruitingBodyId(String recruitingBodyId);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<Examination> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT e FROM Examination e
            JOIN FETCH e.category c
            JOIN FETCH e.recruitingBody rb
            WHERE e.slug = :slug
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<Examination> findPublicBySlug(@Param("slug") String slug);

    @Query(value = """
            SELECT e FROM Examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(e.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(e.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(e.shortCode) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(e.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY e.featured DESC, e.updatedAt DESC
            """,
            countQuery = """
            SELECT COUNT(e) FROM Examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(e.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(e.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(e.shortCode) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(e.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Examination> searchPublic(@Param("q") String q, Pageable pageable);
}
