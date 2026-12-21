package com.examthala.repository;

import com.examthala.entity.SeoMetadata;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SeoMetadataRepository extends JpaRepository<SeoMetadata, String> {

    List<SeoMetadata> findAllByOrderByPageIdAsc();

    Optional<SeoMetadata> findByPageId(String pageId);

    Optional<SeoMetadata> findByCanonicalPath(String canonicalPath);
}
