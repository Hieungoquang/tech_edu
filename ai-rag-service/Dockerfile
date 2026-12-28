# syntax=docker/dockerfile:1
FROM python:3.12-slim

WORKDIR /app

# Install Tesseract OCR (with Vietnamese language pack), OpenJDK (for Java coding runner), and libpq for psycopg2
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-vie \
    default-jdk-headless \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Ensure writable directory for Hugging Face Spaces (runs as non-root UID 1000)
RUN mkdir -p /app/generated_exercises && chmod -R 777 /app/generated_exercises

ENV PORT=7860
EXPOSE 7860

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
