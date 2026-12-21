package com.examthala.repository;

import com.examthala.entity.TestResult;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestResultRepository extends JpaRepository<TestResult, String> {

    List<TestResult> findByMockTestId(String mockTestId);

    List<TestResult> findByTestVersionId(String testVersionId);
}
