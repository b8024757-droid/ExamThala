package com.examthala.service;

import com.examthala.config.AppProperties;
import com.examthala.dto.HealthResponse;
import java.sql.Connection;
import java.time.Instant;
import javax.sql.DataSource;
import org.springframework.stereotype.Service;

@Service
public class HealthService {

    private final AppProperties appProperties;
    private final DataSource dataSource;

    public HealthService(AppProperties appProperties, DataSource dataSource) {
        this.appProperties = appProperties;
        this.dataSource = dataSource;
    }

    public HealthResponse checkHealth() {
        boolean dbUp = isDatabaseReachable();
        return new HealthResponse(
                dbUp ? "UP" : "DEGRADED",
                appProperties.name() != null ? appProperties.name() : "ExamThala API",
                appProperties.version() != null ? appProperties.version() : "0.1.0-SNAPSHOT",
                dbUp ? "UP" : "DOWN",
                Instant.now());
    }

    private boolean isDatabaseReachable() {
        try (Connection connection = dataSource.getConnection()) {
            return connection.isValid(2);
        } catch (Exception ex) {
            return false;
        }
    }
}
