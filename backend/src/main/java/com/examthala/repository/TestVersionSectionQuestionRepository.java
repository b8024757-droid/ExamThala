package com.examthala.repository;

import com.examthala.entity.TestVersionSectionQuestion;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestVersionSectionQuestionRepository extends JpaRepository<TestVersionSectionQuestion, String> {

    List<TestVersionSectionQuestion> findByTestVersionId(String testVersionId);
}
