package com.examthala.repository;

import com.examthala.entity.Question;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface QuestionRepository extends JpaRepository<Question, String>, JpaSpecificationExecutor<Question> {

    /**
     * Returns verified, non-archived questions that are NOT part of any published mock test version
     * or published snapshot — preventing daily practice from ever leaking active test answer keys.
     */
    @Query("""
            SELECT q FROM Question q
            WHERE q.archived = false
              AND q.verificationStatus = 'verified'
              AND q.correctOptionId IS NOT NULL
              AND q.id NOT IN (
                  SELECT snap.questionId FROM TestVersionQuestionSnapshot snap
                  JOIN TestVersion tv ON tv.id = snap.testVersionId
                  JOIN MockTest mt ON mt.id = tv.mockTest.id
                  WHERE tv.editorialStatus = 'published'
                     OR mt.editorialStatus = 'published'
              )
              AND q.id NOT IN (
                  SELECT tvsq.questionId FROM TestVersionSectionQuestion tvsq
                  JOIN TestVersion tv2 ON tv2.id = tvsq.testVersionId
                  WHERE tv2.editorialStatus = 'published'
              )
            ORDER BY q.updatedAt DESC
            """)
    List<Question> findEligibleDailyPracticeQuestions(Pageable pageable);

    @Query("""
            SELECT CASE WHEN COUNT(snap) > 0 THEN true ELSE false END
            FROM TestVersionQuestionSnapshot snap
            JOIN TestVersion tv ON tv.id = snap.testVersionId
            JOIN MockTest mt ON mt.id = tv.mockTest.id
            WHERE snap.questionId = :questionId
              AND (tv.editorialStatus = 'published' OR mt.editorialStatus = 'published')
            """)
    boolean isReferencedByPublishedTestSnapshot(@Param("questionId") String questionId);

    @Query("""
            SELECT CASE WHEN COUNT(tvsq) > 0 THEN true ELSE false END
            FROM TestVersionSectionQuestion tvsq
            JOIN TestVersion tv ON tv.id = tvsq.testVersionId
            WHERE tvsq.questionId = :questionId
              AND tv.editorialStatus = 'published'
            """)
    boolean isReferencedByPublishedTestVersion(@Param("questionId") String questionId);

    List<Question> findByPdfImportJobId(String pdfImportJobId);

    List<Question> findByExaminationIdAndArchivedFalse(String examinationId);

    long countByArchivedFalse();

    long countByArchivedFalseAndVerificationStatus(String verificationStatus);
}
