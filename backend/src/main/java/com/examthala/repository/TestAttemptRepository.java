package com.examthala.repository;

import com.examthala.entity.TestAttempt;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestAttemptRepository extends JpaRepository<TestAttempt, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM TestAttempt a WHERE a.id = :id")
    Optional<TestAttempt> findByIdForUpdate(@Param("id") String id);

    @Query("""
            SELECT a.id FROM TestAttempt a
            WHERE a.mode = 'timed'
              AND a.submittedAt IS NULL
              AND a.deadlineAt IS NOT NULL
              AND a.deadlineAt <= :now
            ORDER BY a.deadlineAt ASC
            """)
    List<String> findExpiredUnsubmittedAttemptIds(@Param("now") Instant now, Pageable pageable);

    long countByMockTestId(String mockTestId);

    long countByMockTestIdAndSubmittedAtIsNotNull(String mockTestId);

    long countByTestVersionId(String testVersionId);

    long countByTestVersionIdAndSubmittedAtIsNotNull(String testVersionId);

    long countBySubmittedAtIsNotNull();

    long countBySubmittedAtIsNull();
}
