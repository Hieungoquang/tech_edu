# Tài liệu Kỹ thuật: Module Luyện tập Lập trình Trực tuyến (Online Coding Practice)

Module **Luyện tập lập trình trực tuyến** của hệ thống **ITLearning System (TechEdu Learning Hub)** cho phép học viên luyện tập lập trình **Python** và **Java** trực tiếp trên trình duyệt (Monaco Editor) và ứng dụng di động (React Native), chạy thử, nộp bài chấm tự động qua **Judge0 CE (Docker cô lập)** trên **thang điểm 10**, và sử dụng **AI Trợ giảng (LLM + RAG)**.

---

## 1. Kiến trúc tổng thể

```mermaid
flowchart LR
    Web["ReactJS Web + Monaco Editor"] --> API["Spring Boot REST API\n/api/coding-practice/*"]
    Mobile["React Native Mobile\n(Bearer Token)"] --> API
    API --> RL["Rate Limiter\n(Per-user Sliding Window)"]
    API --> DB[("PostgreSQL\n10 bảng coding_*")]
    API --> Queue["Async Executor Queue\n(codingJudgeExecutor)"]
    Queue --> Judge0["Judge0 CE v1.13.1\n(Docker Isolated Network)"]
    API --> RAG["Python FastAPI RAG\n(LLM + Qdrant)"]
```

- **Độc lập hoàn toàn**: Package riêng `com.ngoquanghieu.itlearning.codingpractice.*`, API riêng `/api/coding-practice/*`, bảng DB riêng `coding_*`, không làm ảnh hưởng đến khóa học, trắc nghiệm, thi thử Tin học cơ bản hay module `/challenges` cũ.
- **Không chạy code trên Spring Boot Server**: Mọi mã nguồn người dùng đều được gửi qua HTTP (Base64 + `X-Auth-Token`) sang container **Judge0 CE** chạy trong mạng Docker cô lập (`judge0_isolated_net`), không truy cập được PostgreSQL chính hay dịch vụ nội bộ.
- **Không chặn HTTP request**: `/run` và `/submit` tạo bản ghi `QUEUED`, đẩy vào hàng đợi bất đồng bộ (`codingJudgeExecutor`) và trả về `202 Accepted` ngay lập tức; client tự động poll `GET /submissions/{id}`.

---

## 2. Thiết kế Cơ sở dữ liệu (10 bảng PostgreSQL)

| # | Tên bảng | Mô tả |
|---|----------|-------|
| 1 | `coding_languages` | Danh mục ngôn ngữ (`python`, `java`), phiên bản môi trường, `judge0_language_id`, `monaco_language`, `default_starter_code`. |
| 2 | `coding_topics` | Chủ đề bài tập (`co-ban-nhap-xuat`, `dieu-kien-vong-lap`, `mang-va-chuoi`, `ham-va-de-quy`, `thuat-toan`). |
| 3 | `coding_problems` | Bài tập lập trình: mã bài (`code`), tiêu đề, `topic_id`, `course_id`, độ khó, chế độ chấm (`STDIN_STDOUT` / `FUNCTION_BASED`), mô tả, ví dụ JSON, ràng buộc, gợi ý JSON, giới hạn thời gian/bộ nhớ, trạng thái (`DRAFT`/`PUBLISHED`/`ARCHIVED`), `reference_verified`, `created_by`. |
| 4 | `coding_problem_languages` | Quan hệ N-N giữa bài tập và ngôn ngữ hỗ trợ, cho phép override giới hạn thời gian/bộ nhớ theo từng ngôn ngữ. |
| 5 | `coding_templates` | `starter_code` (hiển thị cho học viên), `test_harness_code` (khung gọi hàm cho `FUNCTION_BASED`, dùng placeholder `{{STUDENT_CODE}}`), và `reference_solution` (chỉ Admin/GV sở hữu thấy). |
| 6 | `coding_test_cases` | Test case công khai (`is_public=true`) và ẩn (`is_public=false`), cờ bắt buộc (`is_required`), trọng số điểm `score_weight DECIMAL(5,2)` — tổng các test case bắt buộc luôn bằng `10.00`. |
| 7 | `coding_submissions` | Lịch sử chạy thử / nộp bài / kiểm chứng lời giải: mã nguồn, ngôn ngữ, phiên bản môi trường, trạng thái (`QUEUED`, `RUNNING`, `ACCEPTED`, `WRONG_ANSWER`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`, `MEMORY_LIMIT_EXCEEDED`, `INTERNAL_ERROR`), điểm `/ 10`, thời gian & bộ nhớ thực thi. |
| 8 | `coding_submission_results` | Kết quả từng test case của một lượt chấm (trạng thái, điểm đạt, thời gian, bộ nhớ, snapshot input/expected/actual). |
| 9 | `coding_progress` | Tiến độ học viên theo từng bài (`UNSOLVED`, `ATTEMPTED`, `SOLVED`), điểm cao nhất, số lần nộp, ngôn ngữ giải thành công. |
| 10 | `coding_drafts` | Tự động lưu bản nháp mã nguồn đang viết theo `(user_id, problem_id, language_id)`. |

---

## 3. Danh sách REST API (`/api/coding-practice`)

Hỗ trợ đồng thời **Web Session (`HttpSession`)** và **Mobile Bearer Token (`Authorization: Bearer <token>`)**.

### 3.1. API Học viên (Web & Mobile)
| Method | Endpoint | Mô tả |
|--------|----------|-------|
| `GET` | `/api/coding-practice/meta` | Danh sách ngôn ngữ, chủ đề, trạng thái Judge0 CE. |
| `GET` | `/api/coding-practice/problems` | Danh sách bài tập `PUBLISHED` (phân trang `page`, `size`, lọc `keyword`, `language`, `topicId`, `difficulty`, `status`). |
| `GET` | `/api/coding-practice/problems/{id}` | Chi tiết bài tập (chỉ trả về `starterCode` và test case công khai, kèm `drafts`, `prevProblemId`, `nextProblemId`). |
| `PUT` | `/api/coding-practice/problems/{id}/draft` | Tự động lưu bản nháp mã nguồn đang làm. |
| `POST` | `/api/coding-practice/problems/{id}/run` | Chạy thử (test case công khai hoặc `customInput`), trả về `202 Accepted` + `submissionId`. |
| `POST` | `/api/coding-practice/problems/{id}/submit` | Nộp bài chấm toàn bộ test case (gồm test case ẩn), trả về `202 Accepted` + `submissionId`. |
| `GET` | `/api/coding-practice/submissions/{submissionId}` | Poll trạng thái & kết quả chấm (ẩn input/expected/actual của test case ẩn đối với học viên). |
| `GET` | `/api/coding-practice/problems/{id}/submissions` | Lịch sử nộp bài của học viên hiện tại cho bài tập. |
| `POST` | `/api/coding-practice/problems/{id}/ai-assist` | Trợ giảng AI (modes: `HINT`, `EXPLAIN_ERROR`, `REVIEW_CODE`, `STUDY_DOCS`, `CUSTOM`). |

### 3.2. API Quản trị (Admin & Giảng viên)
| Method | Endpoint | Quyền | Mô tả |
|--------|----------|-------|-------|
| `GET` | `/api/coding-practice/manage/problems` | Admin / GV | Admin xem tất cả; GV chỉ xem bài mình tạo. |
| `GET` | `/api/coding-practice/manage/problems/{id}` | Owner / Admin | Xem đầy đủ bao gồm test case ẩn, harness và lời giải tham chiếu. |
| `POST` | `/api/coding-practice/manage/problems` | Admin / GV | Tạo bài tập mới (validate tổng trọng số test case bắt buộc = `10.00`). |
| `PUT` | `/api/coding-practice/manage/problems/{id}` | Owner / Admin | Cập nhật bài tập. |
| `DELETE` | `/api/coding-practice/manage/problems/{id}` | Owner / Admin | Xóa bài tập và dữ liệu liên quan. |
| `POST` | `/api/coding-practice/manage/problems/{id}/verify-reference` | Owner / Admin | Chạy kiểm chứng lời giải tham chiếu trên toàn bộ test case qua Judge0 CE. |
| `PATCH` | `/api/coding-practice/manage/problems/{id}/status` | Owner / Admin | Xuất bản (`PUBLISHED` yêu cầu tổng test = `10.00` và `referenceVerified = true`). |
| `POST/DELETE` | `/api/coding-practice/manage/topics` | GV / Admin | Quản lý chủ đề. |
| `PATCH` | `/api/coding-practice/manage/languages/{id}` | Admin | Bật/tắt ngôn ngữ, cấu hình `judge0LanguageId`. |

---

## 4. Hướng dẫn cài đặt & khởi chạy Judge0 CE (Docker)

1. Đảm bảo máy chủ đã cài **Docker Desktop** (Windows/Mac) hoặc **Docker Engine + Compose** (Linux).
2. Tại thư mục gốc `ITLearning_System/`, chạy lệnh khởi động Judge0 CE cô lập:
   ```bash
   docker compose -f docker-compose.judge0.yml up -d
   ```
3. Kiểm tra Judge0 CE hoạt động:
   ```bash
   curl -H "X-Auth-Token: itlearning-judge0-secret" http://localhost:2358/about
   ```
4. Cấu hình biến môi trường cho Backend (`application.properties`):
   ```properties
   judge0.base-url=${JUDGE0_BASE_URL:http://localhost:2358}
   judge0.auth-token=${JUDGE0_AUTH_TOKEN:itlearning-judge0-secret}
   ```
   > **Lưu ý bảo mật**: Đổi `JUDGE0_AUTH_TOKEN`, `JUDGE0_DB_PASSWORD`, `JUDGE0_REDIS_PASSWORD` khi triển khai Production. Judge0 đã được cấu hình `ENABLE_NETWORK=false`, chỉ bind cổng `127.0.0.1:2358` và chạy trên mạng `judge0_isolated_net` tách biệt hoàn toàn với CSDL chính.

---

## 5. Quy trình nghiệp vụ & Hướng dẫn sử dụng

### Dành cho Giảng viên / Admin (`/coding-practice/manage`)
1. Nhấn **Tạo bài tập mới (4 bước)**:
   - **Bước 1**: Nhập tên, mã bài, chủ đề, độ khó, chọn chế độ (`STDIN_STDOUT` hoặc `FUNCTION_BASED`), giới hạn thời gian/bộ nhớ và chọn ngôn ngữ (`Python 3`, `Java`).
   - **Bước 2**: Nhập mô tả, định dạng đầu vào/đầu ra, ràng buộc và ví dụ minh họa.
   - **Bước 3**: Thiết lập code mẫu, test harness (nếu `FUNCTION_BASED`), lời giải tham chiếu, danh sách test case (công khai/ẩn, bấm **Chia đều 10 điểm** để đảm bảo tổng điểm = `10.00`), sau đó bấm **Kiểm tra lời giải tham chiếu** để Judge0 CE xác nhận đạt 10/10.
   - **Bước 4**: Kiểm tra danh sách điều kiện hợp lệ và bấm **Xuất bản bài tập**.

### Dành cho Học viên (`/coding-practice` và Mobile App)
1. Lọc bài tập theo ngôn ngữ (`Python`/`Java`), chủ đề, độ khó và trạng thái hoàn thành.
2. Mở bài tập để vào không gian lập trình 2 cột có thể kéo thay đổi kích thước:
   - Viết code trong **Monaco Editor** (hỗ trợ Dark/Light, cỡ chữ, phóng to, khôi phục code mẫu, tự động lưu nháp).
   - Nhấn **Chạy thử** (test công khai hoặc Custom STDIN) hoặc **Nộp bài** (chấm toàn bộ test case thang 10).
   - Mở tab **AI Trợ giảng** để nhận gợi ý từng bước, giải thích lỗi, phân tích tối ưu code hoặc tra cứu tài liệu RAG.
