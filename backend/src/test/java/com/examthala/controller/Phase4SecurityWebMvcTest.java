package com.examthala.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.examthala.config.AppProperties;
import com.examthala.config.CorsConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.AttemptResponseDto;
import com.examthala.dto.cbt.DailyPracticeCheckResponse;
import com.examthala.dto.cbt.MockTestAnalyticsResponse;
import com.examthala.dto.cbt.StartAttemptResponse;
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
import com.examthala.service.CbtAttemptEngineService;
import com.examthala.service.DailyPracticeAndIssueService;
import com.examthala.service.MockTestAnalyticsService;
import com.examthala.service.MockTestManagementService;
import com.examthala.service.QuestionBankService;
import java.math.BigDecimal;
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
 * Verifies Phase 4 anonymous CBT endpoint access, admin RBAC isolation,
 * layered mock_tests:review vs mock_tests:publish protection, and Phase 2 CSRF regression safety.
 */
@WebMvcTest(controllers = {
        AuthController.class,
        PublicCbtController.class,
        AdminQuestionBankController.class,
        AdminMockTestController.class,
        AdminIssueReportController.class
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
        "app.cbt.timeout-sweep-enabled=false",
        "springdoc.swagger-ui.enabled=false",
        "springdoc.api-docs.enabled=false"
})
class Phase4SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private CbtAttemptEngineService attemptEngineService;
    @MockitoBean private DailyPracticeAndIssueService dailyPracticeAndIssueService;
    @MockitoBean private QuestionBankService questionBankService;
    @MockitoBean private MockTestManagementService mockTestService;
    @MockitoBean private MockTestAnalyticsService analyticsService;
    @MockitoBean private AuthService authService;
    @MockitoBean private RefreshCookieService refreshCookieService;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private UserRoleRepository userRoleRepository;

    @Test
    void anonymousPublicCbtEndpointsAreAccessibleWithoutJwt() throws Exception {
        when(attemptEngineService.listPublicMockTests(
                any(), any(), any(), any(), any(), any(), anyInt(), anyInt(), any(), any()
        )).thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0));

        when(attemptEngineService.startAttempt(any(), any()))
                .thenReturn(new StartAttemptResponse("raw-token", null, null, List.of()));

        when(attemptEngineService.saveResponse(any(), any(), any(), any()))
                .thenReturn(new AttemptResponseDto("q-1", "opt-a", "answered", 10, List.of("opt-a", "opt-b")));

        when(dailyPracticeAndIssueService.getDailyPracticeQuestions(3)).thenReturn(List.of());
        when(dailyPracticeAndIssueService.checkDailyPracticeAnswer(any(), any()))
                .thenReturn(new DailyPracticeCheckResponse("q-1", "opt-a", "opt-a", true, "Exp", null));

        mockMvc.perform(get("/api/v1/public/mock-tests"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());

        mockMvc.perform(post("/api/v1/public/mock-tests/mt-1/attempts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"timed\",\"language\":\"bilingual\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptToken").value("raw-token"));

        mockMvc.perform(put("/api/v1/public/attempts/att-1/responses/q-1")
                        .header("X-Attempt-Token", "raw-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"selectedOptionId\":\"opt-a\",\"status\":\"answered\",\"timeSpentSeconds\":10}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("answered"));

        mockMvc.perform(get("/api/v1/public/daily-practice"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/public/daily-practice/q-1/check")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"selectedOptionId\":\"opt-a\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correct").value(true));
    }

    @Test
    void adminCbtEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/admin/questions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/mock-tests")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/mock-tests/analytics")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/issue-reports")).andExpect(status().isUnauthorized());
    }

    @Test
    void contentEditorCannotAccessQuestionBankMockTestsOrIssueReports() throws Exception {
        AuthenticatedUser editor = new AuthenticatedUser(
                "u-ed", "ed@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("exams:write", "notifications:draft", "study_resources:write", "current_affairs:write")
        );

        mockMvc.perform(get("/api/v1/admin/questions").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/mock-tests").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/issue-reports").with(user(editor))).andExpect(status().isForbidden());
    }

    @Test
    void mockTestReviewerCanReadAnalyticsButCannotPublishOrArchive() throws Exception {
        AuthenticatedUser reviewer = new AuthenticatedUser(
                "u-rev", "rev@examthala.example", "Reviewer", 0,
                "MOCK_TEST_REVIEWER", "Mock Test Reviewer",
                List.of("MOCK_TEST_REVIEWER"),
                List.of("question_bank:verify", "mock_tests:review", "issue_reports:resolve")
        );
        when(analyticsService.getAnalytics(any(), any())).thenReturn(new MockTestAnalyticsResponse(
                0, 0, 0, BigDecimal.ZERO, BigDecimal.ZERO, 0.0, 0,
                List.of(), List.of(), List.of(), List.of(), List.of()
        ));

        mockMvc.perform(get("/api/v1/admin/mock-tests/analytics").with(user(reviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAttempts").value(0));

        mockMvc.perform(post("/api/v1/admin/mock-tests/mt-1/versions/ver-1/publish").with(user(reviewer)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/mock-tests/mt-1/revisions").with(user(reviewer)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/admin/mock-tests/mt-1/archive").with(user(reviewer)))
                .andExpect(status().isForbidden());
    }

    @Test
    void phase2CsrfProtectionRemainsEnforcedOnRefreshAndLogout() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/logout")).andExpect(status().isForbidden());
    }
}
