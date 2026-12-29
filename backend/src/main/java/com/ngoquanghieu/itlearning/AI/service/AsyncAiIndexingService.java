package com.ngoquanghieu.itlearning.AI.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class AsyncAiIndexingService {

    private final PythonRagClientService pythonRagClient;

    @Async("aiTaskExecutor")
    public void indexLessonAsync(Long lessonId) {
        if (lessonId == null) return;
        try {
            log.info("[Async-AI] Starting background indexing via Python RAG for lesson id={}", lessonId);
            int count = pythonRagClient.indexLesson(lessonId);
            log.info("[Async-AI] Completed background indexing for lesson id={}, generated {} chunks.", lessonId, count);
        } catch (Exception e) {
            log.error("[Async-AI] Failed background indexing for lesson id={}: {}", lessonId, e.getMessage());
        }
    }

    @Async("aiTaskExecutor")
    public void indexDocumentAsync(Long documentId) {
        indexDocumentAsync(documentId, null, null);
    }

    @Async("aiTaskExecutor")
    public void indexDocumentAsync(Long documentId, byte[] fileBytes, String filename) {
        if (documentId == null) return;
        try {
            log.info("[Async-AI] Starting background indexing via Python RAG for document id={} (bytes={})",
                    documentId, fileBytes != null ? fileBytes.length : 0);
            int count = (fileBytes != null && fileBytes.length > 0)
                    ? pythonRagClient.indexDocumentWithFile(documentId, fileBytes, filename)
                    : pythonRagClient.indexDocument(documentId);
            log.info("[Async-AI] Completed background indexing for document id={}, generated {} chunks.", documentId, count);
        } catch (Exception e) {
            log.error("[Async-AI] Failed background indexing for document id={}: {}", documentId, e.getMessage());
        }
    }

    @Async("aiTaskExecutor")
    public void deleteLessonChunksAsync(Long lessonId) {
        if (lessonId == null) return;
        try {
            pythonRagClient.deleteLessonChunks(lessonId);
            log.info("[Async-AI] Removed chunks for lesson id={}", lessonId);
        } catch (Exception e) {
            log.error("[Async-AI] Failed deleting chunks for lesson id={}: {}", lessonId, e.getMessage());
        }
    }

    @Async("aiTaskExecutor")
    public void deleteDocumentChunksAsync(Long documentId) {
        if (documentId == null) return;
        try {
            pythonRagClient.deleteDocumentChunks(documentId);
            log.info("[Async-AI] Removed chunks for document id={}", documentId);
        } catch (Exception e) {
            log.error("[Async-AI] Failed deleting chunks for document id={}: {}", documentId, e.getMessage());
        }
    }
}
