package com.ngoquanghieu.itlearning.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Collections;
import java.util.Map;

@Service
@Slf4j
public class LearningPathAiClientService {

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private String endpoint(String path) {
        String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
        return base + path;
    }

    public Map<String, Object> generateLearningPath(Map<String, Object> payload) {
        return postJson("/api/rag/generate-learning-path", payload, 70);
    }

    public Map<String, Object> adaptLearningPath(Map<String, Object> payload) {
        return postJson("/api/rag/adapt-learning-path", payload, 45);
    }

    private Map<String, Object> postJson(String path, Map<String, Object> payload, int timeoutSeconds) {
        try {
            String jsonBody = objectMapper.writeValueAsString(payload);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint(path)))
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                return objectMapper.readValue(resp.body(), new TypeReference<>() {});
            }
            log.warn("Python AI {} returned status {}: {}", path, resp.statusCode(), resp.body());
            return Map.of("success", false, "error", "AI Service HTTP " + resp.statusCode());
        } catch (Exception e) {
            log.warn("Python AI {} call failed: {}", path, e.getMessage());
            return Map.of("success", false, "error", e.getMessage() != null ? e.getMessage() : "AI Service unreachable");
        }
    }
}
