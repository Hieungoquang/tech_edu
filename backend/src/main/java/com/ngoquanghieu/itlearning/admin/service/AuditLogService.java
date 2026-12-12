package com.ngoquanghieu.itlearning.admin.service;

import com.ngoquanghieu.itlearning.admin.entity.AuditLog;
import com.ngoquanghieu.itlearning.admin.repository.AuditLogRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class AuditLogService {

    @Autowired(required = false)
    private AuditLogRepository auditLogRepository;

    public void log(HttpSession session, String action, String targetType, Long targetId, String details) {
        if (auditLogRepository == null) return;
        try {
            AuditLog entry = new AuditLog();
            if (session != null) {
                Object uid = session.getAttribute("userId");
                if (uid instanceof Long l) entry.setActorId(l);
                Object name = session.getAttribute("userFullName");
                if (name == null) name = session.getAttribute("userName");
                entry.setActorName(name != null ? name.toString() : "System");
                Object role = session.getAttribute("userRole");
                entry.setActorRole(role != null ? role.toString().toUpperCase() : "UNKNOWN");
            }
            entry.setAction(action);
            entry.setTargetType(targetType);
            entry.setTargetId(targetId);
            entry.setDetails(details);
            entry.setCreatedAt(LocalDateTime.now());
            auditLogRepository.save(entry);
        } catch (Exception ignored) {
            // Never fail primary transaction if audit persistence encounters a transient issue
        }
    }

    public void log(Long actorId, String actorName, String actorRole, String action, String targetType, Long targetId, String details) {
        if (auditLogRepository == null) return;
        try {
            AuditLog entry = new AuditLog();
            entry.setActorId(actorId);
            entry.setActorName(actorName != null ? actorName : "System");
            entry.setActorRole(actorRole != null ? actorRole.toUpperCase() : "UNKNOWN");
            entry.setAction(action);
            entry.setTargetType(targetType);
            entry.setTargetId(targetId);
            entry.setDetails(details);
            entry.setCreatedAt(LocalDateTime.now());
            auditLogRepository.save(entry);
        } catch (Exception ignored) {
        }
    }
}
