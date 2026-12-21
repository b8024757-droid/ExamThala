package com.examthala.repository;

import com.examthala.entity.RecruitingBody;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface RecruitingBodyRepository extends JpaRepository<RecruitingBody, String>, JpaSpecificationExecutor<RecruitingBody> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCaseAndIdNot(String slug, String id);

    Optional<RecruitingBody> findBySlugAndEditorialStatus(String slug, String editorialStatus);

    List<RecruitingBody> findByEditorialStatusOrderByAcronymAsc(String editorialStatus);

    List<RecruitingBody> findByEditorialStatusAndJurisdictionOrderByAcronymAsc(String editorialStatus, String jurisdiction);

    long countByEditorialStatus(String editorialStatus);
}
