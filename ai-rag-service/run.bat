@echo off
cd /d "%~dp0"
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo Da tao file .env tu .env.example. Vui long dien GEMINI_API_KEY vao .env!
)
if not exist "venv" (
    echo Dang tao moi truong ao Python venv...
    python -m venv venv
)
call venv\Scripts\activate.bat
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
