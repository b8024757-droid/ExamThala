package com.examthala.config;

import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class CorsConfig {

    private final AppProperties appProperties;

    public CorsConfig(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        AppProperties.CorsProperties cors = appProperties.cors();
        CorsConfiguration configuration = new CorsConfiguration();

        List<String> origins = cors != null ? cors.parsedOrigins() : List.of();
        if (origins.contains("*")) {
            throw new IllegalStateException(
                    "Wildcard '*' CORS origin is prohibited. Configure explicit origins via CORS_ALLOWED_ORIGINS.");
        }

        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(cors != null ? cors.parsedMethods() : List.of("GET", "OPTIONS"));
        configuration.setAllowedHeaders(cors != null ? cors.parsedHeaders() : List.of("Authorization", "Content-Type"));
        configuration.setExposedHeaders(cors != null ? cors.parsedExposedHeaders() : List.of("X-Request-Id"));
        configuration.setAllowCredentials(cors != null && cors.allowCredentials());
        configuration.setMaxAge(cors != null ? cors.maxAgeSeconds() : 3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }
}
