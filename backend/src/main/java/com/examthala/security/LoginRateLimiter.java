package com.examthala.security;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/**
 * Thread-safe sliding-window login rate limiter keyed by client IP and IP+email.
 * Note: for multi-instance production deployments, complement or back this with
 * an API gateway / distributed Redis rate limiter.
 */
@Component
public class LoginRateLimiter {

    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final int PRUNE_EVERY = 256;

    private final int maxAttemptsPerIpPerMinute;
    private final int maxAttemptsPerAccountPerMinute;
    private final ConcurrentHashMap<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();
    private final AtomicInteger requestCounter = new AtomicInteger();

    public LoginRateLimiter(AuthSecurityProperties authSecurityProperties) {
        int configured = authSecurityProperties.loginRateLimitPerMinute() > 0
                ? authSecurityProperties.loginRateLimitPerMinute()
                : 20;
        this.maxAttemptsPerIpPerMinute = configured;
        this.maxAttemptsPerAccountPerMinute = Math.max(5, configured / 2);
    }

    public boolean allowAttempt(String ipAddress, String email) {
        Instant now = Instant.now();
        if (requestCounter.incrementAndGet() % PRUNE_EVERY == 0) {
            pruneExpired(now);
        }

        String normalizedIp = (ipAddress == null || ipAddress.isBlank()) ? "unknown" : ipAddress.trim();
        String normalizedEmail = (email == null || email.isBlank()) ? "unknown" : email.trim().toLowerCase(Locale.ROOT);

        boolean ipAllowed = consume("ip:" + normalizedIp, maxAttemptsPerIpPerMinute, now);
        boolean accountAllowed = consume("acct:" + normalizedIp + "|" + normalizedEmail, maxAttemptsPerAccountPerMinute, now);
        return ipAllowed && accountAllowed;
    }

    private boolean consume(String key, int limit, Instant now) {
        Deque<Instant> timestamps = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        Instant cutoff = now.minus(WINDOW);
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                return false;
            }
            timestamps.addLast(now);
            return true;
        }
    }

    private void pruneExpired(Instant now) {
        Instant cutoff = now.minus(WINDOW);
        buckets.entrySet().removeIf(entry -> {
            Deque<Instant> deque = entry.getValue();
            synchronized (deque) {
                while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
                    deque.pollFirst();
                }
                return deque.isEmpty();
            }
        });
    }
}
