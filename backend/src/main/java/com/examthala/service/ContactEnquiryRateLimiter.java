package com.examthala.service;

import com.examthala.config.AppProperties;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

/**
 * Sliding-window rate limiter for public contact enquiry submissions keyed by IP and email.
 * For multi-node deployments, pair with an API gateway or Redis-backed distributed limiter.
 */
@Component
public class ContactEnquiryRateLimiter {

    private static final Duration WINDOW = Duration.ofMinutes(10);
    private static final int PRUNE_EVERY = 128;

    private final int maxPerIp;
    private final int maxPerEmail;
    private final ConcurrentHashMap<String, Deque<Instant>> buckets = new ConcurrentHashMap<>();
    private final AtomicInteger counter = new AtomicInteger();

    public ContactEnquiryRateLimiter(AppProperties appProperties) {
        AppProperties.ContactProperties contact = appProperties.contact();
        this.maxPerIp = contact != null ? contact.effectiveRateLimitPerIpPer10Min() : 5;
        this.maxPerEmail = contact != null ? contact.effectiveRateLimitPerEmailPer10Min() : 3;
    }

    public boolean allowSubmission(String ipAddress, String email) {
        Instant now = Instant.now();
        if (counter.incrementAndGet() % PRUNE_EVERY == 0) {
            pruneExpired(now);
        }
        String normIp = (ipAddress == null || ipAddress.isBlank()) ? "unknown" : ipAddress.trim();
        String normEmail = (email == null || email.isBlank()) ? "unknown" : email.trim().toLowerCase(Locale.ROOT);

        boolean ipOk = consume("ip:" + normIp, maxPerIp, now);
        boolean emailOk = consume("email:" + normEmail, maxPerEmail, now);
        return ipOk && emailOk;
    }

    private boolean consume(String key, int limit, Instant now) {
        Deque<Instant> deque = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        Instant cutoff = now.minus(WINDOW);
        synchronized (deque) {
            while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
                deque.pollFirst();
            }
            if (deque.size() >= limit) {
                return false;
            }
            deque.addLast(now);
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
