import json
import os
from contextlib import contextmanager
from typing import Any, Dict, List, Optional

import psycopg2
from psycopg2.extras import RealDictCursor


def get_db_config() -> Dict[str, Any]:
    return {
        "host": os.getenv("DB_HOST", "localhost"),
        "port": int(os.getenv("DB_PORT", "5432")),
        "dbname": os.getenv("DB_NAME", "aitutor_db"),
        "user": os.getenv("DB_USER", "postgres"),
        "password": os.getenv("DB_PASSWORD", "12345"),
    }


@contextmanager
def get_conn():
    conn = psycopg2.connect(**get_db_config(), cursor_factory=RealDictCursor)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def ensure_chunks_table():
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS document_chunks (
                    id BIGSERIAL PRIMARY KEY,
                    course_id BIGINT,
                    lesson_id BIGINT,
                    document_id BIGINT,
                    source_title VARCHAR(500),
                    content TEXT NOT NULL,
                    chunk_index INTEGER,
                    page_number INTEGER,
                    embedding_json TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT NOW()
                );
                """
            )


def get_index_stats() -> Dict[str, int]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(DISTINCT lesson_id) AS cnt FROM document_chunks WHERE lesson_id IS NOT NULL")
            lessons_indexed = cur.fetchone()["cnt"]
            cur.execute("SELECT COUNT(DISTINCT document_id) AS cnt FROM document_chunks WHERE document_id IS NOT NULL")
            docs_indexed = cur.fetchone()["cnt"]
            cur.execute("SELECT COUNT(*) AS cnt FROM document_chunks")
            total_chunks = cur.fetchone()["cnt"]
            return {
                "lessonsIndexed": int(lessons_indexed or 0),
                "documentsIndexed": int(docs_indexed or 0),
                "totalChunks": int(total_chunks or 0),
            }


def fetch_lesson(lesson_id: int) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, course_id, title, description, content FROM lessons WHERE id = %s", (lesson_id,))
            row = cur.fetchone()
            return dict(row) if row else None


def fetch_all_lessons() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id, course_id, title, description, content FROM lessons ORDER BY id ASC")
            return [dict(r) for r in cur.fetchall()]


def fetch_document(document_id: int) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, file_name, file_path, file_type, description FROM documents WHERE id = %s",
                (document_id,),
            )
            row = cur.fetchone()
            return dict(row) if row else None


def fetch_all_documents() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, title, file_name, file_path, file_type, description FROM documents WHERE COALESCE(LOWER(file_type), '') <> 'folder' ORDER BY id ASC"
            )
            return [dict(r) for r in cur.fetchall()]


def delete_lesson_chunks(lesson_id: int):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM document_chunks WHERE lesson_id = %s", (lesson_id,))


def delete_document_chunks(document_id: int):
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM document_chunks WHERE document_id = %s", (document_id,))


def insert_chunks(rows: List[Dict[str, Any]]):
    if not rows:
        return
    with get_conn() as conn:
        with conn.cursor() as cur:
            for r in rows:
                cur.execute(
                    """
                    INSERT INTO document_chunks
                        (course_id, lesson_id, document_id, source_title, content, chunk_index, page_number, embedding_json, created_at)
                    VALUES
                        (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
                    """,
                    (
                        r.get("course_id"),
                        r.get("lesson_id"),
                        r.get("document_id"),
                        r.get("source_title"),
                        r.get("content"),
                        r.get("chunk_index"),
                        r.get("page_number"),
                        json.dumps(r["embedding"]),
                    ),
                )


def fetch_chunks(course_id: Optional[int] = None, lesson_id: Optional[int] = None) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            if lesson_id is not None:
                cur.execute("SELECT * FROM document_chunks WHERE lesson_id = %s", (lesson_id,))
                rows = [dict(r) for r in cur.fetchall()]
                if rows:
                    return rows
            if course_id is not None:
                cur.execute("SELECT * FROM document_chunks WHERE course_id = %s", (course_id,))
                rows = [dict(r) for r in cur.fetchall()]
                if rows:
                    return rows
            cur.execute("SELECT * FROM document_chunks")
            return [dict(r) for r in cur.fetchall()]
