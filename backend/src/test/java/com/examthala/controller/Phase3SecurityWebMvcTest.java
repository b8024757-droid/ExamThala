package com.examthala.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.examthala.config.AppProperties;
import com.examthala.config.CorsConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.DashboardSummaryResponse;
import com.examthala.dto.content.PublicHomepageResponse;
import com.examthala.dto.content.PublicSearchResponse;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.CookieProperties;
import com.examthala.security.JwtAuthenticationFilter;
import com.examthala.security.JwtService;
import com.examthala.security.RefreshCookieService;
import com.examthala.security.SecurityConfig;
import com.examthala.security.SecurityProblemSupport;
import com.examthala.service.ApprovalAndDashboardService;
import com.examthala.service.AuditLogService;
import com.examthala.service.AuthService;
import com.examthala.service.GuidanceAndAffairsService;
import com.examthala.service.NotificationAndLearningService;
import com.examthala.service.PublicContentService;
import com.examthala.service.StudyResourceFileService;
import com.examthala.service.TaxonomyAndExamService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Verifies Phase 3 public vs admin access control, RBAC permissions, and Phase 2 CSRF regression safety.
 */
@WebMvcTest(controllers = {
        AuthController.class,
        PublicContentController.class,
        AdminTaxonomyController.class,
        AdminExamController.class,
        AdminNotificationController.class,
        AdminSyllabusPatternController.class,
        AdminStudyResourceController.class,
        AdminGuidanceController.class,
        AdminCurrentAffairsController.class,
        AdminApprovalController.class,
        AdminDashboardController.class,
        AdminAuditLogController.class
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
        "springdoc.swagger-ui.enabled=false",
        "springdoc.api-docs.enabled=false"
})
class Phase3SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private PublicContentService publicContentService;
    @MockitoBean private TaxonomyAndExamService taxonomyAndExamService;
    @MockitoBean private NotificationAndLearningService notificationAndLearningService;
    @MockitoBean private GuidanceAndAffairsService guidanceAndAffairsService;
    @MockitoBean private ApprovalAndDashboardService approvalAndDashboardService;
    @MockitoBean private AuditLogService auditLogService;
    @MockitoBean private StudyResourceFileService studyResourceFileService;
    @MockitoBean private AuthService authService;
    @MockitoBean private RefreshCookieService refreshCookieService;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private UserRoleRepository userRoleRepository;

    @Test
    void publicContentEndpointsAreAccessibleWithoutAuthentication() throws Exception {
        when(publicContentService.getHomepage()).thenReturn(new PublicHomepageResponse(
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of()
        ));
        when(publicContentService.searchAll("tnpsc", "all", 10)).thenReturn(new PublicSearchResponse(
                "tnpsc", List.of(), List.of(), List.of(), List.of(), List.of()
        ));

        mockMvc.perform(get("/api/v1/public/homepage"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories").isArray());

        mockMvc.perform(get("/api/v1/public/search").param("q", "tnpsc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.query").value("tnpsc"));
    }

    @Test
    void adminContentEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/admin/examinations")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/notifications")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/study-resources")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/current-affairs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/approvals/queue")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/dashboard/summary")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/audit-logs")).andExpect(status().isUnauthorized());
    }

    @Test
    void mockTestReviewerCannotAccessPhase3ContentApprovalsOrAuditLogs() throws Exception {
        AuthenticatedUser reviewer = new AuthenticatedUser(
                "u-rev", "rev@examthala.example", "Reviewer", 0,
                "MOCK_TEST_REVIEWER", "Mock Test Reviewer",
                List.of("MOCK_TEST_REVIEWER"),
                List.of("question_bank:verify", "mock_tests:review", "issue_reports:resolve")
        );

        when(approvalAndDashboardService.getDashboardSummary()).thenReturn(new DashboardSummaryResponse(
                0, 0, 0, 0, 0, 0, 0, 2, 0, 0,
                1, 1, 10, 8, 1, 3, 2, 1,
                0, 0, 0, 0, 0, 5,
                List.of(), List.of(), List.of(), List.of()
        ));

        mockMvc.perform(get("/api/v1/admin/examinations").with(user(reviewer))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/notifications").with(user(reviewer))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/approvals/queue").with(user(reviewer))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/audit-logs").with(user(reviewer))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/dashboard/summary").with(user(reviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.newContactEnquiries").value(0))
                .andExpect(jsonPath("$.approvalHighlights").isEmpty())
                .andExpect(jsonPath("$.recentActivities").isEmpty());
    }

    @Test
    void contentEditorCanReadExaminationsButCannotApproveOrReadAuditLogs() throws Exception {
        AuthenticatedUser editor = new AuthenticatedUser(
                "u-ed", "ed@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("exams:write", "notifications:draft", "study_resources:write", "current_affairs:write")
        );
        when(taxonomyAndExamService.listExaminations(
                any(), any(), any(), any(), any(), any(), any(), anyInt(), anyInt(), any(), any()
        )).thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0));

        mockMvc.perform(get("/api/v1/admin/examinations").with(user(editor)))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/admin/approvals/examination/exam-1")
                        .with(user(editor))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nextStatus\":\"published\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/audit-logs").with(user(editor)))
                .andExpect(status().isForbidden());
    }

    @Test
    void phase2CsrfProtectionRemainsEnforcedOnRefreshAndLogout() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/logout")).andExpect(status().isForbidden());
    }
}
