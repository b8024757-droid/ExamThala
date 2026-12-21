package com.examthala.repository;

import com.examthala.entity.ExamPattern;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ExamPatternRepository extends JpaRepository<ExamPattern, String>, JpaSpecificationExecutor<ExamPattern> {

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<ExamPattern> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);
}
