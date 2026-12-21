package com.examthala.service.pdf;

import com.examthala.config.AppProperties;
import com.examthala.entity.PdfImportJob;
import com.examthala.repository.PdfImportJobRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Recovers interrupted PDF extraction jobs after server restarts or stalled workers
 * and purges stored PDF binaries past the configured retention window.
 */
@Component
@ConditionalOnProperty(name = "app.pdf.recovery-enabled", havingValue = "true", matchIfMissing = true)
public class PdfJobRecoveryScheduler {

    private static final Logger log = LoggerFactory.getLogger(PdfJobRecoveryScheduler.class);
    private static final int BATCH_SIZE = 50;

    private final PdfImportJobRepository jobRepository;
    private final PdfStorageService storageService;
    private final AppProperties appProperties;
    private final TransactionTemplate transactionTemplate;

    public PdfJobRecoveryScheduler(
            PdfImportJobRepository jobRepository,
            PdfStorageService storageService,
            AppProperties appProperties,
            PlatformTransactionManager transactionManager
    ) {
        this.jobRepository = jobRepository;
        this.storageService = storageService;
        this.appProperties = appProperties;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void recoverOnStartup() {
        try {
            int recovered = recoverStaleJobs();
            if (recovered > 0) {
                log.info("Recovered {} interrupted PDF import job(s) on startup.", recovered);
            }
        } catch (RuntimeException ex) {
            log.warn("Startup PDF job recovery skipped due to error: {}", ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${app.pdf.recovery-interval-ms:300000}")
    public void scheduledRecovery() {
        try {
            int recovered = recoverStaleJobs();
            if (recovered > 0) {
                log.info("Recovered {} stale PDF import job(s).", recovered);
            }
        } catch (RuntimeException ex) {
            log.warn("Scheduled PDF job recovery failed: {}", ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${app.pdf.cleanup-interval-ms:3600000}")
    public void scheduledRetentionCleanup() {
        try {
            int purged = purgeExpiredFiles();
            if (purged > 0) {
                log.info("Purged {} expired stored PDF file(s) per retention policy.", purged);
            }
        } catch (RuntimeException ex) {
            log.warn("Scheduled PDF retention cleanup failed: {}", ex.getMessage());
        }
    }

    public int recoverStaleJobs() {
        AppProperties.PdfProperties pdf = appProperties.pdf();
        int staleMinutes = pdf != null ? pdf.effectiveStaleRecoveryMinutes() : 10;
        Instant cutoff = Instant.now().minus(staleMinutes, ChronoUnit.MINUTES);

        List<String> staleIds = jobRepository.findStaleActiveJobIds(cutoff, PageRequest.of(0, BATCH_SIZE));
        int count = 0;
        for (String jobId : staleIds) {
            Boolean updated = transactionTemplate.execute(status -> {
                PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
                if (job == null) {
                    return Boolean.FALSE;
                }
                if (!"uploading".equals(job.getStatus()) && !"extracting".equals(job.getStatus())) {
                    return Boolean.FALSE;
                }
                if (job.getLastHeartbeatAt() != null && !job.getLastHeartbeatAt().isBefore(cutoff)) {
                    return Boolean.FALSE;
                }
                job.setStatus("failed");
                job.setErrorMessage("Extraction interrupted (server restart or worker timeout). You can safely retry this job.");
                job.setLastHeartbeatAt(Instant.now());
                jobRepository.save(job);
                return Boolean.TRUE;
            });
            if (Boolean.TRUE.equals(updated)) {
                count++;
            }
        }
        return count;
    }

    public int purgeExpiredFiles() {
        AppProperties.PdfProperties pdf = appProperties.pdf();
        int retentionDays = pdf != null ? pdf.effectiveRetentionDays() : 30;
        Instant cutoff = Instant.now().minus(retentionDays, ChronoUnit.DAYS);

        List<String> expiredIds = jobRepository.findRetentionExpiredJobIds(cutoff, PageRequest.of(0, BATCH_SIZE));
        int count = 0;
        for (String jobId : expiredIds) {
            Boolean purged = transactionTemplate.execute(status -> {
                PdfImportJob job = jobRepository.findByIdForUpdate(jobId).orElse(null);
                if (job == null || job.getFilePurgedAt() != null) {
                    return Boolean.FALSE;
                }
                if (!"completed".equals(job.getStatus())
                        && !"cancelled".equals(job.getStatus())
                        && !"failed".equals(job.getStatus())) {
                    return Boolean.FALSE;
                }
                storageService.deleteIfExists(job.getStorageKey());
                job.setFilePurgedAt(Instant.now());
                jobRepository.save(job);
                return Boolean.TRUE;
            });
            if (Boolean.TRUE.equals(purged)) {
                count++;
            }
        }
        return count;
    }
}
