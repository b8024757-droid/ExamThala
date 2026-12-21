package com.examthala.config;

import java.util.concurrent.Executor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * Configures the bounded async executor used by {@code PdfExtractionWorker}.
 * Can be disabled via {@code app.pdf.async-enabled=false} for deterministic tests.
 */
@Configuration
@EnableAsync
@ConditionalOnProperty(name = "app.pdf.async-enabled", havingValue = "true", matchIfMissing = true)
public class PdfAsyncConfig {

    public static final String PDF_EXTRACTION_EXECUTOR = "pdfExtractionExecutor";

    @Bean(name = PDF_EXTRACTION_EXECUTOR)
    public Executor pdfExtractionExecutor(AppProperties appProperties) {
        AppProperties.PdfProperties pdf = appProperties.pdf();
        int poolSize = pdf != null ? pdf.effectiveWorkerPoolSize() : 2;
        int queueCapacity = pdf != null ? pdf.effectiveWorkerQueueCapacity() : 20;

        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(poolSize);
        executor.setMaxPoolSize(poolSize);
        executor.setQueueCapacity(queueCapacity);
        executor.setThreadNamePrefix("pdf-extract-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(15);
        executor.initialize();
        return executor;
    }
}
