package com.examthala.repository;

import com.examthala.entity.StudyResourceFile;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudyResourceFileRepository extends JpaRepository<StudyResourceFile, String> {

    Optional<StudyResourceFile> findByStudyResourceId(String studyResourceId);

    Optional<StudyResourceFile> findByStudyResourceSlug(String slug);

    boolean existsByStudyResourceId(String studyResourceId);
}
