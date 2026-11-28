@echo off
chcp 65001 >nul
echo =====================================================================
echo   TechEdu AI Tutor - Trình Cài Đặt pgvector cho PostgreSQL 14 (Windows)
echo =====================================================================
echo.

:: 1. Kiểm tra quyền Administrator
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [THÔNG BÁO] Bạn cần chạy file này với quyền Administrator!
    echo Đang tự động yêu cầu quyền Quản trị viên (UAC prompt)...
    powershell -Command "Start-Process cmd -ArgumentList '/c \"%~dp0install-pgvector.bat\"' -Verb RunAs"
    exit /b
)

:: 2. Xác định thư mục cài đặt PostgreSQL
set "PG_DIR=C:\Program Files\PostgreSQL\14"
if not exist "%PG_DIR%" (
    echo [LỖI] Không tìm thấy thư mục PostgreSQL tại: %PG_DIR%
    echo Vui lòng kiểm tra lại đường dẫn PostgreSQL trên máy của bạn.
    pause
    exit /b 1
)

set "SOURCE_DIR=%~dp0tools\pgvector_pg14"
if not exist "%SOURCE_DIR%" (
    echo [LỖI] Không tìm thấy thư mục mã nguồn pgvector tại: %SOURCE_DIR%
    pause
    exit /b 1
)

echo [*] Đang sao chép vector.dll vào %PG_DIR%\lib ...
copy /Y "%SOURCE_DIR%\lib\vector.dll" "%PG_DIR%\lib\"
if %errorlevel% neq 0 (
    echo [LỖI] Không thể sao chép vector.dll!
    pause
    exit /b 1
)

echo [*] Đang sao chép extension SQL files vào %PG_DIR%\share\extension ...
xcopy /Y /Q "%SOURCE_DIR%\share\extension\*" "%PG_DIR%\share\extension\"
if %errorlevel% neq 0 (
    echo [LỖI] Không thể sao chép file extension!
    pause
    exit /b 1
)

echo [*] Đang kích hoạt extension vector trong database aitutor_db ...
set PGPASSWORD=12345
"%PG_DIR%\bin\psql.exe" -U postgres -d aitutor_db -c "CREATE EXTENSION IF NOT EXISTS vector;"
if %errorlevel% equ 0 (
    echo.
    echo =====================================================================
    echo [THÀNH CÔNG] pgvector đã được cài đặt và kích hoạt trong database aitutor_db!
    echo TechEdu AI Tutor giờ đây đã sẵn sàng với Native pgvector HNSW indexing!
    echo =====================================================================
) else (
    echo.
    echo [CẢNH BÁO] Đã sao chép files thành công nhưng chưa kích hoạt được extension trong DB.
    echo Vui lòng mở pgAdmin hoặc psql và chạy: CREATE EXTENSION IF NOT EXISTS vector;
)

echo.
pause
