package com.examthala.repository;

import com.examthala.entity.TestVersionSection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestVersionSectionRepository extends JpaRepository<TestVersionSection, String> {

    List<TestVersionSection> findByTestVersionIdOrderBySectionOrderAsc(String testVersionId);
}
