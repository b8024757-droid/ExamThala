package com.examthala.repository;

import com.examthala.entity.PdfImportJobOcrPage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PdfImportJobOcrPageRepository extends JpaRepository<PdfImportJobOcrPage, String> {

    List<PdfImportJobOcrPage> findByJobIdOrderByPageNumberAsc(String jobId);

    void deleteByJobId(String jobId);
}
