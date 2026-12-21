package com.examthala.repository;

import com.examthala.entity.CutoffRecord;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface CutoffRecordRepository extends JpaRepository<CutoffRecord, String>, JpaSpecificationExecutor<CutoffRecord> {

    long countByEditorialStatus(String editorialStatus);

    long countByEditorialStatusIn(List<String> statuses);

    List<CutoffRecord> findByEditorialStatusInOrderByUpdatedAtDesc(List<String> statuses);
}
