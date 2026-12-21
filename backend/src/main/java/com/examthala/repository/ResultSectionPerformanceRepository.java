package com.examthala.repository;

import com.examthala.entity.ResultSectionPerformance;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResultSectionPerformanceRepository extends JpaRepository<ResultSectionPerformance, String> {

    List<ResultSectionPerformance> findByAttemptIdOrderBySectionOrderAsc(String attemptId);

    List<ResultSectionPerformance> findByAttemptIdIn(List<String> attemptIds);
}
