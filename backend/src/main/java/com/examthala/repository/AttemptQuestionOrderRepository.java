package com.examthala.repository;

import com.examthala.entity.AttemptQuestionOrder;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttemptQuestionOrderRepository extends JpaRepository<AttemptQuestionOrder, String> {

    List<AttemptQuestionOrder> findByAttemptIdOrderByQuestionOrderAsc(String attemptId);
}
