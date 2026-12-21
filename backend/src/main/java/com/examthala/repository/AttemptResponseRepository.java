package com.examthala.repository;

import com.examthala.entity.AttemptResponseEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttemptResponseRepository extends JpaRepository<AttemptResponseEntity, String> {

    List<AttemptResponseEntity> findByAttemptId(String attemptId);

    Optional<AttemptResponseEntity> findByAttemptIdAndQuestionId(String attemptId, String questionId);
}
