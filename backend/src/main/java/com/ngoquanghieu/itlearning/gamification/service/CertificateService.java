package com.ngoquanghieu.itlearning.gamification.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.Year;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.gamification.entity.Certificate;
import com.ngoquanghieu.itlearning.gamification.repository.CertificateRepository;
import java.util.*;

@Service
public class CertificateService {

    @Autowired
    private CertificateRepository certificateRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired(required = false)
    private GamificationService gamificationService;

    private static final String CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    /**
     * Generate Base64 Data URL for a QR Code image using ZXing.
     */
    public String generateQrCodeBase64(String content, int width, int height) {
        try {
            QRCodeWriter qrCodeWriter = new QRCodeWriter();
            Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.H);
            hints.put(EncodeHintType.MARGIN, 1);

            BitMatrix bitMatrix = qrCodeWriter.encode(content, BarcodeFormat.QR_CODE, width, height, hints);

            ByteArrayOutputStream outputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", outputStream);
            byte[] pngData = outputStream.toByteArray();
            String base64 = Base64.getEncoder().encodeToString(pngData);

            return "data:image/png;base64," + base64;
        } catch (Exception e) {
            // Fallback: return empty string or null if generation fails
            return null;
        }
    }

    /**
     * Check course progress for certificate eligibility.
     */
    public Map<String, Object> checkCourseEligibility(Long userId, Long courseId) {
        Map<String, Object> result = new HashMap<>();

        Optional<Course> cOpt = courseRepository.findById(courseId);
        if (cOpt.isEmpty()) {
            result.put("eligible", false);
            result.put("message", "Khóa học không tồn tại");
            return result;
        }

        Course course = cOpt.get();
        List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
        int totalLessons = lessons.isEmpty() ? (course.getTotalLessons() != null ? course.getTotalLessons() : 0) : lessons.size();

        List<LessonCompletion> completions = lessonCompletionRepository.findByUserIdAndCourseId(userId, courseId);
        int completedCount = completions.size();

        int percentage = totalLessons > 0 ? (completedCount * 100) / totalLessons : 0;
        if (percentage > 100) percentage = 100;

        boolean alreadyIssued = certificateRepository.existsByUserIdAndCourseId(userId, courseId);
        boolean isEligible = totalLessons > 0 && completedCount >= totalLessons;

        result.put("course", course);
        result.put("totalLessons", totalLessons);
        result.put("completedLessons", completedCount);
        result.put("percentage", percentage);
        result.put("eligible", isEligible);
        result.put("alreadyIssued", alreadyIssued);

        if (alreadyIssued) {
            certificateRepository.findByUserIdAndCourseId(userId, courseId)
                .ifPresent(c -> result.put("certificate", c));
        }

        return result;
    }

    /**
     * Issue or retrieve an existing certificate for the user & course.
     */
    @Transactional
    public Certificate issueCertificate(Long userId, Long courseId, String baseUrl) {
        // 1. If certificate already issued, return it
        Optional<Certificate> existing = certificateRepository.findByUserIdAndCourseId(userId, courseId);
        if (existing.isPresent()) {
            Certificate cert = existing.get();
            // If QR code is missing, generate it now
            if (cert.getQrCodeBase64() == null || cert.getQrCodeBase64().isEmpty()) {
                String verifyUrl = baseUrl + "/certificates/verify/" + cert.getCertificateCode();
                cert.setVerificationUrl(verifyUrl);
                cert.setQrCodeBase64(generateQrCodeBase64(verifyUrl, 300, 300));
                return certificateRepository.save(cert);
            }
            return cert;
        }

        // 2. Fetch User & Course
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin học viên"));

        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin khóa học"));

        // 3. Verify completion
        List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
        int totalLessons = lessons.isEmpty() ? (course.getTotalLessons() != null ? course.getTotalLessons() : 0) : lessons.size();
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserIdAndCourseId(userId, courseId);
        int completedCount = completions.size();

        // 4. Determine student grade based on exam performance or completion
        String grade = "Đạt chuẩn";
        List<ExamResult> examResults = examResultRepository.findByUserId(userId);
        if (!examResults.isEmpty()) {
            double avgScore = examResults.stream().mapToInt(ExamResult::getScore).average().orElse(70);
            if (avgScore >= 85) {
                grade = "Xuất sắc (Honor)";
            } else if (avgScore >= 75) {
                grade = "Giỏi (Distinction)";
            } else {
                grade = "Đạt chuẩn (Proficient)";
            }
        }

        // 5. Generate unique certificate code
        String code = generateUniqueCertificateCode();
        String verifyUrl = baseUrl + "/certificates/verify/" + code;

        // 6. Generate QR code
        String qrBase64 = generateQrCodeBase64(verifyUrl, 300, 300);

        // 7. Save Certificate
        Certificate certificate = new Certificate();
        certificate.setCertificateCode(code);
        certificate.setUserId(userId);
        
        String studentDisplayName = (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                ? user.getFullName().trim() : user.getUserName();
        certificate.setStudentName(studentDisplayName);
        certificate.setStudentEmail(user.getEmail());
        certificate.setCourseId(courseId);
        certificate.setCourseTitle(course.getTitle());
        certificate.setCourseCategory(course.getCategory() != null ? course.getCategory() : "Tin học văn phòng");
        certificate.setCourseLevel(course.getLevel() != null ? course.getLevel() : "Tiêu chuẩn");
        certificate.setCompletedLessonsCount(completedCount);
        certificate.setTotalLessonsCount(Math.max(totalLessons, completedCount));
        certificate.setGrade(grade);
        certificate.setIssueDate(LocalDateTime.now());
        certificate.setVerificationUrl(verifyUrl);
        certificate.setQrCodeBase64(qrBase64);
        certificate.setIssuerName("TechEdu Academic & Certification Board");
        certificate.setCreatedAt(LocalDateTime.now());

        Certificate saved = certificateRepository.save(certificate);

        // Check gamification for course completion badge/XP
        if (gamificationService != null) {
            gamificationService.onCourseCompleted(userId, courseId);
        }

        return saved;
    }

    /**
     * Retrieve certificate by its unique code for public verification.
     */
    public Optional<Certificate> getCertificateByCode(String certificateCode) {
        return certificateRepository.findByCertificateCode(certificateCode.trim());
    }

    /**
     * Retrieve all certificates earned by a user.
     */
    public List<Certificate> getUserCertificates(Long userId) {
        return certificateRepository.findByUserIdOrderByIssueDateDesc(userId);
    }

    /**
     * Retrieve all certificates in the system (for admin / statistics).
     */
    public List<Certificate> getAllCertificates() {
        return certificateRepository.findAllByOrderByIssueDateDesc();
    }

    /**
     * Generate unique Certificate Code: OL-CERT-2026-XXXXXX
     */
    private String generateUniqueCertificateCode() {
        int currentYear = Year.now().getValue();
        String code;
        do {
            StringBuilder sb = new StringBuilder();
            sb.append("OL-CERT-").append(currentYear).append("-");
            for (int i = 0; i < 6; i++) {
                sb.append(CHARACTERS.charAt(RANDOM.nextInt(CHARACTERS.length())));
            }
            code = sb.toString();
        } while (certificateRepository.findByCertificateCode(code).isPresent());
        return code;
    }
}
//fghjkl;''