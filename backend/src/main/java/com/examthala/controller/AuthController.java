package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.AuthTokenResponse;
import com.examthala.dto.ChangePasswordRequest;
import com.examthala.dto.CsrfTokenResponse;
import com.examthala.dto.CurrentUserResponse;
import com.examthala.dto.LoginRequest;
import com.examthala.exception.UnauthorizedException;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.RefreshCookieService;
import com.examthala.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Staff authentication, rotating refresh cookies, CSRF bootstrap, and password management.")
public class AuthController {

    private final AuthService authService;
    private final RefreshCookieService refreshCookieService;

    public AuthController(AuthService authService, RefreshCookieService refreshCookieService) {
        this.authService = authService;
        this.refreshCookieService = refreshCookieService;
    }

    @GetMapping("/csrf")
    @Operation(
            summary = "Issue CSRF token",
            description = "Sets the XSRF-TOKEN cookie and returns the token to pass in X-XSRF-TOKEN on cookie-authenticated auth endpoints (/refresh, /logout).")
    public ResponseEntity<CsrfTokenResponse> csrf(CsrfToken csrfToken) {
        // Calling getToken() forces Spring Security's deferred CSRF token generation and sets the cookie.
        String token = csrfToken.getToken();
        return ResponseEntity.ok(new CsrfTokenResponse(
                token,
                csrfToken.getHeaderName(),
                "XSRF-TOKEN"));
    }

    @PostMapping("/login")
    @Operation(
            summary = "Staff login",
            description = "Authenticates active staff using email and password, returning a short-lived JWT access token and setting an HttpOnly refresh cookie.")
    public ResponseEntity<AuthTokenResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        AuthService.AuthSessionResult result = authService.login(request, httpRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, result.refreshCookie().toString())
                .body(result.body());
    }

    @PostMapping("/refresh")
    @Operation(
            summary = "Rotate refresh token and issue new access token",
            description = "Requires valid HttpOnly refresh cookie and matching X-XSRF-TOKEN header/cookie. Detects token reuse and revokes the entire session family.")
    public ResponseEntity<AuthTokenResponse> refresh(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String rawRefreshToken = refreshCookieService.extractRefreshToken(httpRequest);
        try {
            AuthService.AuthSessionResult result = authService.refresh(rawRefreshToken, httpRequest);
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, result.refreshCookie().toString())
                    .body(result.body());
        } catch (UnauthorizedException ex) {
            httpResponse.addHeader(HttpHeaders.SET_COOKIE, refreshCookieService.buildClearCookie().toString());
            throw ex;
        }
    }

    @PostMapping("/logout")
    @Operation(
            summary = "Logout and revoke refresh session",
            description = "Requires matching X-XSRF-TOKEN header/cookie. Revokes the current refresh token family and clears the HttpOnly refresh cookie.")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest) {
        String rawRefreshToken = refreshCookieService.extractRefreshToken(httpRequest);
        ResponseCookie cleared = authService.logout(rawRefreshToken, httpRequest);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cleared.toString())
                .build();
    }

    @GetMapping("/me")
    @Operation(
            summary = "Get current authenticated staff member",
            security = @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME))
    public ResponseEntity<CurrentUserResponse> me(@AuthenticationPrincipal AuthenticatedUser principal) {
        return ResponseEntity.ok(authService.getCurrentUser(principal));
    }

    @PostMapping("/change-password")
    @Operation(
            summary = "Change current staff password",
            description = "Verifies current password, updates BCrypt hash, increments token_version, revokes all refresh tokens, and clears the refresh cookie.",
            security = @SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME))
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        ResponseCookie cleared = authService.changePassword(principal, request, httpRequest);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cleared.toString())
                .build();
    }
}
