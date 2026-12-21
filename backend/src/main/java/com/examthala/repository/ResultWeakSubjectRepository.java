package com.examthala.repository;

import com.examthala.entity.ResultWeakSubject;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResultWeakSubjectRepository extends JpaRepository<ResultWeakSubject, String> {

    List<ResultWeakSubject> findByAttemptIdOrderByItemOrderAsc(String attemptId);
}
