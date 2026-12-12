package com.ngoquanghieu.itlearning.mistake.service;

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
import java.util.Map;

@Service
@Slf4j
public class MistakeAiClientService {

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public Map<String, Object> explainMistake(Map<String, Object> payload) {
        String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
        try {
            String json = objectMapper.writeValueAsString(payload);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/rag/explain-mistake"))
                    .timeout(Duration.ofSeconds(50))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                return objectMapper.readValue(resp.body(), new TypeReference<>() {});
            }
            return Map.of("success", false, "error", "AI Service HTTP " + resp.statusCode());
        } catch (Exception e) {
            log.warn("Mistake AI explain failed: {}", e.getMessage());
            return Map.of("success", false, "error", e.getMessage() != null ? e.getMessage() : "AI Service unreachable");
        }
    }
}
