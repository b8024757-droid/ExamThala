package com.examthala.repository;

import com.examthala.entity.Category;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CategoryRepository extends JpaRepository<Category, String>, JpaSpecificationExecutor<Category> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    Optional<Category> findBySlugAndEditorialStatus(String slug, String editorialStatus);

    List<Category> findByEditorialStatusOrderByDisplayOrderAscNameAsc(String editorialStatus);

    long countByEditorialStatus(String editorialStatus);
}
