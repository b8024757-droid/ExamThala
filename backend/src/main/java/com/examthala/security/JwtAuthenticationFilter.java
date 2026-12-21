package com.examthala.security;

import com.examthala.entity.Permission;
import com.examthala.entity.Role;
import com.examthala.entity.User;
import com.examthala.entity.UserRole;
import com.examthala.repository.UserRepository;
import com.examthala.repository.UserRoleRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates incoming Bearer JWT requests, then verifies live DB status,
 * soft-delete flag, and token_version so revocations take effect immediately.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);
    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            UserRoleRepository userRoleRepository
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        String rawToken = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (rawToken.isEmpty() || SecurityContextHolder.getContext().getAuthentication() != null) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            JwtService.ParsedAccessToken parsed = jwtService.parseAndValidate(rawToken);
            authenticateFromDatabase(parsed, request);
        } catch (JwtException | IllegalArgumentException ex) {
            log.debug("Rejected Bearer token on path={}: {}", request.getRequestURI(), ex.getClass().getSimpleName());
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    private void authenticateFromDatabase(JwtService.ParsedAccessToken parsed, HttpServletRequest request) {
        Optional<User> optionalUser = userRepository.findByIdAndDeletedAtIsNull(parsed.userId());
        if (optionalUser.isEmpty()) {
            return;
        }
        User user = optionalUser.get();
        if (!user.isActive() || user.getTokenVersion() != parsed.tokenVersion()) {
            return;
        }

        List<UserRole> userRoles = userRoleRepository.findByUserIdWithRolesAndPermissions(user.getId());
        if (userRoles.isEmpty()) {
            return;
        }

        Set<String> roleCodes = new LinkedHashSet<>();
        Set<String> permissionCodes = new LinkedHashSet<>();
        Role primaryRole = userRoles.getFirst().getRole();

        for (UserRole userRole : userRoles) {
            Role role = userRole.getRole();
            roleCodes.add(role.getCode());
            for (Permission permission : role.getPermissions()) {
                permissionCodes.add(permission.getCode());
            }
        }

        AuthenticatedUser principal = new AuthenticatedUser(
                user.getId(),
                user.getEmail(),
                user.getDisplayName(),
                user.getTokenVersion(),
                primaryRole.getCode(),
                primaryRole.getName(),
                List.copyOf(roleCodes),
                List.copyOf(permissionCodes)
        );

        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}
