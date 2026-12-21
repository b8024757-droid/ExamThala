package com.examthala.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.examthala.config.AppProperties;
import com.examthala.config.CorsConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.pdf.PdfImportJobResponse;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.CookieProperties;
import com.examthala.security.JwtAuthenticationFilter;
import com.examthala.security.JwtService;
import com.examthala.security.RefreshCookieService;
import com.examthala.security.SecurityConfig;
import com.examthala.security.SecurityProblemSupport;
import com.examthala.service.AuthService;
import com.examthala.service.PdfImportJobService;
import com.examthala.service.pdf.OcrProvider;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Verifies Phase 5 RBAC protection on /api/v1/admin/pdf-imports/**, multipart upload authorization,
 * OCR status access, and Phase 2 CSRF regression safety.
 */
@WebMvcTest(controllers = {
        AuthController.class,
        AdminPdfImportController.class
})
@Import({
        SecurityConfig.class,
        SecurityProblemSupport.class,
        JwtAuthenticationFilter.class,
        CorsConfig.class
})
@EnableConfigurationProperties({AppProperties.class, CookieProperties.class})
@TestPropertySource(properties = {
        "app.cors.allowed-origins=http://localhost:3000",
        "app.cors.allow-credentials=true",
        "app.security.cookie.refresh-cookie-name=examthala_rt",
        "app.security.cookie.secure=true",
        "app.security.cookie.same-site=Lax",
        "app.pdf.async-enabled=false",
        "app.pdf.recovery-enabled=false",
        "springdoc.swagger-ui.enabled=false",
        "springdoc.api-docs.enabled=false"
})
class Phase5SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private PdfImportJobService pdfImportJobService;
    @MockitoBean private OcrProvider ocrProvider;
    @MockitoBean private AuthService authService;
    @MockitoBean private RefreshCookieService refreshCookieService;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private UserRoleRepository userRoleRepository;

    private AuthenticatedUser reviewerUser() {
        return new AuthenticatedUser(
                "u-rev", "rev@examthala.example", "Reviewer", 0,
                "MOCK_TEST_REVIEWER", "Mock Test Reviewer",
                List.of("MOCK_TEST_REVIEWER"),
                List.of("question_bank:verify", "mock_tests:review", "issue_reports:resolve")
        );
    }

    private AuthenticatedUser editorUser() {
        return new AuthenticatedUser(
                "u-ed", "ed@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("exams:write", "notifications:draft", "study_resources:write", "current_affairs:write")
        );
    }

    @Test
    void pdfImportEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/admin/pdf-imports")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/pdf-imports/ocr-status")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/pdf-imports/job-1/file")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/admin/pdf-imports/job-1/finalize")).andExpect(status().isUnauthorized());
    }

    @Test
    void contentEditorWithoutVerifyPermissionIsForbidden() throws Exception {
        AuthenticatedUser editor = editorUser();
        mockMvc.perform(get("/api/v1/admin/pdf-imports").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/pdf-imports/ocr-status").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/pdf-imports/job-1/cancel").with(user(editor))).andExpect(status().isForbidden());
    }

    @Test
    void mockTestReviewerCanUploadListAndCheckOcrStatus() throws Exception {
        AuthenticatedUser reviewer = reviewerUser();
        when(ocrProvider.checkAvailability("bilingual"))
                .thenReturn(OcrProvider.OcrAvailability.unavailable("tesseract not installed"));
        when(pdfImportJobService.listJobs(any(), any(), any(), any(), anyInt(), anyInt(), any(), any()))
                .thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0));

        PdfImportJobResponse created = new PdfImportJobResponse(
                "job-101", "paper.pdf", new BigDecimal("0.42"), 440401L, "abc123",
                3, 0, List.of(), List.of(), false, false,
                "exam-1", "Polity", "bilingual", true, "extracting",
                null, 0, true, List.of(), Instant.now(), Instant.now(), null
        );
        when(pdfImportJobService.createImportJob(any(), any(), any(), any(), anyBoolean()))
                .thenReturn(created);

        mockMvc.perform(get("/api/v1/admin/pdf-imports/ocr-status").with(user(reviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));

        mockMvc.perform(get("/api/v1/admin/pdf-imports").with(user(reviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        MockMultipartFile file = new MockMultipartFile("file", "paper.pdf", "application/pdf", "%PDF-1.7".getBytes());
        mockMvc.perform(multipart("/api/v1/admin/pdf-imports")
                        .file(file)
                        .param("examinationId", "exam-1")
                        .param("subject", "Polity")
                        .param("language", "bilingual")
                        .param("copyrightAcknowledged", "true")
                        .with(user(reviewer)))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.id").value("job-101"))
                .andExpect(jsonPath("$.storageKey").doesNotExist());
    }

    @Test
    void phase2CsrfProtectionRemainsEnforcedOnRefreshAndLogout() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/logout")).andExpect(status().isForbidden());
    }
}
