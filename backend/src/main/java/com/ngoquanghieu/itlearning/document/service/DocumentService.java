package com.ngoquanghieu.itlearning.document.service;

import com.ngoquanghieu.itlearning.AI.repository.DocumentChunkRepository;
import com.ngoquanghieu.itlearning.AI.service.AsyncAiIndexingService;
import com.ngoquanghieu.itlearning.document.entity.Document;
import com.ngoquanghieu.itlearning.document.entity.DocumentShare;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentShareRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class DocumentService {

    private static final String UPLOAD_DIR = "uploads/documents";

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private DocumentShareRepository documentShareRepository;

    @Autowired(required = false)
    private AsyncAiIndexingService asyncAiIndexingService;

    @Autowired(required = false)
    private DocumentChunkRepository documentChunkRepository;

    /**
     * Upload tài liệu mới. File được lưu vào uploads/documents/{ownerId}/
     */
    @Transactional
    public Document uploadDocument(Long ownerId, String title, String description,
                                    String visibility, MultipartFile file) throws IOException {
        return uploadDocument(ownerId, title, description, visibility, file, null);
    }

    @Transactional
    public Document uploadDocument(Long ownerId, String title, String description,
                                    String visibility, MultipartFile file, Long parentId) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File không được để trống!");
        }

        Path uploadPath = Paths.get(UPLOAD_DIR, String.valueOf(ownerId));
        Files.createDirectories(uploadPath);

        String originalFileName = file.getOriginalFilename();
        String uniqueFileName = UUID.randomUUID().toString() + "_" + 
                (originalFileName != null ? originalFileName : "document");

        Path filePath = uploadPath.resolve(uniqueFileName);
        byte[] fileBytes = file.getBytes();
        Files.write(filePath, fileBytes);

        Document doc = new Document();
        doc.setOwnerId(ownerId);
        doc.setParentId(parentId);
        doc.setTitle(title != null && !title.trim().isEmpty() ? title.trim() : originalFileName);
        doc.setDescription(description != null ? description.trim() : "");
        doc.setFileName(originalFileName != null ? originalFileName : "document");
        doc.setFilePath(filePath.toString());
        doc.setFileSize(file.getSize());
        doc.setFileType(file.getContentType());
        doc.setVisibility(visibility != null && "PUBLIC".equalsIgnoreCase(visibility) ? "PUBLIC" : "PRIVATE");

        Document saved = documentRepository.save(doc);
        if (asyncAiIndexingService != null && originalFileName != null) {
            String lower = originalFileName.toLowerCase();
            if (lower.endsWith(".pdf") || lower.endsWith(".docx") || lower.endsWith(".doc")
                    || lower.endsWith(".txt") || lower.endsWith(".md")) {
                Long savedId = saved.getId();
                String finalFileName = originalFileName;
                runAfterCommit(() -> asyncAiIndexingService.indexDocumentAsync(savedId, fileBytes, finalFileName));
            }
        }
        return saved;
    }

    @Transactional
    public Document createFolder(Long ownerId, String folderName) throws IOException {
        return createFolder(ownerId, folderName, null);
    }

    @Transactional
    public Document createFolder(Long ownerId, String folderName, Long parentId) throws IOException {
        if (folderName == null || folderName.trim().isEmpty()) {
            throw new IllegalArgumentException("Tên thư mục không được để trống!");
        }

        String cleanName = folderName.trim();
        Path folderPath = Paths.get(UPLOAD_DIR, String.valueOf(ownerId), cleanName);
        Files.createDirectories(folderPath);

        Document doc = new Document();
        doc.setOwnerId(ownerId);
        doc.setParentId(parentId);
        doc.setTitle(cleanName);
        doc.setDescription("Thư mục tài liệu");
        doc.setFileName(cleanName);
        doc.setFilePath(folderPath.toString());
        doc.setFileSize(0L);
        doc.setFileType("folder");
        doc.setVisibility("PRIVATE");

        return documentRepository.save(doc);
    }

    @Transactional
    public int uploadMultipleDocuments(Long ownerId, MultipartFile[] files) throws IOException {
        return uploadMultipleDocuments(ownerId, files, null);
    }

    @Transactional
    public int uploadMultipleDocuments(Long ownerId, MultipartFile[] files, Long parentId) throws IOException {
        if (files == null || files.length == 0) return 0;
        int count = 0;
        for (MultipartFile file : files) {
            if (file != null && !file.isEmpty()) {
                String originalFileName = file.getOriginalFilename();
                String title = originalFileName;
                if (originalFileName != null && originalFileName.contains("/")) {
                    title = originalFileName.substring(originalFileName.lastIndexOf("/") + 1);
                }
                uploadDocument(ownerId, title, "", "PRIVATE", file, parentId);
                count++;
            }
        }
        return count;
    }

    /**
     * Di chuyển tài liệu / thư mục vào một thư mục đích (drag & drop)
     */
    @Transactional
    public Document moveDocument(Long docId, Long targetFolderId) {
        Optional<Document> docOpt = documentRepository.findById(docId);
        if (docOpt.isEmpty()) return null;

        Document doc = docOpt.get();
        // Tránh di chuyển thư mục vào chính nó
        if (docId.equals(targetFolderId)) return doc;

        // Trả về root nếu targetFolderId null/0
        if (targetFolderId == null || targetFolderId <= 0) {
            doc.setParentId(null);
        } else {
            Optional<Document> targetOpt = documentRepository.findById(targetFolderId);
            if (targetOpt.isPresent() && "folder".equalsIgnoreCase(targetOpt.get().getFileType())) {
                doc.setParentId(targetFolderId);
            }
        }
        return documentRepository.save(doc);
    }

    /**
     * Kiểm tra người dùng có quyền xem tài liệu không.
     * Quy tắc:
     *   1. Chủ sở hữu → luôn được xem
     *   2. Admin → luôn được xem
     *   3. Tài liệu PUBLIC → ai cũng xem
     *   4. Có record trong document_shares → được xem
     *   5. Còn lại → KHÔNG
     */
    public boolean canUserAccess(Long documentId, Long userId, String userRole) {
        Optional<Document> docOpt = documentRepository.findById(documentId);
        if (docOpt.isEmpty()) return false;

        Document doc = docOpt.get();

        // Chủ sở hữu
        if (doc.getOwnerId().equals(userId)) return true;

        // Admin
        if ("ADMIN".equalsIgnoreCase(userRole)) return true;

        // PUBLIC
        if ("PUBLIC".equalsIgnoreCase(doc.getVisibility())) return true;

        // Được chia sẻ
        Optional<DocumentShare> share = documentShareRepository
                .findByDocumentIdAndSharedWithUserId(documentId, userId);
        return share.isPresent();
    }

    /**
     * Chia sẻ tài liệu cho người dùng cụ thể
     */
    @Transactional
    public DocumentShare shareDocument(Long documentId, Long targetUserId, String permission) {
        // Kiểm tra đã chia sẻ chưa
        Optional<DocumentShare> existing = documentShareRepository
                .findByDocumentIdAndSharedWithUserId(documentId, targetUserId);
        if (existing.isPresent()) {
            // Cập nhật permission
            DocumentShare share = existing.get();
            share.setPermission(permission != null ? permission.toUpperCase() : "VIEW");
            return documentShareRepository.save(share);
        }

        DocumentShare share = new DocumentShare();
        share.setDocumentId(documentId);
        share.setSharedWithUserId(targetUserId);
        share.setPermission(permission != null ? permission.toUpperCase() : "VIEW");
        return documentShareRepository.save(share);
    }

    /**
     * Thu hồi quyền chia sẻ
     */
    @Transactional
    public void revokeShare(Long shareId) {
        documentShareRepository.deleteById(shareId);
    }

    /**
     * Đổi trạng thái PRIVATE ↔ PUBLIC
     */
    @Transactional
    public Document toggleVisibility(Long documentId) {
        Optional<Document> opt = documentRepository.findById(documentId);
        if (opt.isEmpty()) return null;
        Document doc = opt.get();
        doc.setVisibility("PRIVATE".equalsIgnoreCase(doc.getVisibility()) ? "PUBLIC" : "PRIVATE");
        return documentRepository.save(doc);
    }

    /**
     * Xóa tài liệu + file vật lý + tất cả shares
     */
    @Transactional
    public void deleteDocument(Long documentId) {
        Optional<Document> opt = documentRepository.findById(documentId);
        if (opt.isPresent()) {
            Document doc = opt.get();
            // Nếu là thư mục, xóa đệ quy toàn bộ mục con bên trong để tránh file mồ côi
            List<Document> children = documentRepository.findByParentIdOrderByCreatedAtDesc(documentId);
            for (Document child : children) {
                deleteDocument(child.getId());
            }
            // Xóa file vật lý
            if (doc.getFilePath() != null && !doc.getFilePath().isBlank()) {
                try {
                    Path filePath = Paths.get(doc.getFilePath());
                    Files.deleteIfExists(filePath);
                } catch (IOException e) {
                    // Log nhưng không throw — vẫn xóa record DB
                }
            }
            // Xóa shares
            documentShareRepository.deleteByDocumentId(documentId);
            // Xóa RAG chunks trực tiếp trong DB (không phụ thuộc Python RAG đang bật hay tắt)
            if (documentChunkRepository != null) {
                documentChunkRepository.deleteByDocumentId(documentId);
            }
            if (asyncAiIndexingService != null) {
                runAfterCommit(() -> asyncAiIndexingService.deleteDocumentChunksAsync(documentId));
            }
            documentRepository.deleteById(documentId);
        }
    }

    /**
     * Lấy tất cả tài liệu (Admin)
     */
    public List<Document> findAll() {
        return documentRepository.findAllByOrderByCreatedAtDesc();
    }

    /**
     * Lấy tài liệu theo chủ sở hữu
     */
    public List<Document> findByOwner(Long ownerId) {
        return documentRepository.findByOwnerIdOrderByCreatedAtDesc(ownerId);
    }

    /**
     * Tìm tài liệu theo ID
     */
    public Optional<Document> findById(Long id) {
        return documentRepository.findById(id);
    }

    /**
     * Lấy danh sách người được chia sẻ
     */
    public List<DocumentShare> findSharesByDocumentId(Long documentId) {
        return documentShareRepository.findByDocumentId(documentId);
    }

    /**
     * Cập nhật thông tin tài liệu
     */
    @Transactional
    public Document updateDocument(Long documentId, String title, String description, String visibility) {
        Optional<Document> opt = documentRepository.findById(documentId);
        if (opt.isEmpty()) return null;
        Document doc = opt.get();
        if (title != null && !title.trim().isEmpty()) doc.setTitle(title.trim());
        if (description != null) doc.setDescription(description.trim());
        if (visibility != null) doc.setVisibility(visibility.toUpperCase());
        return documentRepository.save(doc);
    }

    /**
     * Format file size cho hiển thị
     */
    public static String formatFileSize(Long bytes) {
        if (bytes == null || bytes <= 0) return "0 B";
        String[] units = {"B", "KB", "MB", "GB"};
        int idx = 0;
        double size = bytes;
        while (size >= 1024 && idx < units.length - 1) {
            size /= 1024;
            idx++;
        }
        return String.format("%.1f %s", size, units[idx]);
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        action.run();
                    } catch (Exception ignored) {
                        // Background indexing should never break the main document operation
                    }
                }
            });
        } else {
            try {
                action.run();
            } catch (Exception ignored) {
                // Background indexing should never break the main document operation
            }
        }
    }
}
