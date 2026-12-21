package com.examthala.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    public static final String BEARER_SCHEME_NAME = "bearerAuth";
    public static final String ATTEMPT_TOKEN_SCHEME_NAME = "attemptToken";

    private final AppProperties appProperties;

    public OpenApiConfig(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Bean
    public OpenAPI examThalaOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title(appProperties.name() != null ? appProperties.name() : "ExamThala API")
                        .version(appProperties.version() != null ? appProperties.version() : "0.1.0-SNAPSHOT")
                        .description("REST API backend for the ExamThala government examination preparation platform. Phase 2: Authentication, User Management, and RBAC. Phase 3: Content Management and Public Portal APIs. Phase 4: Question Bank, Mock Tests, Versioning, Anonymous CBT Attempt Engine, Daily Practice, Issue Reporting, and Analytics. Phase 5: PDF Question Import, Local Tesseract OCR, Manual Verification, and Question Bank Promotion. Phase 6: SEO Management, Advertisement Placements, Website Settings, Unified Audit Logs, Contact Enquiries, Study Resource File Storage, and Complete Dashboard Statistics.")
                        .contact(new Contact().name("ExamThala Engineering")))
                .components(new Components()
                        .addSecuritySchemes(BEARER_SCHEME_NAME,
                                new SecurityScheme()
                                        .name(BEARER_SCHEME_NAME)
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")
                                        .description("Short-lived JWT access token issued by POST /api/v1/auth/login or POST /api/v1/auth/refresh."))
                        .addSecuritySchemes(ATTEMPT_TOKEN_SCHEME_NAME,
                                new SecurityScheme()
                                        .name("X-Attempt-Token")
                                        .type(SecurityScheme.Type.APIKEY)
                                        .in(SecurityScheme.In.HEADER)
                                        .description("Anonymous CSPRNG attempt credential returned once by POST /api/v1/public/mock-tests/{mockTestId}/attempts. Required for resuming, answering, submitting, and viewing results.")));
    }
}
