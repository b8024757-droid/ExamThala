package com.examthala.repository;

import com.examthala.entity.TestVersion;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestVersionRepository extends JpaRepository<TestVersion, String> {

    Optional<TestVersion> findByIdAndMockTestId(String id, String mockTestId);

    List<TestVersion> findByMockTestIdOrderByCreatedAtDesc(String mockTestId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT v FROM TestVersion v WHERE v.id = :id")
    Optional<TestVersion> findByIdForUpdate(@Param("id") String id);
}
