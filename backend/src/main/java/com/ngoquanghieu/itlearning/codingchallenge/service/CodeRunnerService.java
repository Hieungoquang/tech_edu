package com.ngoquanghieu.itlearning.codingchallenge.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;

/**
 * Bộ chạy code (online judge mini) cho bài tập lập trình.
 *
 * <p>Code được ghi vào thư mục tạm, biên dịch (nếu cần) và chạy bằng ProcessBuilder
 * với giới hạn thời gian, giới hạn kích thước output và giới hạn số tiến trình đồng thời.</p>
 *
 * <p><b>CẢNH BÁO BẢO MẬT:</b> chế độ này chạy code trực tiếp trên máy chủ, phù hợp cho môi trường
 * demo / đồ án. Khi triển khai thật nên chạy trong Docker container cô lập (không mạng,
 * giới hạn CPU/RAM) hoặc dùng dịch vụ judge như Judge0.</p>
 */
@Service
public class CodeRunnerService {

    public enum Language {
        PYTHON("Python 3", "main.py"),
        JAVA("Java", "Main.java"),
        JAVASCRIPT("JavaScript (Node.js)", "main.js"),
        CPP("C++", "main.cpp");

        public final String displayName;
        public final String fileName;

        Language(String displayName, String fileName) {
            this.displayName = displayName;
            this.fileName = fileName;
        }

        public static Language from(String value) {
            if (value == null) throw new IllegalArgumentException("Thiếu ngôn ngữ lập trình");
            String v = value.trim().toUpperCase(Locale.ROOT);
            return switch (v) {
                case "PY", "PYTHON", "PYTHON3" -> PYTHON;
                case "JAVA" -> JAVA;
                case "JS", "JAVASCRIPT", "NODE" -> JAVASCRIPT;
                case "C++", "CPP" -> CPP;
                default -> throw new IllegalArgumentException("Ngôn ngữ không được hỗ trợ: " + value);
            };
        }
    }

    public enum ExecStatus { OK, RUNTIME_ERROR, TIME_LIMIT_EXCEEDED, OUTPUT_LIMIT_EXCEEDED, SYSTEM_ERROR }

    public record ExecResult(ExecStatus status, String stdout, String stderr, long timeMs, int exitCode) {}

    /** Kết quả bước chuẩn bị (ghi file + biên dịch). */
    public static class PreparedProgram implements AutoCloseable {
        public final Language language;
        public final Path workDir;
        public final boolean compileOk;
        public final String compileOutput;

        PreparedProgram(Language language, Path workDir, boolean compileOk, String compileOutput) {
            this.language = language;
            this.workDir = workDir;
            this.compileOk = compileOk;
            this.compileOutput = compileOutput;
        }

        @Override
        public void close() {
            deleteRecursively(workDir);
        }
    }

    private static final int MAX_OUTPUT_BYTES = 64 * 1024;
    private static final int MAX_SOURCE_LENGTH = 64 * 1024;
    private static final long COMPILE_TIMEOUT_MS = 20_000;

    @Value("${coderunner.python:python}")
    private String pythonCmd;

    @Value("${coderunner.node:node}")
    private String nodeCmd;

    @Value("${coderunner.java:java}")
    private String javaCmd;

    @Value("${coderunner.javac:javac}")
    private String javacCmd;

    @Value("${coderunner.gpp:g++}")
    private String gppCmd;

    @Value("${coderunner.max-concurrent:4}")
    private int maxConcurrent;

    private volatile Semaphore semaphore;
    private final Map<Language, Boolean> availabilityCache = new ConcurrentHashMap<>();
    private final ExecutorService ioPool = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "code-runner-io");
        t.setDaemon(true);
        return t;
    });

    private Semaphore semaphore() {
        if (semaphore == null) {
            synchronized (this) {
                if (semaphore == null) semaphore = new Semaphore(Math.max(1, maxConcurrent));
            }
        }
        return semaphore;
    }

    // ======================= PUBLIC API =======================

    /** Kiểm tra trình biên dịch/thông dịch có sẵn trên máy chủ hay không (có cache). */
    public boolean isAvailable(Language lang) {
        return availabilityCache.computeIfAbsent(lang, l -> {
            List<String> cmd = switch (l) {
                case PYTHON -> List.of(pythonCmd, "--version");
                case JAVASCRIPT -> List.of(nodeCmd, "--version");
                case JAVA -> List.of(javacCmd, "-version");
                case CPP -> List.of(gppCmd, "--version");
            };
            try {
                Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
                p.getInputStream().transferTo(OutputStream.nullOutputStream());
                boolean done = p.waitFor(10, TimeUnit.SECONDS);
                if (!done) { p.destroyForcibly(); return false; }
                return p.exitValue() == 0;
            } catch (Exception e) {
                return false;
            }
        });
    }

    public Map<String, Object> describeLanguages() {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Language l : Language.values()) {
            out.put(l.name(), Map.of("name", l.displayName, "available", isAvailable(l)));
        }
        return out;
    }

    /** Ghi source code ra file tạm và biên dịch (Java / C++). */
    public PreparedProgram prepare(Language lang, String sourceCode) throws IOException {
        if (sourceCode == null || sourceCode.isBlank()) {
            throw new IllegalArgumentException("Mã nguồn đang trống");
        }
        if (sourceCode.length() > MAX_SOURCE_LENGTH) {
            throw new IllegalArgumentException("Mã nguồn quá dài (tối đa 64KB)");
        }
        if (!isAvailable(lang)) {
            throw new IllegalStateException("Máy chủ chưa cài đặt trình biên dịch cho " + lang.displayName);
        }

        Path dir = Files.createTempDirectory("itl-judge-");
        Files.writeString(dir.resolve(lang.fileName), sourceCode, StandardCharsets.UTF_8);

        List<String> compileCmd = switch (lang) {
            case JAVA -> List.of(javacCmd, "-encoding", "UTF-8", "-d", dir.toString(), dir.resolve("Main.java").toString());
            case CPP -> List.of(gppCmd, "-O2", "-std=c++17", "-o", dir.resolve(exeName("main")).toString(), dir.resolve("main.cpp").toString());
            default -> null;
        };

        if (compileCmd == null) {
            return new PreparedProgram(lang, dir, true, null);
        }

        ExecResult r = runProcess(compileCmd, dir, "", COMPILE_TIMEOUT_MS);
        boolean ok = r.status() == ExecStatus.OK;
        String msg = ok ? null : sanitizePaths((r.stderr() + "\n" + r.stdout()).trim(), dir);
        if (r.status() == ExecStatus.TIME_LIMIT_EXCEEDED) msg = "Biên dịch quá thời gian cho phép.";
        return new PreparedProgram(lang, dir, ok, msg);
    }

    /** Chạy chương trình đã chuẩn bị với input cho trước. */
    public ExecResult execute(PreparedProgram program, String input, long timeLimitMs) {
        List<String> cmd = switch (program.language) {
            case PYTHON -> List.of(pythonCmd, "-X", "utf8", program.workDir.resolve("main.py").toString());
            case JAVASCRIPT -> List.of(nodeCmd, program.workDir.resolve("main.js").toString());
            case JAVA -> List.of(javaCmd, "-Xmx256m", "-Xss64m", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8",
                    "-cp", program.workDir.toString(), "Main");
            case CPP -> List.of(program.workDir.resolve(exeName("main")).toString());
        };
        // JVM khởi động chậm hơn -> nới thời gian cho Java
        long limit = program.language == Language.JAVA ? timeLimitMs + 1000 : timeLimitMs;
        ExecResult r = runProcess(cmd, program.workDir, input == null ? "" : input, limit);
        return new ExecResult(r.status(), r.stdout(), sanitizePaths(r.stderr(), program.workDir), r.timeMs(), r.exitCode());
    }

    /** So sánh output: bỏ qua \r, khoảng trắng cuối dòng và dòng trống ở cuối. */
    public static boolean outputMatches(String actual, String expected) {
        return normalize(actual).equals(normalize(expected));
    }

    public static String normalize(String s) {
        if (s == null) return "";
        String[] lines = s.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
        List<String> out = new ArrayList<>();
        for (String line : lines) out.add(line.stripTrailing());
        while (!out.isEmpty() && out.get(out.size() - 1).isEmpty()) out.remove(out.size() - 1);
        return String.join("\n", out);
    }

    // ======================= INTERNAL =======================

    private ExecResult runProcess(List<String> cmd, Path workDir, String input, long timeLimitMs) {
        boolean acquired = false;
        try {
            acquired = semaphore().tryAcquire(30, TimeUnit.SECONDS);
            if (!acquired) {
                return new ExecResult(ExecStatus.SYSTEM_ERROR, "", "Hệ thống chấm đang quá tải, vui lòng thử lại.", 0, -1);
            }

            ProcessBuilder pb = new ProcessBuilder(cmd).directory(workDir.toFile());
            // Strip inherited host environment variables (API keys, DB passwords, OAuth secrets)
            Map<String, String> env = pb.environment();
            Map<String, String> inherited = new HashMap<>(env);
            env.clear();
            for (String allowedKey : List.of("PATH", "Path", "SystemRoot", "SYSTEMROOT", "WINDIR", "PATHEXT", "COMSPEC", "LANG", "LC_ALL")) {
                if (inherited.containsKey(allowedKey)) {
                    env.put(allowedKey, inherited.get(allowedKey));
                }
            }
            env.put("TEMP", workDir.toString());
            env.put("TMP", workDir.toString());
            env.put("PYTHONIOENCODING", "utf-8");
            env.put("PYTHONDONTWRITEBYTECODE", "1");

            long start = System.nanoTime();
            Process process = pb.start();

            Future<byte[]> stdoutF = ioPool.submit(() -> readLimited(process.getInputStream()));
            Future<byte[]> stderrF = ioPool.submit(() -> readLimited(process.getErrorStream()));

            try (OutputStream stdin = process.getOutputStream()) {
                stdin.write(input.getBytes(StandardCharsets.UTF_8));
                stdin.flush();
            } catch (IOException ignored) {
                // Chương trình có thể không đọc stdin / đã thoát sớm
            }

            boolean finished = process.waitFor(timeLimitMs, TimeUnit.MILLISECONDS);
            long elapsed = (System.nanoTime() - start) / 1_000_000;

            if (!finished) {
                process.descendants().forEach(ProcessHandle::destroyForcibly);
                process.destroyForcibly();
                process.waitFor(2, TimeUnit.SECONDS);
                return new ExecResult(ExecStatus.TIME_LIMIT_EXCEEDED, safeGet(stdoutF), safeGet(stderrF), elapsed, -1);
            }

            byte[] outBytes = getBytes(stdoutF);
            String stdout = new String(outBytes, StandardCharsets.UTF_8);
            String stderr = safeGet(stderrF);
            int exit = process.exitValue();

            if (outBytes.length >= MAX_OUTPUT_BYTES) {
                return new ExecResult(ExecStatus.OUTPUT_LIMIT_EXCEEDED, stdout, stderr, elapsed, exit);
            }
            return new ExecResult(exit == 0 ? ExecStatus.OK : ExecStatus.RUNTIME_ERROR, stdout, stderr, elapsed, exit);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new ExecResult(ExecStatus.SYSTEM_ERROR, "", "Bị gián đoạn", 0, -1);
        } catch (Exception e) {
            return new ExecResult(ExecStatus.SYSTEM_ERROR, "", "Lỗi hệ thống: " + e.getMessage(), 0, -1);
        } finally {
            if (acquired) semaphore().release();
        }
    }

    private static byte[] readLimited(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int n;
        while ((n = in.read(chunk)) != -1) {
            int room = MAX_OUTPUT_BYTES - buf.size();
            if (room > 0) buf.write(chunk, 0, Math.min(n, room));
            // tiếp tục đọc (bỏ phần thừa) để tiến trình không bị treo do đầy pipe
        }
        return buf.toByteArray();
    }

    private static byte[] getBytes(Future<byte[]> f) {
        try {
            return f.get(3, TimeUnit.SECONDS);
        } catch (Exception e) {
            return new byte[0];
        }
    }

    private static String safeGet(Future<byte[]> f) {
        return new String(getBytes(f), StandardCharsets.UTF_8);
    }

    private static String sanitizePaths(String text, Path dir) {
        if (text == null) return "";
        return text.replace(dir.toString() + File.separator, "").replace(dir.toString(), "");
    }

    private static String exeName(String base) {
        return System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("win") ? base + ".exe" : base;
    }

    private static void deleteRecursively(Path dir) {
        if (dir == null || !Files.exists(dir)) return;
        try (var walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                try { Files.deleteIfExists(p); } catch (IOException ignored) {}
            });
        } catch (IOException ignored) {
        }
    }
}
