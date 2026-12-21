package com.examthala.mapper;

import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.pdf.PdfExtractedQuestionResponse;
import com.examthala.dto.pdf.PdfImportJobProgressResponse;
import com.examthala.dto.pdf.PdfImportJobResponse;
import com.examthala.dto.pdf.PdfOcrPageDto;
import com.examthala.entity.PdfImportExtractedOption;
import com.examthala.entity.PdfImportExtractedQuestion;
import com.examthala.entity.PdfImportJob;
import com.examthala.entity.PdfImportJobOcrPage;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Pure mapper converting Phase 5 PDF import entities to safe administrative DTOs.
 * Never exposes internal storage keys or filesystem paths.
 */
@Component
public class PdfImportMapper {

    public PdfOcrPageDto toOcrPageDto(PdfImportJobOcrPage page) {
        return new PdfOcrPageDto(
                page.getPageNumber(),
                page.getOcrStatus(),
                page.getNote(),
                page.getProcessedAt()
        );
    }

    public PdfExtractedQuestionResponse toExtractedQuestionResponse(PdfImportExtractedQuestion eq) {
        List<AnswerOptionDto> options = eq.getOptions().stream()
                .sorted(Comparator.comparingInt(PdfImportExtractedOption::getOptionOrder))
                .map(opt -> new AnswerOptionDto(
                        opt.getId(),
                        opt.getLabel(),
                        opt.getTextEn(),
                        opt.getTextTa()
                ))
                .toList();

        return new PdfExtractedQuestionResponse(
                eq.getId(),
                eq.getJob() != null ? eq.getJob().getId() : null,
                eq.getSourcePageNumber(),
                eq.getQuestionNumberInPaper(),
                eq.getTextEn(),
                eq.getTextTa(),
                options,
                eq.getCorrectOptionId(),
                eq.getSubject(),
                eq.getTopic(),
                eq.getDifficulty(),
                eq.getExplanationEn(),
                eq.getExplanationTa(),
                eq.getVerificationStatus(),
                eq.getDuplicateSimilarityPercent(),
                eq.getDuplicateMatchedQuestionId(),
                eq.getExtractionWarning(),
                eq.getPromotedQuestionId(),
                eq.getUpdatedAt()
        );
    }

    public PdfImportJobResponse toJobResponse(PdfImportJob job, boolean includeQuestions, boolean fileAvailable) {
        List<PdfOcrPageDto> ocrDetails = job.getOcrPages().stream()
                .sorted(Comparator.comparingInt(PdfImportJobOcrPage::getPageNumber))
                .map(this::toOcrPageDto)
                .toList();

        List<Integer> ocrPageNumbers = ocrDetails.stream()
                .map(PdfOcrPageDto::pageNumber)
                .toList();

        List<PdfExtractedQuestionResponse> extracted = includeQuestions
                ? job.getExtractedQuestions().stream()
                        .sorted(Comparator.comparingInt(PdfImportExtractedQuestion::getSourcePageNumber)
                                .thenComparingInt(PdfImportExtractedQuestion::getQuestionNumberInPaper))
                        .map(this::toExtractedQuestionResponse)
                        .toList()
                : List.of();

        return new PdfImportJobResponse(
                job.getId(),
                job.getSanitizedFileName(),
                job.getFileSizeMb(),
                job.getFileSizeBytes(),
                job.getSha256Checksum(),
                job.getTotalPages(),
                job.getProcessedPages(),
                ocrPageNumbers,
                ocrDetails,
                job.isOcrAttempted(),
                job.isOcrAvailable(),
                job.getExamination() != null ? job.getExamination().getId() : null,
                job.getSubject(),
                job.getLanguage(),
                job.isCopyrightAcknowledged(),
                job.getStatus(),
                job.getErrorMessage(),
                job.getRetryCount(),
                fileAvailable,
                extracted,
                job.getCreatedAt(),
                job.getUpdatedAt(),
                job.getCompletedAt()
        );
    }

    public PdfImportJobProgressResponse toProgressResponse(PdfImportJob job) {
        List<PdfOcrPageDto> ocrDetails = job.getOcrPages().stream()
                .sorted(Comparator.comparingInt(PdfImportJobOcrPage::getPageNumber))
                .map(this::toOcrPageDto)
                .toList();

        int totalPages = job.getTotalPages();
        int processedPages = job.getProcessedPages();
        int pct = totalPages > 0 ? Math.min(100, Math.round((processedPages * 100.0f) / totalPages)) : 0;

        int extractedCount = job.getExtractedQuestions().size();
        int verifiedCount = (int) job.getExtractedQuestions().stream()
                .filter(q -> "verified".equals(q.getVerificationStatus()))
                .count();
        int promotedCount = (int) job.getExtractedQuestions().stream()
                .filter(q -> q.getPromotedQuestionId() != null)
                .count();

        return new PdfImportJobProgressResponse(
                job.getId(),
                job.getStatus(),
                totalPages,
                processedPages,
                pct,
                extractedCount,
                verifiedCount,
                promotedCount,
                job.isOcrAttempted(),
                job.isOcrAvailable(),
                ocrDetails,
                job.getErrorMessage(),
                job.getLastHeartbeatAt(),
                job.getUpdatedAt()
        );
    }
}
