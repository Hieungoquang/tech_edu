package com.ngoquanghieu.itlearning.codingpractice.service;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblemLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTemplate;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTestCase;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTopic;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingLanguageRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTopicRepository;

@Component
@Order(20)
public class CodingPracticeDataSeeder implements CommandLineRunner {

    @Autowired private CodingLanguageRepository languageRepository;
    @Autowired private CodingTopicRepository topicRepository;
    @Autowired private CodingProblemRepository problemRepository;

    @Override
    @Transactional
    public void run(String... args) {
        CodingLanguage python = seedLanguage(
                CodingPracticeConstants.LANG_PYTHON,
                "Python 3",
                "Python 3.8.1 (Judge0)",
                CodingPracticeConstants.JUDGE0_PYTHON3_ID,
                "python",
                ".py",
                "# Viết chương trình Python tại đây\n",
                1
        );
        CodingLanguage java = seedLanguage(
                CodingPracticeConstants.LANG_JAVA,
                "Java",
                "OpenJDK 13.0.1 (Judge0)",
                CodingPracticeConstants.JUDGE0_JAVA_ID,
                "java",
                ".java",
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Viết mã nguồn Java tại đây\n    }\n}\n",
                2
        );

        CodingTopic tBasic = seedTopic("co-ban-nhap-xuat", "Cơ bản & Nhập xuất", "Làm quen biến, kiểu dữ liệu, toán tử và đọc/ghi STDIN/STDOUT.", "fa-terminal", 1);
        CodingTopic tLoop = seedTopic("dieu-kien-vong-lap", "Điều kiện & Vòng lặp", "Rèn luyện tư duy rẽ nhánh if/else và vòng lặp for/while.", "fa-repeat", 2);
        CodingTopic tArray = seedTopic("mang-va-chuoi", "Mảng & Chuỗi", "Thao tác trên mảng, danh sách và xử lý chuỗi ký tự.", "fa-list-ol", 3);
        CodingTopic tFunc = seedTopic("ham-va-de-quy", "Hàm & Đệ quy", "Thiết kế hàm chuẩn Function-based và bài toán đệ quy.", "fa-cubes", 4);
        seedTopic("thuat-toan", "Thuật toán cơ bản", "Tìm kiếm, sắp xếp, hai con trỏ và bảng băm.", "fa-diagram-project", 5);

        if (problemRepository.count() > 0) return;

        // Bài 1: STDIN_STDOUT (Python + Java) - Tổng hai số nguyên
        CodingProblem p1 = new CodingProblem();
        p1.setCode("CP-001");
        p1.setTitle("Tổng hai số nguyên A + B");
        p1.setTopic(tBasic);
        p1.setDifficulty(CodingPracticeConstants.DIFF_EASY);
        p1.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
        p1.setDescription("Cho hai số nguyên `a` và `b` được nhập trên một dòng, cách nhau bởi dấu cách. Hãy tính và in ra tổng `a + b`.");
        p1.setInputFormat("Một dòng duy nhất chứa hai số nguyên `a` và `b`.");
        p1.setOutputFormat("Một số nguyên duy nhất là giá trị `a + b`.");
        p1.setConstraintsText("-10^9 <= a, b <= 10^9");
        p1.setExamplesJson("[{\"input\":\"3 5\",\"output\":\"8\",\"explanation\":\"3 + 5 = 8\"},{\"input\":\"-10 4\",\"output\":\"-6\",\"explanation\":\"-10 + 4 = -6\"}]");
        p1.setHintsJson("[\"Đọc hai số nguyên từ đầu vào chuẩn (STDIN).\",\"Trong Python có thể dùng map(int, input().split()).\",\"Trong Java dùng Scanner với nextLong() để tránh tràn số int.\"]");
        p1.setTimeLimitMs(2000);
        p1.setMemoryLimitKb(262144);
        p1.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
        p1.setReferenceVerified(true);
        p1.setReferenceVerifiedAt(LocalDateTime.now());
        p1.setPublishedAt(LocalDateTime.now());
        p1.setDisplayOrder(1);
        p1.setCreatedBy(1L);
        p1.setCreatedByName("Hệ thống");

        attachLang(p1, python,
                "a, b = map(int, input().split())\n# In ra tổng a + b\n",
                null,
                "a, b = map(int, input().split())\nprint(a + b)\n");
        attachLang(p1, java,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        long a = sc.nextLong();\n        long b = sc.nextLong();\n        // In ra tổng a + b\n    }\n}\n",
                null,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        long a = sc.nextLong();\n        long b = sc.nextLong();\n        System.out.println(a + b);\n    }\n}\n");

        addTest(p1, "Test mẫu 1", "3 5", "8", true, true, "2.00", 1);
        addTest(p1, "Test mẫu 2 (số âm)", "-10 4", "-6", true, true, "2.00", 2);
        addTest(p1, "Test ẩn 1 (số 0)", "0 0", "0", false, true, "2.00", 3);
        addTest(p1, "Test ẩn 2 (số lớn)", "1000000000 1000000000", "2000000000", false, true, "2.00", 4);
        addTest(p1, "Test ẩn 3 (âm lớn)", "-999999999 -1", "-1000000000", false, true, "2.00", 5);
        problemRepository.save(p1);

        // Bài 2: FUNCTION_BASED (Python + Java) - Kiểm tra số nguyên tố
        CodingProblem p2 = new CodingProblem();
        p2.setCode("CP-002");
        p2.setTitle("Kiểm tra số nguyên tố (Function-based)");
        p2.setTopic(tFunc);
        p2.setDifficulty(CodingPracticeConstants.DIFF_EASY);
        p2.setGradingMode(CodingPracticeConstants.MODE_FUNCTION_BASED);
        p2.setDescription("Hoàn thiện hàm `is_prime(n)` (Python) hoặc `isPrime(int n)` (Java) trả về `true`/`True` nếu `n` là số nguyên tố, ngược lại trả về `false`/`False`.");
        p2.setInputFormat("Tham số số nguyên `n`.");
        p2.setOutputFormat("Giá trị boolean (`True`/`False` với Python, `true`/`false` với Java).");
        p2.setConstraintsText("-10^6 <= n <= 10^7");
        p2.setExamplesJson("[{\"input\":\"7\",\"output\":\"true\",\"explanation\":\"7 chỉ chia hết cho 1 và 7\"},{\"input\":\"9\",\"output\":\"false\",\"explanation\":\"9 chia hết cho 3\"}]");
        p2.setHintsJson("[\"Các số nhỏ hơn 2 không phải số nguyên tố.\",\"Chỉ cần duyệt ước từ 2 đến căn bậc hai của n.\"]");
        p2.setTimeLimitMs(2000);
        p2.setMemoryLimitKb(262144);
        p2.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
        p2.setReferenceVerified(true);
        p2.setReferenceVerifiedAt(LocalDateTime.now());
        p2.setPublishedAt(LocalDateTime.now());
        p2.setDisplayOrder(2);
        p2.setCreatedBy(1L);
        p2.setCreatedByName("Hệ thống");

        attachLang(p2, python,
                "def is_prime(n: int) -> bool:\n    # Viết lời giải của bạn tại đây\n    return False\n",
                "{{STUDENT_CODE}}\n\nif __name__ == '__main__':\n    n = int(input().strip())\n    print('true' if is_prime(n) else 'false')\n",
                "def is_prime(n: int) -> bool:\n    if n < 2:\n        return False\n    i = 2\n    while i * i <= n:\n        if n % i == 0:\n            return False\n        i += 1\n    return True\n");
        attachLang(p2, java,
                "class Solution {\n    public static boolean isPrime(int n) {\n        // Viết lời giải của bạn tại đây\n        return false;\n    }\n}\n",
                "import java.util.*;\n\n{{STUDENT_CODE}}\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        System.out.println(Solution.isPrime(n) ? \"true\" : \"false\");\n    }\n}\n",
                "class Solution {\n    public static boolean isPrime(int n) {\n        if (n < 2) return false;\n        for (int i = 2; (long) i * i <= n; i++) {\n            if (n % i == 0) return false;\n        }\n        return true;\n    }\n}\n");

        addTest(p2, "Số nguyên tố nhỏ", "7", "true", true, true, "2.00", 1);
        addTest(p2, "Hợp số", "9", "false", true, true, "2.00", 2);
        addTest(p2, "Biên n = 1", "1", "false", false, true, "2.00", 3);
        addTest(p2, "Số nguyên tố chẵn duy nhất", "2", "true", false, true, "2.00", 4);
        addTest(p2, "Số nguyên tố lớn", "104729", "true", false, true, "2.00", 5);
        problemRepository.save(p2);

        // Bài 3: STDIN_STDOUT (Python + Java) - Đảo ngược chuỗi & đếm nguyên âm
        CodingProblem p3 = new CodingProblem();
        p3.setCode("CP-003");
        p3.setTitle("Tìm phần tử lớn thứ hai trong mảng");
        p3.setTopic(tArray);
        p3.setDifficulty(CodingPracticeConstants.DIFF_MEDIUM);
        p3.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
        p3.setDescription("Cho mảng gồm `n` số nguyên. Hãy tìm giá trị lớn thứ hai (khác giá trị lớn nhất) trong mảng. Nếu không tồn tại (tất cả phần tử bằng nhau), in ra `-1`.");
        p3.setInputFormat("Dòng 1: số nguyên `n` (2 <= n <= 10^5).\nDòng 2: `n` số nguyên cách nhau bởi dấu cách.");
        p3.setOutputFormat("Giá trị lớn thứ hai hoặc `-1`.");
        p3.setConstraintsText("2 <= n <= 100000, -10^9 <= a[i] <= 10^9");
        p3.setExamplesJson("[{\"input\":\"5\\n10 5 20 8 20\",\"output\":\"10\",\"explanation\":\"Lớn nhất là 20, lớn thứ hai là 10\"},{\"input\":\"3\\n7 7 7\",\"output\":\"-1\",\"explanation\":\"Không có giá trị lớn thứ hai phân biệt\"}]");
        p3.setHintsJson("[\"Loại bỏ các phần tử trùng nhau hoặc duy trì đồng thời hai biến max1 và max2 trong một lần duyệt O(n).\",\"Cẩn thận trường hợp mảng chứa số âm.\"]");
        p3.setTimeLimitMs(2000);
        p3.setMemoryLimitKb(262144);
        p3.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
        p3.setReferenceVerified(true);
        p3.setReferenceVerifiedAt(LocalDateTime.now());
        p3.setPublishedAt(LocalDateTime.now());
        p3.setDisplayOrder(3);
        p3.setCreatedBy(1L);
        p3.setCreatedByName("Hệ thống");

        attachLang(p3, python,
                "n = int(input())\narr = list(map(int, input().split()))\n# Viết lời giải tại đây\n",
                null,
                "n = int(input())\narr = sorted(set(map(int, input().split())), reverse=True)\nprint(arr[1] if len(arr) >= 2 else -1)\n");
        attachLang(p3, java,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long[] a = new long[n];\n        for (int i = 0; i < n; i++) a[i] = sc.nextLong();\n        // Viết lời giải tại đây\n    }\n}\n",
                null,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        Long max1 = null, max2 = null;\n        for (int i = 0; i < n; i++) {\n            long x = sc.nextLong();\n            if (max1 == null || x > max1) {\n                if (max1 != null && x != max1) max2 = max1;\n                max1 = x;\n            } else if (x != max1 && (max2 == null || x > max2)) {\n                max2 = x;\n            }\n        }\n        System.out.println(max2 != null ? max2 : -1);\n    }\n}\n");

        addTest(p3, "Mảng có trùng lặp", "5\n10 5 20 8 20", "10", true, true, "2.50", 1);
        addTest(p3, "Tất cả phần tử bằng nhau", "3\n7 7 7", "-1", true, true, "2.50", 2);
        addTest(p3, "Mảng số âm", "4\n-5 -2 -9 -2", "-5", false, true, "2.50", 3);
        addTest(p3, "Mảng 2 phần tử", "2\n100 -100", "-100", false, true, "2.50", 4);
        problemRepository.save(p3);

        // Bài 4: STDIN_STDOUT (Python + Java) - Số Fibonacci thứ N
        CodingProblem p4 = new CodingProblem();
        p4.setCode("CP-004");
        p4.setTitle("Tính số Fibonacci thứ N");
        p4.setTopic(tLoop);
        p4.setDifficulty(CodingPracticeConstants.DIFF_EASY);
        p4.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
        p4.setDescription("Dãy Fibonacci được định nghĩa: `F(0) = 0`, `F(1) = 1`, và `F(n) = F(n-1) + F(n-2)` với mọi `n >= 2`. Cho số nguyên không âm `n`, hãy in ra `F(n)`.");
        p4.setInputFormat("Một số nguyên `n` (0 <= n <= 50).");
        p4.setOutputFormat("Giá trị số Fibonacci `F(n)`.");
        p4.setConstraintsText("0 <= n <= 50 (chú ý dùng kiểu long trong Java)");
        p4.setExamplesJson("[{\"input\":\"6\",\"output\":\"8\",\"explanation\":\"0, 1, 1, 2, 3, 5, 8\"},{\"input\":\"0\",\"output\":\"0\",\"explanation\":\"F(0) = 0\"}]");
        p4.setHintsJson("[\"Không nên dùng đệ quy thuần vì độ phức tạp O(2^n) sẽ bị Time Limit Exceeded với n = 50.\",\"Sử dụng vòng lặp với 2 biến a, b trong O(n).\"]");
        p4.setTimeLimitMs(2000);
        p4.setMemoryLimitKb(262144);
        p4.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
        p4.setReferenceVerified(true);
        p4.setReferenceVerifiedAt(LocalDateTime.now());
        p4.setPublishedAt(LocalDateTime.now());
        p4.setDisplayOrder(4);
        p4.setCreatedBy(1L);
        p4.setCreatedByName("Hệ thống");

        attachLang(p4, python,
                "n = int(input())\n# Tính và in F(n)\n",
                null,
                "n = int(input())\na, b = 0, 1\nfor _ in range(n):\n    a, b = b, a + b\nprint(a)\n");
        attachLang(p4, java,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        // Tính và in F(n)\n    }\n}\n",
                null,
                "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long a = 0, b = 1;\n        for (int i = 0; i < n; i++) {\n            long c = a + b;\n            a = b;\n            b = c;\n        }\n        System.out.println(a);\n    }\n}\n");

        addTest(p4, "n = 6", "6", "8", true, true, "2.50", 1);
        addTest(p4, "n = 0", "0", "0", true, true, "2.50", 2);
        addTest(p4, "n = 1", "1", "1", false, true, "2.50", 3);
        addTest(p4, "n = 50 (kiểm tra hiệu năng)", "50", "12586269025", false, true, "2.50", 4);
        problemRepository.save(p4);
    }

    private CodingLanguage seedLanguage(String code, String name, String version, int judge0Id,
                                        String monaco, String ext, String starter, int order) {
        return languageRepository.findByCodeIgnoreCase(code).orElseGet(() -> {
            CodingLanguage l = new CodingLanguage();
            l.setCode(code);
            l.setName(name);
            l.setVersionLabel(version);
            l.setJudge0LanguageId(judge0Id);
            l.setMonacoLanguage(monaco);
            l.setFileExtension(ext);
            l.setDefaultStarterCode(starter);
            l.setIsActive(true);
            l.setDisplayOrder(order);
            return languageRepository.save(l);
        });
    }

    private CodingTopic seedTopic(String slug, String name, String desc, String icon, int order) {
        return topicRepository.findBySlugIgnoreCase(slug).orElseGet(() -> {
            CodingTopic t = new CodingTopic();
            t.setSlug(slug);
            t.setName(name);
            t.setDescription(desc);
            t.setIcon(icon);
            t.setDisplayOrder(order);
            t.setIsActive(true);
            return topicRepository.save(t);
        });
    }

    private void attachLang(CodingProblem p, CodingLanguage lang, String starter, String harness, String refSol) {
        CodingProblemLanguage pl = new CodingProblemLanguage();
        pl.setProblem(p);
        pl.setLanguage(lang);
        pl.setIsEnabled(true);
        p.getProblemLanguages().add(pl);

        CodingTemplate tpl = new CodingTemplate();
        tpl.setProblem(p);
        tpl.setLanguage(lang);
        tpl.setStarterCode(starter);
        tpl.setTestHarnessCode(harness);
        tpl.setReferenceSolution(refSol);
        p.getTemplates().add(tpl);
    }

    private void addTest(CodingProblem p, String name, String input, String expected,
                         boolean isPublic, boolean isRequired, String weight, int order) {
        CodingTestCase tc = new CodingTestCase();
        tc.setProblem(p);
        tc.setName(name);
        tc.setInputData(input);
        tc.setExpectedOutput(expected);
        tc.setIsPublic(isPublic);
        tc.setIsRequired(isRequired);
        tc.setScoreWeight(new BigDecimal(weight));
        tc.setOrderIndex(order);
        p.getTestCases().add(tc);
    }
}
