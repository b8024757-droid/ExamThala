package com.examthala.controller;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.examthala.config.AppProperties;
import com.examthala.config.CorsConfig;
import com.examthala.dto.HealthResponse;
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
import com.examthala.service.HealthService;
import com.examthala.service.StaffRbacService;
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
 * Spring Security 7 WebMvc slice tests covering:
 * - Public health endpoint and CSRF bootstrap endpoint
 * - CSRF enforcement on cookie-authenticated /refresh and /logout
 * - 401 on protected endpoints when unauthenticated
 * - 403 when authenticated staff lack required RBAC permission or SUPER_ADMIN role
 * - 200 when caller holds the required permission
 */
@WebMvcTest(controllers = {
        HealthController.class,
        AuthController.class,
        AdminUserController.class,
        AdminRoleController.class,
        SecurityAuditController.class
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
class AuthControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private StaffRbacService staffRbacService;

    @MockitoBean
    private HealthService healthService;

    @MockitoBean
    private RefreshCookieService refreshCookieService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private UserRoleRepository userRoleRepository;

    @Test
    void healthEndpointIsPubliclyAccessible() throws Exception {
        when(healthService.checkHealth()).thenReturn(
                new HealthResponse("UP", "examthala-backend", "0.1.0-SNAPSHOT", "UP", Instant.now()));

        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void csrfEndpointReturnsTokenAndSetsXsrfCookie() throws Exception {
        mockMvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isOk())
                .andExpect(cookie().exists("XSRF-TOKEN"))
                .andExpect(jsonPath("$.headerName").value("X-XSRF-TOKEN"))
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void refreshAndLogoutRejectRequestsWithoutCsrfToken() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/auth/logout"))
                .andExpect(status().isForbidden());
    }

    @Test
    void protectedEndpointsReturn401WhenUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));

        mockMvc.perform(get("/api/v1/admin/users"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/admin/security-events"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void swaggerIsDeniedWhenDisabled() throws Exception {
        mockMvc.perform(get("/swagger-ui.html"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void contentEditorCannotAccessUsersOrAuditLogsOrRolePermissionUpdates() throws Exception {
        AuthenticatedUser editor = new AuthenticatedUser(
                "u-editor", "editor@examthala.example", "Content Editor", 0,
                "CONTENT_EDITOR", "Content Editor",
                List.of("CONTENT_EDITOR"),
                List.of("exams:write", "notifications:draft"));

        mockMvc.perform(get("/api/v1/admin/users").with(user(editor)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        mockMvc.perform(get("/api/v1/admin/security-events").with(user(editor)))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/admin/roles/r-1/permissions")
                        .with(user(editor))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"permissionCodes\":[\"exams:write\"]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void superAdminWithPermissionsCanAccessAdminDirectoryAndRoles() throws Exception {
        AuthenticatedUser superAdmin = new AuthenticatedUser(
                "u-admin", "admin@examthala.example", "Super Admin", 0,
                "SUPER_ADMIN", "Super Administrator",
                List.of("SUPER_ADMIN"),
                List.of("users:manage", "audit_logs:read"));

        when(staffRbacService.listStaff()).thenReturn(List.of());
        when(staffRbacService.listRoles()).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/admin/users").with(user(superAdmin)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/admin/roles").with(user(superAdmin)))
                .andExpect(status().isOk());
    }
}
