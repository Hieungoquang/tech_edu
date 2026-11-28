package com.ngoquanghieu.itlearning.certbank.service;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Lưu trữ file đề bài, file mẫu và file bài làm của module chứng chỉ.
 * Thư mục data/certbank KHÔNG được public qua /uploads/** — mọi lượt tải đều đi qua controller có kiểm tra quyền.
 */
@Service
public class CertFileStorageService {

    public static final long MAX_FILE_SIZE = 30L * 1024 * 1024; // 30MB

    private final Path root = Paths.get("data", "certbank").toAbsolutePath().normalize();

    public String store(MultipartFile file, String folder, Set<String> allowedExtensions) throws IOException {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("File rỗng.");
        if (file.getSize() > MAX_FILE_SIZE) throw new IllegalArgumentException("File vượt quá dung lượng cho phép (30MB).");
        String original = cleanName(file.getOriginalFilename());
        String ext = extension(original);
        if (allowedExtensions != null && !allowedExtensions.contains(ext)) {
            throw new IllegalArgumentException("Định dạng file '" + ext + "' không được hỗ trợ. Cho phép: " + String.join(", ", allowedExtensions));
        }
        Path dir = root.resolve(folder).normalize();
        if (!dir.startsWith(root)) throw new IllegalArgumentException("Thư mục không hợp lệ.");
        Files.createDirectories(dir);
        String storedName = UUID.randomUUID().toString().substring(0, 8) + "_" + original;
        Path target = dir.resolve(storedName);
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        }
        return root.relativize(target).toString().replace('\\', '/');
    }

    public Path resolve(String storedPath) {
        if (storedPath == null) return null;
        Path p = root.resolve(storedPath).normalize();
        if (!p.startsWith(root)) return null;
        return p;
    }

    public byte[] read(String storedPath) throws IOException {
        Path p = resolve(storedPath);
        if (p == null || !Files.exists(p)) throw new IOException("Không tìm thấy file đã lưu.");
        return Files.readAllBytes(p);
    }

    public void deleteQuietly(String storedPath) {
        try {
            Path p = resolve(storedPath);
            if (p != null) Files.deleteIfExists(p);
        } catch (Exception ignored) {}
    }

    public static String extension(String fileName) {
        if (fileName == null) return "";
        int i = fileName.lastIndexOf('.');
        return i >= 0 ? fileName.substring(i).toLowerCase(Locale.ROOT) : "";
    }

    public static String cleanName(String name) {
        if (name == null || name.isBlank()) return "file";
        String n = Paths.get(name.replace('\\', '/')).getFileName().toString();
        n = n.replaceAll("[\\\\/:*?\"<>|\\s]+", "_");
        return n.length() > 150 ? n.substring(n.length() - 150) : n;
    }
}
