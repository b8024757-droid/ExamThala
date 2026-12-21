package com.examthala.repository;

import com.examthala.entity.QuestionIssueReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface QuestionIssueReportRepository extends JpaRepository<QuestionIssueReport, String>, JpaSpecificationExecutor<QuestionIssueReport> {

    long countByStatus(String status);
}
