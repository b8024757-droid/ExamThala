package com.examthala.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.examthala.config.AppProperties;
import com.examthala.config.CorsConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.platform.ContactEnquirySubmittedResponse;
import com.examthala.dto.platform.PublicAdConfigResponse;
import com.examthala.dto.platform.PublicBootstrapResponse;
import com.examthala.dto.platform.StudyResourceFileResponse;
import com.examthala.dto.platform.WebsiteSettingsResponse;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.CookieProperties;
import com.examthala.security.JwtAuthenticationFilter;
import com.examthala.security.JwtService;
import com.examthala.security.RefreshCookieService;
import com.examthala.security.SecurityConfig;
import com.examthala.security.SecurityProblemSupport;
import com.examthala.service.AuditLogService;
import com.examthala.service.AuthService;
import com.examthala.service.ContactEnquiryService;
import com.examthala.service.NotificationAndLearningService;
import com.examthala.service.PlatformConfigService;
import com.examthala.service.StudyResourceFileService;
import java.time.Instant;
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
 * Verifies Phase 6 public vs admin access control, RBAC permissions, public contact enquiry POST,
 * study resource file authorization, and Phase 2 CSRF regression protection.
 */
@WebMvcTest(controllers = {
        AuthController.class,
        PublicPlatformController.class,
        AdminSeoController.class,
        AdminAdPlacementController.class,
        AdminWebsiteSettingsController.class,
        AdminContactEnquiryController.class,
        AdminAuditLogController.class,
        AdminStudyResourceController.class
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
class Phase6SecurityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private PlatformConfigService platformConfigService;
    @MockitoBean private ContactEnquiryService contactEnquiryService;
    @MockitoBean private StudyResourceFileService studyResourceFileService;
    @MockitoBean private NotificationAndLearningService notificationAndLearningService;
    @MockitoBean private AuditLogService auditLogService;
    @MockitoBean private AuthService authService;
    @MockitoBean private RefreshCookieService refreshCookieService;
    @MockitoBean private JwtService jwtService;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private UserRoleRepository userRoleRepository;

    @Test
    void publicPlatformEndpointsAndContactSubmissionAreAccessibleWithoutAuth() throws Exception {
        WebsiteSettingsResponse settings = new WebsiteSettingsResponse(
                "ExamThala", "Tagline", "குறிக்கோள்",
                "support@examthala.example", "editorial@examthala.example",
                "Chennai", "light", true, true, true, false, "", Instant.now()
        );
        PublicAdConfigResponse adConfig = new PublicAdConfigResponse(
                false, false, null, List.of("/admin/**"), List.of()
        );
        when(platformConfigService.getPublicBootstrap()).thenReturn(
                new PublicBootstrapResponse(settings, adConfig, List.of())
        );
        when(platformConfigService.listSeoMetadata()).thenReturn(List.of());
        when(platformConfigService.getPublicAdConfig()).thenReturn(adConfig);
        when(platformConfigService.getWebsiteSettings()).thenReturn(settings);
        when(contactEnquiryService.submitEnquiry(any(), any())).thenReturn(
                new ContactEnquirySubmittedResponse(
                        "enq-1", "General Enquiry", "new", "not_configured",
                        "Your enquiry has been saved.", Instant.now()
                )
        );

        mockMvc.perform(get("/api/v1/public/bootstrap")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/public/seo")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/public/ad-placements"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.adsenseActive").value(false));
        mockMvc.perform(get("/api/v1/public/settings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.siteName").value("ExamThala"));

        mockMvc.perform(post("/api/v1/public/contact-enquiries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Priya Devi",
                                  "email": "priya@example.com",
                                  "topic": "General Enquiry",
                                  "message": "Requesting clarification on the TNPSC Group 2 exam schedule.",
                                  "website": ""
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.emailDeliveryStatus").value("not_configured"));
    }

    @Test
    void adminPlatformEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/admin/seo")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/ad-placements")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/settings")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/contact-enquiries")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/audit-logs")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/study-resources/res-1/file/metadata")).andExpect(status().isUnauthorized());
    }

    @Test
    void contentEditorCannotAccessPlatformAdminButCanReadResourceFileMetadata() throws Exception {
        AuthenticatedUser editor = new AuthenticatedUser(
                "u-ed", "ed@examthala.example", "Editor", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("study_resources:write")
        );
        when(studyResourceFileService.getAdminFileMetadata("res-1")).thenReturn(
                new StudyResourceFileResponse(
                        "file-1", "res-1", "notes.pdf", "application/pdf",
                        1024L, "a".repeat(64), 2, Instant.now()
                )
        );

        mockMvc.perform(get("/api/v1/admin/seo").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/ad-placements").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/settings").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/contact-enquiries").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/audit-logs").with(user(editor))).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/study-resources/res-1/file/metadata").with(user(editor)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("notes.pdf"));
    }

    @Test
    void superAdminCanAccessAllPlatformAdminModules() throws Exception {
        AuthenticatedUser superAdmin = new AuthenticatedUser(
                "u-admin", "admin@examthala.example", "Super Admin", 0,
                "SUPER_ADMIN", "Super Admin",
                List.of("SUPER_ADMIN"),
                List.of("seo:write", "ads:write", "settings:write", "audit_logs:read", "study_resources:write")
        );
        when(platformConfigService.listSeoMetadata()).thenReturn(List.of());
        when(platformConfigService.listAdminAdPlacements()).thenReturn(List.of());
        when(platformConfigService.getWebsiteSettings()).thenReturn(new WebsiteSettingsResponse(
                "ExamThala", "Tagline", "குறிக்கோள்",
                "support@examthala.example", "editorial@examthala.example",
                "Chennai", "light", true, true, true, false, "", Instant.now()
        ));
        when(contactEnquiryService.listEnquiries(any(), any(), any(), anyInt(), anyInt(), any(), any()))
                .thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0));
        when(auditLogService.listUnifiedAuditLogs(anyString(), any(), any(), any(), any(), any(), any(), anyInt(), anyInt()))
                .thenReturn(new PagedResponse<>(List.of(), 0, 20, 0, 0));

        mockMvc.perform(get("/api/v1/admin/seo").with(user(superAdmin))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/ad-placements").with(user(superAdmin))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/settings").with(user(superAdmin))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/contact-enquiries").with(user(superAdmin))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/admin/audit-logs").with(user(superAdmin))).andExpect(status().isOk());
    }

    @Test
    void phase2CsrfProtectionRemainsEnforcedOnRefreshAndLogout() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/auth/logout")).andExpect(status().isForbidden());
    }
}
