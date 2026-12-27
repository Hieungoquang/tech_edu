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
        CodingTopic tAlgo = seedTopic("thuat-toan", "Thuật toán cơ bản", "Tìm kiếm, sắp xếp, hai con trỏ và bảng băm.", "fa-diagram-project", 5);

        if (problemRepository.count() == 0) {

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

        // Bài 5: STDIN_STDOUT (Python + Java) - Kiểm tra chuỗi đối xứng (Palindrome)
        if (!problemRepository.existsByCodeIgnoreCase("CP-005")) {
            CodingProblem p5 = new CodingProblem();
            p5.setCode("CP-005");
            p5.setTitle("Kiểm tra chuỗi đối xứng (Palindrome)");
            p5.setTopic(tArray);
            p5.setDifficulty(CodingPracticeConstants.DIFF_EASY);
            p5.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
            p5.setDescription("Cho một chuỗi ký tự `s`. Sau khi loại bỏ toàn bộ khoảng trắng và chuyển về chữ thường, hãy kiểm tra chuỗi có đối xứng (đọc xuôi hay ngược đều giống nhau) hay không. In ra `YES` nếu đối xứng, ngược lại in `NO`.");
            p5.setInputFormat("Một dòng chứa chuỗi ký tự `s` (1 <= độ dài <= 10^5).");
            p5.setOutputFormat("`YES` hoặc `NO`.");
            p5.setConstraintsText("1 <= |s| <= 100000");
            p5.setExamplesJson("[{\"input\":\"Race car\",\"output\":\"YES\",\"explanation\":\"Bỏ khoảng trắng và chuyển thường được 'racecar', là chuỗi đối xứng\"},{\"input\":\"TechEdu\",\"output\":\"NO\",\"explanation\":\"'techedu' không đối xứng\"}]");
            p5.setHintsJson("[\"Chuẩn hóa chuỗi bằng cách xóa khoảng trắng và chuyển về chữ thường.\",\"So sánh chuỗi với bản đảo ngược hoặc dùng kỹ thuật hai con trỏ.\"]");
            p5.setTimeLimitMs(2000);
            p5.setMemoryLimitKb(262144);
            p5.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p5.setReferenceVerified(true);
            p5.setReferenceVerifiedAt(LocalDateTime.now());
            p5.setPublishedAt(LocalDateTime.now());
            p5.setDisplayOrder(5);
            p5.setCreatedBy(1L);
            p5.setCreatedByName("Hệ thống");

            attachLang(p5, python,
                    "s = input()\n# Kiểm tra chuỗi đối xứng và in YES hoặc NO\n",
                    null,
                    "s = ''.join(input().split()).lower()\nprint('YES' if s == s[::-1] else 'NO')\n");
            attachLang(p5, java,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine();\n        // Kiểm tra chuỗi đối xứng và in YES hoặc NO\n    }\n}\n",
                    null,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine().replaceAll(\"\\\\s+\", \"\").toLowerCase();\n        String rev = new StringBuilder(s).reverse().toString();\n        System.out.println(s.equals(rev) ? \"YES\" : \"NO\");\n    }\n}\n");

            addTest(p5, "Chuỗi có khoảng trắng", "Race car", "YES", true, true, "2.50", 1);
            addTest(p5, "Chuỗi không đối xứng", "TechEdu", "NO", true, true, "2.50", 2);
            addTest(p5, "1 ký tự", "A", "YES", false, true, "2.50", 3);
            addTest(p5, "Câu đối xứng nhiều từ", "Never odd or even", "YES", false, true, "2.50", 4);
            problemRepository.save(p5);
        }

        // Bài 6: STDIN_STDOUT (Python + Java) - Đếm số chẵn và tổng số lẻ
        if (!problemRepository.existsByCodeIgnoreCase("CP-006")) {
            CodingProblem p6 = new CodingProblem();
            p6.setCode("CP-006");
            p6.setTitle("Đếm số chẵn và tính tổng số lẻ");
            p6.setTopic(tLoop);
            p6.setDifficulty(CodingPracticeConstants.DIFF_EASY);
            p6.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
            p6.setDescription("Cho một dãy gồm `n` số nguyên. Hãy đếm xem có bao nhiêu số chẵn và tính tổng các số lẻ trong dãy.");
            p6.setInputFormat("Dòng 1: số nguyên dương `n`.\nDòng 2: `n` số nguyên cách nhau bởi dấu cách.");
            p6.setOutputFormat("Hai số nguyên cách nhau bởi dấu cách: `<số_lượng_số_chẵn> <tổng_các_số_lẻ>`.");
            p6.setConstraintsText("1 <= n <= 10^5, -10^9 <= a[i] <= 10^9");
            p6.setExamplesJson("[{\"input\":\"5\\n1 2 3 4 5\",\"output\":\"2 9\",\"explanation\":\"Có 2 số chẵn (2, 4); tổng số lẻ = 1 + 3 + 5 = 9\"},{\"input\":\"3\\n2 4 6\",\"output\":\"3 0\",\"explanation\":\"Cả 3 số đều chẵn, không có số lẻ\"}]");
            p6.setHintsJson("[\"Duyệt qua từng phần tử x trong mảng: nếu x % 2 == 0 thì tăng biến đếm chẵn, ngược lại cộng vào tổng lẻ.\",\"Dùng kiểu long trong Java để tránh tràn tổng.\"]");
            p6.setTimeLimitMs(2000);
            p6.setMemoryLimitKb(262144);
            p6.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p6.setReferenceVerified(true);
            p6.setReferenceVerifiedAt(LocalDateTime.now());
            p6.setPublishedAt(LocalDateTime.now());
            p6.setDisplayOrder(6);
            p6.setCreatedBy(1L);
            p6.setCreatedByName("Hệ thống");

            attachLang(p6, python,
                    "n = int(input())\narr = list(map(int, input().split()))\n# In ra: so_luong_chan tong_le\n",
                    null,
                    "n = int(input())\narr = list(map(int, input().split()))\neven_cnt = sum(1 for x in arr if x % 2 == 0)\nodd_sum = sum(x for x in arr if x % 2 != 0)\nprint(even_cnt, odd_sum)\n");
            attachLang(p6, java,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        // Đọc n số và in ra: so_luong_chan tong_le\n    }\n}\n",
                    null,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        int evenCnt = 0;\n        long oddSum = 0;\n        for (int i = 0; i < n; i++) {\n            long x = sc.nextLong();\n            if (x % 2 == 0) evenCnt++;\n            else oddSum += x;\n        }\n        System.out.println(evenCnt + \" \" + oddSum);\n    }\n}\n");

            addTest(p6, "Dãy hỗn hợp", "5\n1 2 3 4 5", "2 9", true, true, "2.50", 1);
            addTest(p6, "Toàn số chẵn", "3\n2 4 6", "3 0", true, true, "2.50", 2);
            addTest(p6, "Có số âm và số 0", "4\n-3 0 -5 8", "2 -8", false, true, "2.50", 3);
            addTest(p6, "Toàn số lẻ lớn", "2\n1000000001 1000000003", "0 2000000004", false, true, "2.50", 4);
            problemRepository.save(p6);
        }

        // Bài 7: STDIN_STDOUT (Python + Java) - Two Sum (Bảng băm)
        if (!problemRepository.existsByCodeIgnoreCase("CP-007")) {
            CodingProblem p7 = new CodingProblem();
            p7.setCode("CP-007");
            p7.setTitle("Tìm cặp chỉ số có tổng bằng Target (Two Sum)");
            p7.setTopic(tAlgo);
            p7.setDifficulty(CodingPracticeConstants.DIFF_MEDIUM);
            p7.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
            p7.setDescription("Cho mảng gồm `n` số nguyên (đánh chỉ số từ `0`) và một số nguyên `target`. Hãy tìm cặp chỉ số `i < j` đầu tiên sao cho `a[i] + a[j] == target` (khi duyệt `j` từ trái sang phải). Nếu không tồn tại cặp nào, in ra `-1`.");
            p7.setInputFormat("Dòng 1: hai số nguyên `n` và `target`.\nDòng 2: `n` số nguyên của mảng.");
            p7.setOutputFormat("Hai chỉ số `i j` cách nhau bởi dấu cách, hoặc `-1` nếu không tìm thấy.");
            p7.setConstraintsText("2 <= n <= 10^5, -10^9 <= a[i], target <= 10^9");
            p7.setExamplesJson("[{\"input\":\"4 9\\n2 7 11 15\",\"output\":\"0 1\",\"explanation\":\"a[0] + a[1] = 2 + 7 = 9\"},{\"input\":\"3 10\\n1 2 3\",\"output\":\"-1\",\"explanation\":\"Không có 2 phần tử nào có tổng bằng 10\"}]");
            p7.setHintsJson("[\"Sử dụng HashMap / Dictionary để lưu giá trị đã đi qua cùng chỉ số của nó, đạt độ phức tạp O(n).\",\"Kiểm tra xem (target - a[j]) đã có trong bảng băm chưa trước khi chèn a[j].\"]");
            p7.setTimeLimitMs(2000);
            p7.setMemoryLimitKb(262144);
            p7.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p7.setReferenceVerified(true);
            p7.setReferenceVerifiedAt(LocalDateTime.now());
            p7.setPublishedAt(LocalDateTime.now());
            p7.setDisplayOrder(7);
            p7.setCreatedBy(1L);
            p7.setCreatedByName("Hệ thống");

            attachLang(p7, python,
                    "n, target = map(int, input().split())\narr = list(map(int, input().split()))\n# Tìm cặp chỉ số i j có tổng bằng target\n",
                    null,
                    "n, target = map(int, input().split())\narr = list(map(int, input().split()))\nseen = {}\nans = None\nfor j, x in enumerate(arr):\n    need = target - x\n    if need in seen:\n        ans = (seen[need], j)\n        break\n    if x not in seen:\n        seen[x] = j\nprint(f'{ans[0]} {ans[1]}' if ans else -1)\n");
            attachLang(p7, java,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long target = sc.nextLong();\n        long[] arr = new long[n];\n        for (int i = 0; i < n; i++) arr[i] = sc.nextLong();\n        // Tìm cặp chỉ số i j có tổng bằng target\n    }\n}\n",
                    null,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long target = sc.nextLong();\n        Map<Long, Integer> seen = new HashMap<>();\n        for (int j = 0; j < n; j++) {\n            long x = sc.nextLong();\n            long need = target - x;\n            if (seen.containsKey(need)) {\n                System.out.println(seen.get(need) + \" \" + j);\n                return;\n            }\n            seen.putIfAbsent(x, j);\n        }\n        System.out.println(-1);\n    }\n}\n");

            addTest(p7, "Ví dụ cơ bản", "4 9\n2 7 11 15", "0 1", true, true, "2.50", 1);
            addTest(p7, "Không tìm thấy", "3 10\n1 2 3", "-1", true, true, "2.50", 2);
            addTest(p7, "Phần tử trùng nhau", "3 6\n3 2 3", "0 2", false, true, "2.50", 3);
            addTest(p7, "Số âm", "4 -8\n-1 -2 -3 -5", "2 3", false, true, "2.50", 4);
            problemRepository.save(p7);
        }

        // Bài 8: FUNCTION_BASED (Python + Java) - Kiểm tra dấu ngoặc hợp lệ (Stack)
        if (!problemRepository.existsByCodeIgnoreCase("CP-008")) {
            CodingProblem p8 = new CodingProblem();
            p8.setCode("CP-008");
            p8.setTitle("Kiểm tra chuỗi dấu ngoặc hợp lệ (Valid Parentheses)");
            p8.setTopic(tAlgo);
            p8.setDifficulty(CodingPracticeConstants.DIFF_MEDIUM);
            p8.setGradingMode(CodingPracticeConstants.MODE_FUNCTION_BASED);
            p8.setDescription("Hoàn thiện hàm `is_valid(s)` (Python) hoặc `isValid(String s)` (Java) kiểm tra chuỗi chỉ gồm các ký tự `(`, `)`, `{`, `}`, `[`, `]` có đóng mở đúng thứ tự hay không.");
            p8.setInputFormat("Chuỗi `s` gồm các ký tự ngoặc.");
            p8.setOutputFormat("Giá trị boolean (`True`/`False` với Python, `true`/`false` với Java).");
            p8.setConstraintsText("1 <= |s| <= 10^4");
            p8.setExamplesJson("[{\"input\":\"({[]})\",\"output\":\"true\",\"explanation\":\"Các cặp ngoặc đóng mở đúng thứ tự\"},{\"input\":\"([)]\",\"output\":\"false\",\"explanation\":\"Ngoặc đóng sai thứ tự\"}]");
            p8.setHintsJson("[\"Sử dụng cấu trúc dữ liệu Ngăn xếp (Stack).\",\"Gặp ngoặc mở thì đẩy vào stack; gặp ngoặc đóng thì kiểm tra đỉnh stack có khớp không.\"]");
            p8.setTimeLimitMs(2000);
            p8.setMemoryLimitKb(262144);
            p8.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p8.setReferenceVerified(true);
            p8.setReferenceVerifiedAt(LocalDateTime.now());
            p8.setPublishedAt(LocalDateTime.now());
            p8.setDisplayOrder(8);
            p8.setCreatedBy(1L);
            p8.setCreatedByName("Hệ thống");

            attachLang(p8, python,
                    "def is_valid(s: str) -> bool:\n    # Viết lời giải của bạn tại đây\n    return False\n",
                    "{{STUDENT_CODE}}\n\nif __name__ == '__main__':\n    s = input().strip()\n    print('true' if is_valid(s) else 'false')\n",
                    "def is_valid(s: str) -> bool:\n    pairs = {')': '(', ']': '[', '}': '{'}\n    stack = []\n    for ch in s:\n        if ch in '([{':\n            stack.append(ch)\n        elif not stack or stack.pop() != pairs.get(ch):\n            return False\n    return len(stack) == 0\n");
            attachLang(p8, java,
                    "import java.util.*;\n\nclass Solution {\n    public static boolean isValid(String s) {\n        // Viết lời giải của bạn tại đây\n        return false;\n    }\n}\n",
                    "import java.util.*;\n\n{{STUDENT_CODE}}\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        String s = sc.nextLine().trim();\n        System.out.println(Solution.isValid(s) ? \"true\" : \"false\");\n    }\n}\n",
                    "import java.util.*;\n\nclass Solution {\n    public static boolean isValid(String s) {\n        Deque<Character> st = new ArrayDeque<>();\n        for (char c : s.toCharArray()) {\n            if (c == '(' || c == '[' || c == '{') st.push(c);\n            else {\n                if (st.isEmpty()) return false;\n                char top = st.pop();\n                if ((c == ')' && top != '(') || (c == ']' && top != '[') || (c == '}' && top != '{')) return false;\n            }\n        }\n        return st.isEmpty();\n    }\n}\n");

            addTest(p8, "Lồng nhau hợp lệ", "({[]})", "true", true, true, "2.50", 1);
            addTest(p8, "Đóng sai thứ tự", "([)]", "false", true, true, "2.50", 2);
            addTest(p8, "Nối tiếp nhiều cặp", "()[]{}", "true", false, true, "2.50", 3);
            addTest(p8, "Thiếu ngoặc đóng", "(((", "false", false, true, "2.50", 4);
            problemRepository.save(p8);
        }

        // Bài 9: STDIN_STDOUT (Python + Java) - Ước chung lớn nhất & Bội chung nhỏ nhất
        if (!problemRepository.existsByCodeIgnoreCase("CP-009")) {
            CodingProblem p9 = new CodingProblem();
            p9.setCode("CP-009");
            p9.setTitle("Tìm Ước chung lớn nhất (GCD) và Bội chung nhỏ nhất (LCM)");
            p9.setTopic(tFunc);
            p9.setDifficulty(CodingPracticeConstants.DIFF_EASY);
            p9.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
            p9.setDescription("Cho hai số nguyên dương `a` và `b`. Hãy viết hàm sử dụng thuật toán Euclid để tìm Ước chung lớn nhất (`GCD`) và Bội chung nhỏ nhất (`LCM`) của hai số đó.");
            p9.setInputFormat("Một dòng duy nhất chứa hai số nguyên dương `a` và `b`.");
            p9.setOutputFormat("Hai số nguyên `GCD LCM` cách nhau bởi một dấu cách.");
            p9.setConstraintsText("1 <= a, b <= 10^9");
            p9.setExamplesJson("[{\"input\":\"12 18\",\"output\":\"6 36\",\"explanation\":\"UCLN(12, 18) = 6 và BCNN(12, 18) = 36\"},{\"input\":\"7 5\",\"output\":\"1 35\",\"explanation\":\"7 và 5 nguyên tố cùng nhau\"}]");
            p9.setHintsJson("[\"Thuật toán Euclid: gcd(a, b) = gcd(b, a % b) cho đến khi b = 0.\",\"Tính lcm = (a // gcd) * b để tránh tràn số khi nhân a * b.\"]");
            p9.setTimeLimitMs(2000);
            p9.setMemoryLimitKb(262144);
            p9.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p9.setReferenceVerified(true);
            p9.setReferenceVerifiedAt(LocalDateTime.now());
            p9.setPublishedAt(LocalDateTime.now());
            p9.setDisplayOrder(9);
            p9.setCreatedBy(1L);
            p9.setCreatedByName("Hệ thống");

            attachLang(p9, python,
                    "a, b = map(int, input().split())\n# Tính và in: gcd lcm\n",
                    null,
                    "import math\na, b = map(int, input().split())\ng = math.gcd(a, b)\nprint(g, (a // g) * b)\n");
            attachLang(p9, java,
                    "import java.util.*;\n\npublic class Main {\n    static long gcd(long a, long b) {\n        return b == 0 ? a : gcd(b, a % b);\n    }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        long a = sc.nextLong();\n        long b = sc.nextLong();\n        // In ra: gcd lcm\n    }\n}\n",
                    null,
                    "import java.util.*;\n\npublic class Main {\n    static long gcd(long a, long b) {\n        return b == 0 ? a : gcd(b, a % b);\n    }\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        long a = sc.nextLong();\n        long b = sc.nextLong();\n        long g = gcd(a, b);\n        System.out.println(g + \" \" + (a / g) * b);\n    }\n}\n");

            addTest(p9, "Ví dụ 1", "12 18", "6 36", true, true, "2.50", 1);
            addTest(p9, "Nguyên tố cùng nhau", "7 5", "1 35", true, true, "2.50", 2);
            addTest(p9, "Hai số bằng nhau", "25 25", "25 25", false, true, "2.50", 3);
            addTest(p9, "Số lớn", "1000000000 500000000", "500000000 1000000000", false, true, "2.50", 4);
            problemRepository.save(p9);
        }

        // Bài 10: STDIN_STDOUT (Python + Java) - Dãy con liên tiếp có tổng lớn nhất (Kadane)
        if (!problemRepository.existsByCodeIgnoreCase("CP-010")) {
            CodingProblem p10 = new CodingProblem();
            p10.setCode("CP-010");
            p10.setTitle("Dãy con liên tiếp có tổng lớn nhất (Kadane)");
            p10.setTopic(tAlgo);
            p10.setDifficulty(CodingPracticeConstants.DIFF_HARD);
            p10.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
            p10.setDescription("Cho mảng gồm `n` số nguyên (có thể chứa cả số âm, số dương và số 0). Hãy tìm tổng lớn nhất của một **dãy con liên tiếp không rỗng** trong mảng.");
            p10.setInputFormat("Dòng 1: số nguyên dương `n` (1 <= n <= 2*10^5).\nDòng 2: `n` số nguyên cách nhau bởi dấu cách.");
            p10.setOutputFormat("Một số nguyên duy nhất là tổng lớn nhất tìm được.");
            p10.setConstraintsText("1 <= n <= 200000, -10^9 <= a[i] <= 10^9");
            p10.setExamplesJson("[{\"input\":\"9\\n-2 1 -3 4 -1 2 1 -5 4\",\"output\":\"6\",\"explanation\":\"Dãy con [4, -1, 2, 1] có tổng lớn nhất là 6\"},{\"input\":\"3\\n-5 -2 -8\",\"output\":\"-2\",\"explanation\":\"Dãy con không rỗng nên chọn [-2]\"}]");
            p10.setHintsJson("[\"Áp dụng thuật toán Kadane trong O(n): cur = max(x, cur + x), best = max(best, cur).\",\"Khởi tạo cur và best bằng phần tử đầu tiên để xử lý đúng trường hợp mảng toàn số âm.\"]");
            p10.setTimeLimitMs(2000);
            p10.setMemoryLimitKb(262144);
            p10.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
            p10.setReferenceVerified(true);
            p10.setReferenceVerifiedAt(LocalDateTime.now());
            p10.setPublishedAt(LocalDateTime.now());
            p10.setDisplayOrder(10);
            p10.setCreatedBy(1L);
            p10.setCreatedByName("Hệ thống");

            attachLang(p10, python,
                    "n = int(input())\narr = list(map(int, input().split()))\n# Áp dụng thuật toán Kadane để tìm tổng dãy con liên tiếp lớn nhất\n",
                    null,
                    "n = int(input())\narr = list(map(int, input().split()))\ncur = best = arr[0]\nfor x in arr[1:]:\n    cur = max(x, cur + x)\n    best = max(best, cur)\nprint(best)\n");
            attachLang(p10, java,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long[] arr = new long[n];\n        for (int i = 0; i < n; i++) arr[i] = sc.nextLong();\n        // Áp dụng thuật toán Kadane\n    }\n}\n",
                    null,
                    "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long cur = sc.nextLong();\n        long best = cur;\n        for (int i = 1; i < n; i++) {\n            long x = sc.nextLong();\n            cur = Math.max(x, cur + x);\n            best = Math.max(best, cur);\n        }\n        System.out.println(best);\n    }\n}\n");

            addTest(p10, "Ví dụ Kadane kinh điển", "9\n-2 1 -3 4 -1 2 1 -5 4", "6", true, true, "2.50", 1);
            addTest(p10, "Mảng toàn số âm", "3\n-5 -2 -8", "-2", true, true, "2.50", 2);
            addTest(p10, "Mảng 1 phần tử", "1\n42", "42", false, true, "2.50", 3);
            addTest(p10, "Toàn số dương lớn", "4\n1000000000 1000000000 -5 1000000000", "2999999995", false, true, "2.50", 4);
            problemRepository.save(p10);
        }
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
