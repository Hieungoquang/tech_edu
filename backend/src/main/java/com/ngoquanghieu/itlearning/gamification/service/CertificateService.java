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
            return null;
        }
    }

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
                .ifPresent(c -> result.put("certificate", syncLatestNames(c)));
        }

        return result;
    }

    @Transactional
    public Certificate issueCertificate(Long userId, Long courseId, String baseUrl) {
        Optional<Certificate> existing = certificateRepository.findByUserIdAndCourseId(userId, courseId);
        if (existing.isPresent()) {
            Certificate cert = syncLatestNames(existing.get());

            if (cert.getQrCodeBase64() == null || cert.getQrCodeBase64().isEmpty()) {
                String verifyUrl = baseUrl + "/certificates/verify/" + cert.getCertificateCode();
                cert.setVerificationUrl(verifyUrl);
                cert.setQrCodeBase64(generateQrCodeBase64(verifyUrl, 300, 300));
                return certificateRepository.save(cert);
            }
            return cert;
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin học viên"));

        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin khóa học"));

        List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
        int totalLessons = lessons.isEmpty() ? (course.getTotalLessons() != null ? course.getTotalLessons() : 0) : lessons.size();
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserIdAndCourseId(userId, courseId);
        int completedCount = completions.size();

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

        String code = generateUniqueCertificateCode();
        String verifyUrl = baseUrl + "/certificates/verify/" + code;

        String qrBase64 = generateQrCodeBase64(verifyUrl, 300, 300);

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

        if (gamificationService != null) {
            gamificationService.onCourseCompleted(userId, courseId);
        }

        return saved;
    }

    @Transactional
    public Certificate syncLatestNames(Certificate cert) {
        if (cert == null) return null;
        boolean changed = false;
        if (cert.getCourseId() != null) {
            Optional<Course> cOpt = courseRepository.findById(cert.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                if (course.getTitle() != null && !course.getTitle().isBlank()
                        && !course.getTitle().equals(cert.getCourseTitle())) {
                    cert.setCourseTitle(course.getTitle());
                    changed = true;
                }
                if (course.getCategory() != null && !course.getCategory().isBlank()
                        && !course.getCategory().equals(cert.getCourseCategory())) {
                    cert.setCourseCategory(course.getCategory());
                    changed = true;
                }
                if (course.getLevel() != null && !course.getLevel().isBlank()
                        && !course.getLevel().equals(cert.getCourseLevel())) {
                    cert.setCourseLevel(course.getLevel());
                    changed = true;
                }
            }
        }
        if (cert.getUserId() != null) {
            Optional<User> uOpt = userRepository.findById(cert.getUserId());
            if (uOpt.isPresent()) {
                User user = uOpt.get();
                String latestName = (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                        ? user.getFullName().trim() : user.getUserName();
                if (latestName != null && !latestName.isBlank()
                        && !latestName.equals(cert.getStudentName())) {
                    cert.setStudentName(latestName);
                    changed = true;
                }
                if (user.getEmail() != null && !user.getEmail().isBlank()
                        && !user.getEmail().equals(cert.getStudentEmail())) {
                    cert.setStudentEmail(user.getEmail());
                    changed = true;
                }
            }
        }
        return changed ? certificateRepository.save(cert) : cert;
    }

    @Transactional
    public Optional<Certificate> getCertificateByCode(String certificateCode) {
        return certificateRepository.findByCertificateCode(certificateCode.trim())
                .map(this::syncLatestNames);
    }

    @Transactional
    public List<Certificate> getUserCertificates(Long userId) {
        List<Certificate> list = certificateRepository.findByUserIdOrderByIssueDateDesc(userId);
        list.forEach(this::syncLatestNames);
        return list;
    }

    @Transactional
    public List<Certificate> getAllCertificates() {
        List<Certificate> list = certificateRepository.findAllByOrderByIssueDateDesc();
        list.forEach(this::syncLatestNames);
        return list;
    }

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