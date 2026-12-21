package com.examthala.repository;

import com.examthala.entity.PdfImportExtractedQuestion;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PdfImportExtractedQuestionRepository extends JpaRepository<PdfImportExtractedQuestion, String> {

    List<PdfImportExtractedQuestion> findByJobIdOrderBySourcePageNumberAscQuestionNumberInPaperAsc(String jobId);

    Optional<PdfImportExtractedQuestion> findByIdAndJobId(String id, String jobId);

    void deleteByJobId(String jobId);

    long countByJobId(String jobId);

    long countByJobIdAndPromotedQuestionIdIsNotNull(String jobId);
}
