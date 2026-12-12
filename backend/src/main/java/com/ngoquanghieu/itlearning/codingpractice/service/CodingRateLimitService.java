package com.ngoquanghieu.itlearning.codingpractice.service;

import org.springframework.stereotype.Service;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Giới hạn tần suất gửi yêu cầu (Rate Limiting) theo từng người dùng
 * cho các thao tác Run, Submit và AI Tutor nhằm chống spam / DoS Judge0.
 */
@Service
public class CodingRateLimitService {

    private static final long WINDOW_MS = 60_000L;
    private static final int MAX_RUN_PER_MIN = 15;
    private static final int MAX_SUBMIT_PER_MIN = 10;
    private static final int MAX_AI_PER_MIN = 20;

    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    public boolean allowRun(Long userId) {
        return allow("RUN:" + userId, MAX_RUN_PER_MIN);
    }

    public boolean allowSubmit(Long userId) {
        return allow("SUBMIT:" + userId, MAX_SUBMIT_PER_MIN);
    }

    public boolean allowAi(Long userId) {
        return allow("AI:" + userId, MAX_AI_PER_MIN);
    }

    public boolean allow(String key, int maxPerMinute) {
        long now = System.currentTimeMillis();
        Deque<Long> q = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) {
                q.pollFirst();
            }
            if (q.size() >= maxPerMinute) {
                return false;
            }
            q.addLast(now);
            return true;
        }
    }

    public void reset() {
        buckets.clear();
    }
}
