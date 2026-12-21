package com.examthala.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TokenHashingServiceTest {

    private final TokenHashingService service = new TokenHashingService();

    @Test
    void generatesDistinctHighEntropyTokensAndDeterministicSha256Hex() {
        String tokenA = service.generateOpaqueToken();
        String tokenB = service.generateOpaqueToken();

        assertThat(tokenA).isNotEqualTo(tokenB);
        assertThat(tokenA.length()).isGreaterThanOrEqualTo(40);

        String hashA1 = service.sha256Hex(tokenA);
        String hashA2 = service.sha256Hex(tokenA);
        String hashB = service.sha256Hex(tokenB);

        assertThat(hashA1).hasSize(64).isEqualTo(hashA2).isNotEqualTo(hashB);
        assertThat(service.constantTimeEquals(hashA1, hashA2)).isTrue();
        assertThat(service.constantTimeEquals(hashA1, hashB)).isFalse();
    }
}
