package com.examthala.repository;

import com.examthala.entity.TestVersionQuestionSnapshot;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestVersionQuestionSnapshotRepository extends JpaRepository<TestVersionQuestionSnapshot, String> {

    List<TestVersionQuestionSnapshot> findByTestVersionIdOrderByQuestionOrderAsc(String testVersionId);

    long countByTestVersionId(String testVersionId);

    boolean existsByTestVersionId(String testVersionId);
}
