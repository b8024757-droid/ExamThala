package com.examthala.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

/**
 * Issues and verifies short-lived HS256 JWT access tokens using JJWT 0.13.0.
 * Enforces >= 256-bit signing key, issuer, audience, expiration, and token_version claims.
 */
@Service
public class JwtService {

    private static final int MIN_SECRET_BYTES = 32;
    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_TOKEN_VERSION = "tv";
    private static final String CLAIM_ROLES = "roles";
    private static final String CLAIM_PERMISSIONS = "perms";

    private final JwtProperties jwtProperties;
    private final SecretKey signingKey;
    private final String issuer;
    private final String audience;

    public JwtService(JwtProperties jwtProperties) {
        this.jwtProperties = jwtProperties;
        this.signingKey = deriveSigningKey(jwtProperties.secret());
        this.issuer = requireNonBlank(jwtProperties.issuer(), "app.security.jwt.issuer (JWT_ISSUER)");
        this.audience = requireNonBlank(jwtProperties.audience(), "app.security.jwt.audience (JWT_AUDIENCE)");
        if (jwtProperties.accessTokenExpirationMinutes() <= 0 || jwtProperties.accessTokenExpirationMinutes() > 120) {
            throw new IllegalStateException(
                    "JWT_ACCESS_EXPIRATION_MINUTES must be between 1 and 120 minutes for short-lived access tokens.");
        }
    }

    public IssuedAccessToken issueAccessToken(
            String userId,
            String email,
            int tokenVersion,
            List<String> roleCodes,
            List<String> permissionCodes
    ) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(jwtProperties.accessTokenExpirationMinutes(), ChronoUnit.MINUTES);
        String tokenId = UUID.randomUUID().toString();

        String token = Jwts.builder()
                .id(tokenId)
                .subject(userId)
                .issuer(issuer)
                .audience().add(audience).and()
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .claim(CLAIM_EMAIL, email)
                .claim(CLAIM_TOKEN_VERSION, tokenVersion)
                .claim(CLAIM_ROLES, roleCodes)
                .claim(CLAIM_PERMISSIONS, permissionCodes)
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();

        return new IssuedAccessToken(token, expiresAt, jwtProperties.accessTokenExpirationMinutes() * 60);
    }

    public ParsedAccessToken parseAndValidate(String token) throws JwtException {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(issuer)
                .requireAudience(audience)
                .clockSkewSeconds(30)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String userId = claims.getSubject();
        if (userId == null || userId.isBlank()) {
            throw new JwtException("JWT subject claim is missing.");
        }
        Number tokenVersionNumber = claims.get(CLAIM_TOKEN_VERSION, Number.class);
        if (tokenVersionNumber == null) {
            throw new JwtException("JWT token_version claim is missing.");
        }

        return new ParsedAccessToken(
                userId,
                claims.get(CLAIM_EMAIL, String.class),
                tokenVersionNumber.intValue(),
                readStringList(claims.get(CLAIM_ROLES)),
                readStringList(claims.get(CLAIM_PERMISSIONS)),
                claims.getId(),
                claims.getExpiration() != null ? claims.getExpiration().toInstant() : null
        );
    }

    private SecretKey deriveSigningKey(String configuredSecret) {
        if (configuredSecret == null || configuredSecret.isBlank()) {
            throw new IllegalStateException(
                    "JWT_SECRET is required and must be at least 32 bytes (256 bits).");
        }
        byte[] keyBytes = decodeSecretBytes(configuredSecret.trim());
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT_SECRET is too short; supply at least 32 bytes (256 bits) of random entropy.");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    private byte[] decodeSecretBytes(String secret) {
        try {
            byte[] decoded = Base64.getDecoder().decode(secret);
            if (decoded.length >= MIN_SECRET_BYTES) {
                return decoded;
            }
        } catch (IllegalArgumentException ignored) {
            // Fall through to raw UTF-8 bytes when secret is not Base64 encoded.
        }
        return secret.getBytes(StandardCharsets.UTF_8);
    }

    private String requireNonBlank(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(name + " must not be blank.");
        }
        return value.trim();
    }

    private List<String> readStringList(Object raw) {
        if (raw instanceof Collection<?> collection) {
            return collection.stream().map(String::valueOf).toList();
        }
        return List.of();
    }

    public record IssuedAccessToken(String token, Instant expiresAt, long expiresInSeconds) {
    }

    public record ParsedAccessToken(
            String userId,
            String email,
            int tokenVersion,
            List<String> roles,
            List<String> permissions,
            String jti,
            Instant expiresAt
    ) {
    }
}
