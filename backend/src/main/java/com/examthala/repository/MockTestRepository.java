package com.examthala.repository;

import com.examthala.entity.MockTest;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MockTestRepository extends JpaRepository<MockTest, String>, JpaSpecificationExecutor<MockTest> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM MockTest m WHERE m.id = :id")
    Optional<MockTest> findByIdForUpdate(@Param("id") String id);

    @Query("""
            SELECT m FROM MockTest m
            JOIN m.examination e
            JOIN e.category c
            JOIN e.recruitingBody rb
            WHERE m.slug = :slug
              AND m.editorialStatus = 'published'
              AND m.publishedVersionId IS NOT NULL
              AND e.editorialStatus = 'published'
              AND c.editorialStatus = 'published'
              AND rb.editorialStatus = 'published'
            """)
    Optional<MockTest> findPublicBySlug(@Param("slug") String slug);

    long countByEditorialStatus(String editorialStatus);
}
