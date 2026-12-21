package com.examthala.repository;

import com.examthala.entity.ResultReviewedQuestion;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResultReviewedQuestionRepository extends JpaRepository<ResultReviewedQuestion, String> {

    List<ResultReviewedQuestion> findByAttemptIdOrderByQuestionNumberAsc(String attemptId);

    List<ResultReviewedQuestion> findByAttemptIdIn(List<String> attemptIds);
}
