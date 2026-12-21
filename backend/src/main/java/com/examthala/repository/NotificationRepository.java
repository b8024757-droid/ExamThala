package com.examthala.repository;

import com.examthala.entity.Notification;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, String>, JpaSpecificationExecutor<Notification> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    boolean existsByCategoryId(String categoryId);

    boolean existsByRecruitingBodyId(String recruitingBodyId);

    boolean existsByExaminationId(String examinationId);

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<Notification> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);

    @Query("""
            SELECT n FROM Notification n
            JOIN FETCH n.examination e
            JOIN FETCH n.category c
            JOIN FETCH n.recruitingBody rb
            WHERE n.slug = :slug
              AND n.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<Notification> findPublicBySlug(@Param("slug") String slug);

    @Query("""
            SELECT n FROM Notification n
            JOIN n.examination e
            JOIN n.category c
            JOIN n.recruitingBody rb
            WHERE n.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (n.applicationEndDate IS NOT NULL OR n.examDate IS NOT NULL)
            ORDER BY COALESCE(n.examDate, n.applicationEndDate) ASC
            """)
    List<Notification> findPublicCalendarEntries();

    @Query(value = """
            SELECT n FROM Notification n
            JOIN n.examination e
            JOIN n.category c
            JOIN n.recruitingBody rb
            WHERE n.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(n.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(n.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(n.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY n.publishedDate DESC
            """,
            countQuery = """
            SELECT COUNT(n) FROM Notification n
            JOIN n.examination e
            JOIN n.category c
            JOIN n.recruitingBody rb
            WHERE n.editorialStatus = 'published'
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
              AND (LOWER(n.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(n.tamilTitle, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(n.summary) LIKE LOWER(CONCAT('%', :q, '%')))
            """)
    Page<Notification> searchPublic(@Param("q") String q, Pageable pageable);
}
