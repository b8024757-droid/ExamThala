package com.examthala.repository;

import com.examthala.entity.ResultSubjectPerformance;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResultSubjectPerformanceRepository extends JpaRepository<ResultSubjectPerformance, String> {

    List<ResultSubjectPerformance> findByAttemptId(String attemptId);

    List<ResultSubjectPerformance> findByAttemptIdIn(List<String> attemptIds);
}
