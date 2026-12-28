package com.ngoquanghieu.itlearning.codingpractice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Client gọi trực tiếp Judge0 CE (triển khai cô lập qua Docker).
 * Không bao giờ thực thi mã nguồn trực tiếp trên Spring Boot Server.
 */
@Service
public class Judge0ClientService {

    private static final Logger log = LoggerFactory.getLogger(Judge0ClientService.class);

    @Value("${judge0.base-url:http://localhost:2358}")
    private String baseUrl;

    @Value("${judge0.auth-token:itlearning-judge0-secret}")
    private String authToken;

    @Value("${judge0.rapidapi-key:}")
    private String rapidApiKey;

    @Value("${judge0.rapidapi-host:judge0-ce.p.rapidapi.com}")
    private String rapidApiHost;

    @Value("${judge0.connect-timeout-ms:5000}")
    private int connectTimeoutMs;

    @Value("${judge0.read-timeout-ms:20000}")
    private int readTimeoutMs;

    @Value("${judge0.max-output-bytes:65536}")
    private int maxOutputBytes;

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonServiceBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();

    public record ExecutionResult(
            String status,
            String stdout,
            String stderr,
            String compileOutput,
            Integer timeMs,
            Integer memoryKb,
            String message
    ) {}

    public boolean isHealthy() {
        try {
            HttpClient client = HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(Duration.ofMillis(Math.min(connectTimeoutMs, 3000)))
                    .build();
            HttpRequest.Builder req = HttpRequest.newBuilder()
                    .uri(URI.create(cleanBaseUrl() + "/about"))
                    .timeout(Duration.ofSeconds(3))
                    .GET();
            applyAuthHeaders(req);
            HttpResponse<String> resp = client.send(req.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return true;
            }
        } catch (Exception ignored) {
        }
        return isFallbackRunnerHealthy();
    }

    private boolean isFallbackRunnerHealthy() {
        try {
            String pyBase = cleanPythonBaseUrl();
            if (pyBase.isEmpty()) return false;
            HttpClient client = HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(Duration.ofSeconds(3))
                    .build();
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(pyBase + "/health"))
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();
            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return resp.statusCode() >= 200 && resp.statusCode() < 300;
        } catch (Exception e) {
            return false;
        }
    }

    public ExecutionResult execute(int judge0LanguageId, String sourceCode, String stdin,
                                   int timeLimitMs, int memoryLimitKb) {
        try {
            HttpClient client = HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(Duration.ofMillis(connectTimeoutMs))
                    .build();

            double cpuLimitSec = Math.max(0.5, Math.min(10.0, timeLimitMs / 1000.0));
            int effectiveMemLimit = (judge0LanguageId == 62) ? Math.max(memoryLimitKb, 4096000) : memoryLimitKb;
            int memLimit = Math.max(32768, Math.min(4096000, effectiveMemLimit));

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("language_id", judge0LanguageId);
            payload.put("source_code", encodeB64(sourceCode != null ? sourceCode : ""));
            payload.put("stdin", encodeB64(stdin != null ? stdin : ""));
            payload.put("cpu_time_limit", cpuLimitSec);
            payload.put("wall_time_limit", Math.min(15.0, cpuLimitSec + 5.0));
            payload.put("memory_limit", memLimit);
            payload.put("max_file_size", 4096);
            if (judge0LanguageId == CodingPracticeConstants.JUDGE0_JAVA_ID) {
                payload.put("compiler_options", "-J-Xmx256m -J-Xms32m");
                payload.put("max_processes_and_or_threads", 64);
            }
            payload.put("enable_per_process_and_thread_time_limit", true);
            payload.put("enable_per_process_and_thread_memory_limit", true);
            payload.put("enable_network", false);
            payload.put("redirect_stderr_to_stdout", false);

            String json = objectMapper.writeValueAsString(payload);
            String url = cleanBaseUrl() + "/submissions?base64_encoded=true&wait=true";

            HttpRequest.Builder req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofMillis(readTimeoutMs))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
            applyAuthHeaders(req);

            HttpResponse<String> resp = client.send(req.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.warn("[Judge0] HTTP {} khi thực thi code, thử chuyển sang Cloud Runner...", resp.statusCode());
                ExecutionResult fallback = executeViaCloudRunner(judge0LanguageId, sourceCode, stdin, timeLimitMs, memoryLimitKb);
                if (fallback != null) return fallback;
                return new ExecutionResult(
                        CodingPracticeConstants.STATUS_INTERNAL_ERROR,
                        "", "", "", null, null,
                        "Dịch vụ chấm code (Judge0) trả về mã lỗi HTTP " + resp.statusCode()
                );
            }

            JsonNode root = objectMapper.readTree(resp.body());
            int statusId = root.path("status").path("id").asInt(13);
            String statusDesc = root.path("status").path("description").asText("");
            String stdout = truncate(decodeB64(root.path("stdout").asText(null)));
            String stderr = truncate(decodeB64(root.path("stderr").asText(null)));
            String compileOut = truncate(decodeB64(root.path("compile_output").asText(null)));
            String message = truncate(decodeB64(root.path("message").asText(null)));

            Integer timeMs = null;
            if (!root.path("time").isMissingNode() && !root.path("time").isNull()) {
                try {
                    timeMs = (int) Math.round(Double.parseDouble(root.path("time").asText()) * 1000.0);
                } catch (Exception ignored) {}
            }
            Integer memKb = root.path("memory").isNumber() ? root.path("memory").asInt() : null;

            String mappedStatus = mapJudge0Status(statusId, memKb, memLimit, stderr, message);
            return new ExecutionResult(mappedStatus, stdout, stderr, compileOut, timeMs, memKb,
                    message != null && !message.isBlank() ? message : statusDesc);

        } catch (Exception e) {
            log.warn("[Judge0] Không thể kết nối Judge0 ({}), tự động chuyển sang Cloud Runner...", e.getMessage());
            ExecutionResult fallback = executeViaCloudRunner(judge0LanguageId, sourceCode, stdin, timeLimitMs, memoryLimitKb);
            if (fallback != null) return fallback;
            return new ExecutionResult(
                    CodingPracticeConstants.STATUS_INTERNAL_ERROR,
                    "", "", "", null, null,
                    "Không thể kết nối máy chủ chấm code. Vui lòng thử lại sau ít phút."
            );
        }
    }

    private ExecutionResult executeViaCloudRunner(int judge0LanguageId, String sourceCode, String stdin,
                                                  int timeLimitMs, int memoryLimitKb) {
        try {
            String pyBase = cleanPythonBaseUrl();
            if (pyBase.isEmpty()) return null;

            double cpuLimitSec = Math.max(1.0, Math.min(8.0, timeLimitMs / 1000.0));
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("language_id", judge0LanguageId);
            payload.put("source_code", sourceCode != null ? sourceCode : "");
            payload.put("stdin", stdin != null ? stdin : "");
            payload.put("time_limit_sec", cpuLimitSec);
            payload.put("memory_limit_kb", memoryLimitKb);

            HttpClient client = HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(Duration.ofMillis(Math.max(connectTimeoutMs, 5000)))
                    .build();
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(pyBase + "/api/rag/code-exec"))
                    .timeout(Duration.ofMillis(Math.max(readTimeoutMs, 25000)))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload), StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                log.error("[CloudRunner] HTTP {}", resp.statusCode());
                return null;
            }
            JsonNode root = objectMapper.readTree(resp.body());
            String status = root.path("status").asText(CodingPracticeConstants.STATUS_INTERNAL_ERROR);
            String stdout = truncate(root.path("stdout").asText(""));
            String stderr = truncate(root.path("stderr").asText(""));
            String compileOut = truncate(root.path("compile_output").asText(""));
            Integer timeMs = root.path("time_ms").isNumber() ? root.path("time_ms").asInt() : null;
            Integer memKb = root.path("memory_kb").isNumber() ? root.path("memory_kb").asInt() : null;
            String message = root.path("message").asText("");
            return new ExecutionResult(status, stdout, stderr, compileOut, timeMs, memKb, message);
        } catch (Exception ex) {
            log.error("[CloudRunner] Lỗi gọi Cloud Runner: {}", ex.getMessage());
            return null;
        }
    }

    private String cleanPythonBaseUrl() {
        return pythonServiceBaseUrl != null ? pythonServiceBaseUrl.trim().replaceAll("/+$", "") : "";
    }

    public static String mapJudge0Status(int statusId, Integer memKb, int memLimitKb, String stderr, String message) {
        if (statusId == 3) {
            if (memKb != null && memKb > memLimitKb) {
                return CodingPracticeConstants.STATUS_MEMORY_LIMIT_EXCEEDED;
            }
            return CodingPracticeConstants.STATUS_ACCEPTED;
        }
        if (statusId == 4) return CodingPracticeConstants.STATUS_WRONG_ANSWER;
        if (statusId == 5) return CodingPracticeConstants.STATUS_TIME_LIMIT_EXCEEDED;
        if (statusId == 6) return CodingPracticeConstants.STATUS_COMPILATION_ERROR;
        if (statusId >= 7 && statusId <= 12) {
            String errLower = ((stderr != null ? stderr : "") + " " + (message != null ? message : "")).toLowerCase();
            if ((memKb != null && memKb >= memLimitKb)
                    || errLower.contains("outofmemory")
                    || errLower.contains("memoryerror")
                    || statusId == 9) {
                return CodingPracticeConstants.STATUS_MEMORY_LIMIT_EXCEEDED;
            }
            return CodingPracticeConstants.STATUS_RUNTIME_ERROR;
        }
        return CodingPracticeConstants.STATUS_INTERNAL_ERROR;
    }

    private void applyAuthHeaders(HttpRequest.Builder req) {
        if (rapidApiKey != null && !rapidApiKey.isBlank()) {
            req.header("X-RapidAPI-Key", rapidApiKey);
            if (rapidApiHost != null && !rapidApiHost.isBlank()) {
                req.header("X-RapidAPI-Host", rapidApiHost);
            }
        } else if (authToken != null && !authToken.isBlank()) {
            req.header("X-Auth-Token", authToken);
        }
    }

    private String cleanBaseUrl() {
        return baseUrl != null ? baseUrl.replaceAll("/+$", "") : "http://localhost:2358";
    }

    private String encodeB64(String s) {
        return Base64.getEncoder().encodeToString(s.getBytes(StandardCharsets.UTF_8));
    }

    private String decodeB64(String b64) {
        if (b64 == null || b64.isBlank()) return "";
        try {
            String clean = b64.replaceAll("\\s+", "");
            return new String(Base64.getDecoder().decode(clean), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return b64;
        }
    }

    private String truncate(String s) {
        if (s == null) return "";
        if (s.length() <= maxOutputBytes) return s;
        return s.substring(0, maxOutputBytes) + "\n...[Output bị cắt do vượt giới hạn dung lượng]";
    }
}
