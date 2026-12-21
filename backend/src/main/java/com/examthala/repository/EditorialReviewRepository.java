package com.examthala.repository;

import com.examthala.entity.EditorialReview;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EditorialReviewRepository extends JpaRepository<EditorialReview, String> {

    List<EditorialReview> findByEntityTypeAndEntityIdOrderByCreatedAtDesc(String entityType, String entityId);

    Page<EditorialReview> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
