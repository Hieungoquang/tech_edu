# TechEdu Python RAG Service

Dịch vụ RAG & AI Tutor độc lập viết bằng **Python (FastAPI)**, thay thế hoàn toàn phần RAG viết bằng Java trong Spring Boot Backend.

## Cấu trúc thư mục
- `main.py`: FastAPI REST API (mặc định chạy ở `http://localhost:8000`).
- `rag_engine.py`: Pipeline RAG (tách đoạn chunk, embedding Gemini `text-embedding-004` + fallback 768 chiều, tìm kiếm Cosine + từ khóa, sinh câu trả lời bằng `gemini-2.5-flash`).
- `db.py`: Kết nối trực tiếp cơ sở dữ liệu PostgreSQL `aitutor_db` dùng chung với Spring Boot.
- `run.bat`: Script khởi chạy nhanh 1 click trên Windows.

## Cách chạy
1. Mở file `.env` (hoặc copy từ `.env.example`) và điền `GEMINI_API_KEY=...`.
2. Chạy `run.bat` hoặc gõ trong terminal:
   ```powershell
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```
3. Kiểm tra dịch vụ tại: `http://localhost:8000/health` và `http://localhost:8000/docs`.
4. Spring Boot Backend (cổng `8081`) sẽ tự động gọi sang Python RAG Service qua cấu hình `ai.python.base-url=http://localhost:8000`.
