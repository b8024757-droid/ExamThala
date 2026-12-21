package com.examthala.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Enables scheduled background tasks (e.g., expired timed CBT attempt auto-submission sweep).
 * Can be disabled in slice tests or isolated deployments via app.cbt.timeout-sweep-enabled=false.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(
        name = "app.cbt.timeout-sweep-enabled",
        havingValue = "true",
        matchIfMissing = true
)
public class SchedulingConfig {
}
