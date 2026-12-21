package com.examthala.dto;

public record CsrfTokenResponse(
        String token,
        String headerName,
        String cookieName
) {
}
