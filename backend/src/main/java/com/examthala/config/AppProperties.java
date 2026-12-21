package com.examthala.config;

import java.util.List;
import java.util.regex.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.ConstructorBinding;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String name,
        String version,
        CorsProperties cors,
        PdfProperties pdf,
        SeoProperties seo,
        AdsProperties ads,
        StudyResourceStorageProperties studyResources,
        ContactProperties contact
) {
    @ConstructorBinding
    public AppProperties {
    }

    public AppProperties(String name, String version, CorsProperties cors, PdfProperties pdf) {
        this(name, version, cors, pdf, null, null, null, null);
    }

    public record CorsProperties(
            String allowedOrigins,
            String allowedMethods,
            String allowedHeaders,
            String exposedHeaders,
            boolean allowCredentials,
            long maxAgeSeconds
    ) {
        public List<String> parsedOrigins() {
            if (allowedOrigins == null || allowedOrigins.isBlank()) {
                return List.of();
            }
            return java.util.Arrays.stream(allowedOrigins.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }

        public List<String> parsedMethods() {
            if (allowedMethods == null || allowedMethods.isBlank()) {
                return List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
            }
            return java.util.Arrays.stream(allowedMethods.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }

        public List<String> parsedHeaders() {
            if (allowedHeaders == null || allowedHeaders.isBlank()) {
                return List.of("Authorization", "Content-Type", "X-Request-Id", "Accept");
            }
            return java.util.Arrays.stream(allowedHeaders.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }

        public List<String> parsedExposedHeaders() {
            if (exposedHeaders == null || exposedHeaders.isBlank()) {
                return List.of("X-Request-Id");
            }
            return java.util.Arrays.stream(exposedHeaders.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
    }

    public record PdfProperties(
            int maxSizeMb,
            String storageBaseDir,
            Integer maxPages,
            Integer retentionDays,
            Integer workerPoolSize,
            Integer workerQueueCapacity,
            Integer jobTimeoutSeconds,
            Boolean ocrEnabled,
            String ocrExecutable,
            Integer ocrDpi,
            Integer ocrPageTimeoutSeconds,
            Integer ocrMaxPages,
            String ocrLanguages,
            Integer ocrMinDigitalTextChars,
            Integer staleRecoveryMinutes
    ) {
        public int effectiveMaxSizeMb() {
            return maxSizeMb > 0 ? maxSizeMb : 25;
        }

        public int effectiveMaxPages() {
            return maxPages != null && maxPages > 0 ? maxPages : 100;
        }

        public int effectiveRetentionDays() {
            return retentionDays != null && retentionDays > 0 ? retentionDays : 30;
        }

        public int effectiveWorkerPoolSize() {
            return workerPoolSize != null && workerPoolSize > 0 ? workerPoolSize : 2;
        }

        public int effectiveWorkerQueueCapacity() {
            return workerQueueCapacity != null && workerQueueCapacity > 0 ? workerQueueCapacity : 20;
        }

        public int effectiveJobTimeoutSeconds() {
            return jobTimeoutSeconds != null && jobTimeoutSeconds > 0 ? jobTimeoutSeconds : 300;
        }

        public boolean effectiveOcrEnabled() {
            return ocrEnabled == null || ocrEnabled;
        }

        public String effectiveOcrExecutable() {
            return ocrExecutable != null && !ocrExecutable.isBlank() ? ocrExecutable.trim() : "tesseract";
        }

        public int effectiveOcrDpi() {
            return ocrDpi != null && ocrDpi >= 100 && ocrDpi <= 400 ? ocrDpi : 200;
        }

        public int effectiveOcrPageTimeoutSeconds() {
            return ocrPageTimeoutSeconds != null && ocrPageTimeoutSeconds > 0 ? ocrPageTimeoutSeconds : 30;
        }

        public int effectiveOcrMaxPages() {
            return ocrMaxPages != null && ocrMaxPages > 0 ? ocrMaxPages : 25;
        }

        public String effectiveOcrLanguages() {
            return ocrLanguages != null && !ocrLanguages.isBlank() ? ocrLanguages.trim() : "eng+tam";
        }

        public int effectiveOcrMinDigitalTextChars() {
            return ocrMinDigitalTextChars != null && ocrMinDigitalTextChars >= 0 ? ocrMinDigitalTextChars : 40;
        }

        public int effectiveStaleRecoveryMinutes() {
            return staleRecoveryMinutes != null && staleRecoveryMinutes > 0 ? staleRecoveryMinutes : 10;
        }
    }

    public record SeoProperties(Boolean productionIndexingEnabled) {
        public boolean effectiveProductionIndexingEnabled() {
            return Boolean.TRUE.equals(productionIndexingEnabled);
        }
    }

    public record AdsProperties(
            Boolean adsenseEnabled,
            String adsensePublisherId,
            Boolean adsenseAutoAdsEnabled
    ) {
        private static final Pattern PUBLISHER_ID_PATTERN = Pattern.compile("^ca-pub-\\d{16}$");

        public boolean hasValidPublisherId() {
            return adsensePublisherId != null
                    && PUBLISHER_ID_PATTERN.matcher(adsensePublisherId.trim()).matches();
        }

        public boolean effectiveAdsenseActive() {
            return Boolean.TRUE.equals(adsenseEnabled) && hasValidPublisherId();
        }

        public boolean effectiveAutoAdsActive() {
            return effectiveAdsenseActive() && Boolean.TRUE.equals(adsenseAutoAdsEnabled);
        }
    }

    public record StudyResourceStorageProperties(
            Integer maxSizeMb,
            String storageBaseDir
    ) {
        public int effectiveMaxSizeMb() {
            return maxSizeMb != null && maxSizeMb > 0 ? maxSizeMb : 25;
        }
    }

    public record ContactProperties(
            Integer rateLimitPerIpPer10Min,
            Integer rateLimitPerEmailPer10Min,
            Boolean emailNotificationsEnabled
    ) {
        public int effectiveRateLimitPerIpPer10Min() {
            return rateLimitPerIpPer10Min != null && rateLimitPerIpPer10Min > 0 ? rateLimitPerIpPer10Min : 5;
        }

        public int effectiveRateLimitPerEmailPer10Min() {
            return rateLimitPerEmailPer10Min != null && rateLimitPerEmailPer10Min > 0 ? rateLimitPerEmailPer10Min : 3;
        }

        public boolean effectiveEmailNotificationsEnabled() {
            return Boolean.TRUE.equals(emailNotificationsEnabled);
        }
    }
}
