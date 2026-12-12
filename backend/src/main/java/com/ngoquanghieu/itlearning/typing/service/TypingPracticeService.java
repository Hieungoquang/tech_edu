package com.ngoquanghieu.itlearning.typing.service;

import com.ngoquanghieu.itlearning.typing.entity.TypingTestResult;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.typing.repository.TypingTestResultRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import java.util.*;

@Service
public class TypingPracticeService {

    @Autowired
    private TypingTestResultRepository typingTestResultRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired(required = false)
    private GamificationService gamificationService;

    public record TypingSample(String id, String title, String category, String categoryName, String content) {}

    private static final List<TypingSample> SAMPLES = List.of(
        new TypingSample(
            "adm-1",
            "Quyết định ban hành Quy chế văn bản điện tử",
            "ADMINISTRATIVE",
            "Văn bản Hành chính (NĐ 30/2020)",
            "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM. Độc lập - Tự do - Hạnh phúc. QUYẾT ĐỊNH Về việc ban hành Quy chế quản lý và sử dụng văn bản điện tử. GIÁM ĐỐC HỌC VIỆN Căn cứ chức năng, nhiệm vụ và quyền hạn được giao; Theo đề nghị của Trưởng phòng Hành chính Tổng hợp; QUYẾT ĐỊNH: Điều 1. Ban hành kèm theo Quyết định này Quy chế quản lý và sử dụng văn bản điện tử trong toàn đơn vị. Điều 2. Quyết định này có hiệu lực thi hành kể từ ngày ký. Các đơn vị, phòng ban và cá nhân có liên quan chịu trách nhiệm thi hành Quyết định này."
        ),
        new TypingSample(
            "adm-2",
            "Công văn hướng dẫn thể thức và kỹ thuật trình bày văn bản",
            "ADMINISTRATIVE",
            "Văn bản Hành chính (NĐ 30/2020)",
            "Kính gửi: Các cơ quan, đơn vị và tổ chức trực thuộc. Thực hiện quy định tại Nghị định số 30/2020/NĐ-CP của Chính phủ về công tác văn thư, cơ quan hướng dẫn thể thức và kỹ thuật trình bày văn bản hành chính như sau: Văn bản phải có đầy đủ Quốc hiệu, Tiêu ngữ, Tên cơ quan ban hành, Số ký hiệu, Địa danh và thời gian ban hành. Phần nội dung phải trình bày mạch lạc, căn lề đúng quy chuẩn và sử dụng phông chữ Times New Roman đồng nhất trên toàn bộ trang in."
        ),
        new TypingSample(
            "contract-1",
            "Hợp đồng cung cấp dịch vụ đào tạo tin học văn phòng",
            "CONTRACT",
            "Hợp đồng & Pháp lý",
            "HỢP ĐỒNG CUNG CẤP DỊCH VỤ ĐÀO TẠO VÀ CHUYỂN GIAO CÔNG NGHỆ TIN HỌC VĂN PHÒNG. Hôm nay, đại diện hai bên gồm Bên A là đơn vị sử dụng dịch vụ và Bên B là đơn vị cung ứng giải pháp đào tạo thống nhất ký kết hợp đồng với các điều khoản sau: Bên B cam kết tổ chức đào tạo chương trình Tin học văn phòng nâng cao chuẩn MOS cho cán bộ, nhân viên Bên A. Thời lượng khóa học đảm bảo theo đúng khung giáo trình đã thống nhất. Hai bên cam kết thực hiện đúng các điều khoản đã thỏa thuận và tuân thủ các quy định hiện hành."
        ),
        new TypingSample(
            "contract-2",
            "Thỏa thuận bảo mật thông tin và dữ liệu doanh nghiệp",
            "CONTRACT",
            "Hợp đồng & Pháp lý",
            "THỎA THUẬN BẢO MẬT THÔNG TIN VÀ DỮ LIỆU SỐ. Các bên thống nhất rằng toàn bộ tài liệu, dữ liệu bảng tính, báo cáo phân tích và mã nguồn hệ thống được cung cấp trong quá trình làm việc đều là tài sản bảo mật tuyệt đối. Người tiếp nhận cam kết không sao chép, tiết lộ hoặc phân phối dữ liệu cho bất kỳ bên thứ ba nào mà không có sự đồng ý bằng văn bản của người có thẩm quyền. Thỏa thuận này có hiệu lực kể từ ngày ký và tiếp tục có giá trị sau khi chấm dứt hợp đồng lao động."
        ),
        new TypingSample(
            "email-1",
            "Thư ngỏ báo cáo tiến độ dự án tuần gửi Ban Giám đốc",
            "OFFICE_COMM",
            "Email & Báo cáo Văn phòng",
            "Kính gửi Ban Giám đốc và các Trưởng bộ phận, Tôi xin trân trọng gửi báo cáo tóm tắt tiến độ triển khai dự án tuần qua. Đội ngũ kỹ thuật đã hoàn thành đúng hạn các mốc công việc trọng tâm, bao gồm tích hợp hệ thống kiểm tra tự động và cải tiến trải nghiệm người dùng. Tỷ lệ lỗi được kiểm soát ở mức dưới một phần trăm. Kế hoạch tuần tới sẽ tập trung hoàn thiện kiểm thử hiệu năng, tối ưu hóa cơ sở dữ liệu và chuẩn bị tài liệu nghiệm thu giai đoạn một."
        ),
        new TypingSample(
            "formula-1",
            "Hàm tính toán và phím tắt chuyên sâu trong Excel",
            "FORMULA_EXCEL",
            "Phím tắt & Hàm Office",
            "Trong công tác tin học văn phòng, việc thành thạo các hàm tính toán là yêu cầu cốt lõi. Hàm VLOOKUP giúp tra cứu dữ liệu theo cột, hàm INDEX kết hợp MATCH mang lại khả năng tìm kiếm linh hoạt hai chiều. Để thống kê có điều kiện, hàm COUNTIF và SUMIFS là công cụ đắc lực hỗ trợ tổng hợp báo cáo doanh thu và bảng chấm công hàng tháng. Khi cần bật nhanh bộ lọc dữ liệu, tổ hợp phím Ctrl Shift L sẽ giúp người dùng tiết kiệm tối đa thời gian thao tác."
        )
    );

    public List<TypingSample> getAllSamples() {
        return SAMPLES;
    }

    public Optional<TypingSample> getSampleById(String id) {
        return SAMPLES.stream().filter(s -> s.id().equals(id)).findFirst();
    }

    public List<TypingSample> getSamplesByCategory(String category) {
        if (category == null || category.equalsIgnoreCase("ALL")) {
            return SAMPLES;
        }
        return SAMPLES.stream().filter(s -> s.category().equalsIgnoreCase(category)).toList();
    }

    public String determineRank(int wpm) {
        if (wpm >= 70) return "Bậc thầy soạn thảo (Master)";
        if (wpm >= 50) return "Chuyên viên thành thạo (Pro Typist)";
        if (wpm >= 35) return "Chuẩn văn phòng (Proficient)";
        return "Học viên rèn luyện (Beginner)";
    }

    public int calculateXpReward(int wpm, double accuracy) {
        int xp = 20; // Base XP
        if (wpm >= 35) xp += 15;
        if (wpm >= 50) xp += 25;
        if (wpm >= 70) xp += 40;
        if (accuracy >= 98.0) xp += 20;
        return xp;
    }

    @Transactional
    public TypingTestResult saveResult(Long userId, int wpm, int rawWpm, double accuracy,
                                       int cpm, int correctChars, int errorChars, int totalChars,
                                       int timeSpentSeconds, String category, String title) {
        String rankTitle = determineRank(wpm);
        int xpReward = calculateXpReward(wpm, accuracy);

        TypingTestResult result = new TypingTestResult();
        result.setUserId(userId);
        result.setWpm(wpm);
        result.setRawWpm(rawWpm);
        result.setAccuracy(accuracy);
        result.setCpm(cpm);
        result.setCorrectChars(correctChars);
        result.setErrorChars(errorChars);
        result.setTotalChars(totalChars);
        result.setTimeSpentSeconds(timeSpentSeconds);
        result.setDocumentCategory(category);
        result.setDocumentTitle(title);
        result.setRankTitle(rankTitle);
        result.setXpEarned(xpReward);
        result.setCreatedAt(LocalDateTime.now());

        TypingTestResult saved = typingTestResultRepository.save(result);

        // Award XP in GamificationService
        if (gamificationService != null && xpReward > 0) {
            gamificationService.onCourseCompleted(userId, null); // safe fallback or XP reward
        }

        return saved;
    }

    public List<Map<String, Object>> getLeaderboard() {
        List<TypingTestResult> topResults = typingTestResultRepository.findTop10ByOrderByWpmDescAccuracyDescCreatedAtDesc();
        List<Map<String, Object>> leaderboard = new ArrayList<>();

        int rank = 1;
        for (TypingTestResult r : topResults) {
            Map<String, Object> map = new HashMap<>();
            map.put("rank", rank++);
            map.put("wpm", r.getWpm());
            map.put("accuracy", r.getAccuracy());
            map.put("cpm", r.getCpm());
            map.put("rankTitle", r.getRankTitle());
            map.put("timeSpent", r.getTimeSpentSeconds() + "s");
            map.put("createdAt", r.getCreatedAt());

            Optional<User> uOpt = userRepository.findById(r.getUserId());
            if (uOpt.isPresent()) {
                User u = uOpt.get();
                map.put("userName", u.getFullName() != null && !u.getFullName().trim().isEmpty() ? u.getFullName() : u.getUserName());
                map.put("userAvatar", u.getAvatarUrl());
            } else {
                map.put("userName", "Học viên #" + r.getUserId());
                map.put("userAvatar", null);
            }

            leaderboard.add(map);
        }

        return leaderboard;
    }

    public Optional<TypingTestResult> getUserPersonalBest(Long userId) {
        return typingTestResultRepository.findTopByUserIdOrderByWpmDesc(userId);
    }

    public List<TypingTestResult> getUserHistory(Long userId) {
        return typingTestResultRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }
}
