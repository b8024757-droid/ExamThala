package com.examthala.repository;

import com.examthala.entity.PdfImportJob;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PdfImportJobRepository extends JpaRepository<PdfImportJob, String>, JpaSpecificationExecutor<PdfImportJob> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT j FROM PdfImportJob j WHERE j.id = :id")
    Optional<PdfImportJob> findByIdForUpdate(@Param("id") String id);

    @Query("""
            SELECT j.id FROM PdfImportJob j
            WHERE j.status IN ('uploading', 'extracting')
              AND (j.lastHeartbeatAt IS NULL OR j.lastHeartbeatAt < :cutoff)
            ORDER BY j.updatedAt ASC
            """)
    List<String> findStaleActiveJobIds(@Param("cutoff") Instant cutoff, Pageable pageable);

    @Query("""
            SELECT j.id FROM PdfImportJob j
            WHERE j.status IN ('completed', 'cancelled', 'failed')
              AND j.filePurgedAt IS NULL
              AND j.updatedAt < :cutoff
            ORDER BY j.updatedAt ASC
            """)
    List<String> findRetentionExpiredJobIds(@Param("cutoff") Instant cutoff, Pageable pageable);

    @Query("SELECT j.cancelRequested FROM PdfImportJob j WHERE j.id = :id")
    Optional<Boolean> isCancelRequested(@Param("id") String id);

    long countByStatus(String status);
}
