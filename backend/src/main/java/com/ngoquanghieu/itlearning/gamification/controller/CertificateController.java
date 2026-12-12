package com.ngoquanghieu.itlearning.gamification.controller;

import com.ngoquanghieu.itlearning.gamification.service.CertificateService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.gamification.entity.Certificate;

import java.util.*;

@Controller
@RequestMapping("/certificates")
public class CertificateController {

    @Autowired
    private CertificateService certificateService;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private UserRepository userRepository;

    /**
     * Helper to compute base URL (e.g. http://localhost:8080)
     */
    private String getBaseUrl(HttpServletRequest request) {
        String baseUrl = ServletUriComponentsBuilder.fromRequestUri(request)
                .replacePath(null)
                .build()
                .toUriString();
        // If baseUrl is empty or null, fallback
        if (baseUrl == null || baseUrl.trim().isEmpty()) {
            return "http://localhost:8080";
        }
        return baseUrl;
    }

    /**
     * GET /certificates - My Certificates page
     */
    @GetMapping
    public String myCertificatesPage(Model model, HttpSession session, HttpServletRequest request) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        List<Certificate> certificates = certificateService.getUserCertificates(userId);

        // Fetch enrolled courses and their progress for claiming
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<Map<String, Object>> courseProgressList = new ArrayList<>();

        Set<Long> certifiedCourseIds = new HashSet<>();
        for (Certificate cert : certificates) {
            certifiedCourseIds.add(cert.getCourseId());
        }

        for (Enrollment enrollment : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(enrollment.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                Map<String, Object> progress = certificateService.checkCourseEligibility(userId, course.getId());
                progress.put("hasCertificate", certifiedCourseIds.contains(course.getId()));
                courseProgressList.add(progress);
            }
        }

        model.addAttribute("certificates", certificates);
        model.addAttribute("courseProgressList", courseProgressList);
        model.addAttribute("totalCertificates", certificates.size());
        model.addAttribute("active", "certificates");

        return "certificates/my-certificates";
    }

    /**
     * GET /certificates/view/{code} - View Full Certificate (for viewing, printing, saving PDF)
     */
    @GetMapping("/view/{code}")
    public String viewCertificate(@PathVariable("code") String code,
                                  Model model,
                                  HttpServletRequest request) {
        Optional<Certificate> certOpt = certificateService.getCertificateByCode(code);
        if (certOpt.isEmpty()) {
            model.addAttribute("errorMessage", "Không tìm thấy chứng chỉ với mã: " + code);
            return "error/404";
        }

        Certificate certificate = certOpt.get();

        // Ensure QR code is present
        if (certificate.getQrCodeBase64() == null || certificate.getQrCodeBase64().isEmpty()) {
            String baseUrl = getBaseUrl(request);
            String verifyUrl = baseUrl + "/certificates/verify/" + certificate.getCertificateCode();
            certificate.setVerificationUrl(verifyUrl);
            certificate.setQrCodeBase64(certificateService.generateQrCodeBase64(verifyUrl, 300, 300));
        }

        model.addAttribute("cert", certificate);
        model.addAttribute("verifyUrl", certificate.getVerificationUrl());
        return "certificates/view";
    }

    /**
     * GET /certificates/verify/{code} - Public verification page (NO LOGIN REQUIRED)
     * Anyone scanning the QR code or visiting this URL can verify authenticity.
     */
    @GetMapping("/verify/{code}")
    public String verifyCertificate(@PathVariable("code") String code,
                                    Model model,
                                    HttpServletRequest request) {
        Optional<Certificate> certOpt = certificateService.getCertificateByCode(code);

        model.addAttribute("searchCode", code);
        if (certOpt.isPresent()) {
            Certificate cert = certOpt.get();
            model.addAttribute("verified", true);
            model.addAttribute("cert", cert);
        } else {
            model.addAttribute("verified", false);
            model.addAttribute("errorMessage", "Chứng chỉ không tồn tại hoặc mã số xác thực không hợp lệ trên hệ thống TechEdu.");
        }

        return "certificates/verify";
    }

    /**
     * POST /certificates/claim/{courseId} - Claim certificate for a completed course
     */
    @PostMapping("/claim/{courseId}")
    public String claimCertificate(@PathVariable("courseId") Long courseId,
                                   HttpSession session,
                                   HttpServletRequest request) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String baseUrl = getBaseUrl(request);

        try {
            Certificate certificate = certificateService.issueCertificate(userId, courseId, baseUrl);
            return "redirect:/certificates/view/" + certificate.getCertificateCode();
        } catch (Exception e) {
            return "redirect:/certificates?error=" + e.getMessage();
        }
    }

    /**
     * Optional: Direct QR Code image endpoint
     */
    @GetMapping("/qr/{code}")
    @ResponseBody
    public ResponseEntity<byte[]> getQrImage(@PathVariable("code") String code, HttpServletRequest request) {
        Optional<Certificate> certOpt = certificateService.getCertificateByCode(code);
        if (certOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Certificate cert = certOpt.get();
        String qrBase64 = cert.getQrCodeBase64();
        if (qrBase64 == null || !qrBase64.startsWith("data:image/png;base64,")) {
            String baseUrl = getBaseUrl(request);
            qrBase64 = certificateService.generateQrCodeBase64(baseUrl + "/certificates/verify/" + cert.getCertificateCode(), 300, 300);
        }

        try {
            String base64Data = qrBase64.replace("data:image/png;base64,", "");
            byte[] imageBytes = Base64.getDecoder().decode(base64Data);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.IMAGE_PNG);
            return new ResponseEntity<>(imageBytes, headers, HttpStatus.OK);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}
