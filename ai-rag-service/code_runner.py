# -*- coding: utf-8 -*-
"""
Isolated subprocess code runner fallback for Python 3 & Java when Judge0 CE is unavailable
(e.g., cloud free-tier deployment on Render where privileged Docker-in-Docker is unsupported).
Runs in a temporary directory with stripped environment variables and strict CPU/wall timeouts.
"""
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Dict

MAX_OUTPUT_CHARS = 65536


def _truncate(text: str) -> str:
    if not text:
        return ""
    if len(text) <= MAX_OUTPUT_CHARS:
        return text
    return text[:MAX_OUTPUT_CHARS] + "\n...[Output bị cắt do vượt giới hạn dung lượng]"


def _safe_env() -> Dict[str, str]:
    env = {
        "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
        "LANG": "C.UTF-8",
        "PYTHONIOENCODING": "utf-8",
    }
    if os.name == "nt" and "SYSTEMROOT" in os.environ:
        env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
    return env


def _build_preexec(cpu_limit_sec: int):
    if os.name == "nt":
        return None

    def _limit():
        try:
            import resource
            resource.setrlimit(resource.RLIMIT_CPU, (cpu_limit_sec, cpu_limit_sec + 1))
            resource.setrlimit(resource.RLIMIT_FSIZE, (4 * 1024 * 1024, 4 * 1024 * 1024))
        except Exception:
            pass

    return _limit


def execute_code(
    language_id: int,
    source_code: str,
    stdin: str = "",
    time_limit_sec: float = 3.0,
    memory_limit_kb: int = 262144,
) -> Dict[str, Any]:
    wall_timeout = max(1.5, min(10.0, float(time_limit_sec) + 2.0))
    cpu_limit = max(2, int(round(wall_timeout)))
    env = _safe_env()
    preexec = _build_preexec(cpu_limit)

    with tempfile.TemporaryDirectory(prefix="techedu_run_") as tmpdir:
        tmp = Path(tmpdir)

        # Python 3 (Judge0 language_id = 71)
        if language_id == 71:
            src_file = tmp / "main.py"
            src_file.write_text(source_code or "", encoding="utf-8")
            py_cmd = [sys.executable, "-I", str(src_file)]
            t0 = time.perf_counter()
            try:
                proc = subprocess.run(
                    py_cmd,
                    input=stdin or "",
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    cwd=tmpdir,
                    env=env,
                    timeout=wall_timeout,
                    preexec_fn=preexec,
                )
                elapsed_ms = int(round((time.perf_counter() - t0) * 1000))
                if proc.returncode == 0:
                    return {
                        "status": "ACCEPTED",
                        "stdout": _truncate(proc.stdout),
                        "stderr": _truncate(proc.stderr),
                        "compile_output": "",
                        "time_ms": elapsed_ms,
                        "memory_kb": 12288,
                        "message": "Accepted",
                    }
                err_text = _truncate(proc.stderr)
                status = "MEMORY_LIMIT_EXCEEDED" if "memoryerror" in err_text.lower() else "RUNTIME_ERROR"
                return {
                    "status": status,
                    "stdout": _truncate(proc.stdout),
                    "stderr": err_text,
                    "compile_output": "",
                    "time_ms": elapsed_ms,
                    "memory_kb": 12288,
                    "message": "Runtime Error",
                }
            except subprocess.TimeoutExpired as exc:
                return {
                    "status": "TIME_LIMIT_EXCEEDED",
                    "stdout": _truncate(exc.stdout or "" if isinstance(exc.stdout, str) else ""),
                    "stderr": "",
                    "compile_output": "",
                    "time_ms": int(wall_timeout * 1000),
                    "memory_kb": 12288,
                    "message": "Time Limit Exceeded",
                }

        # Java (Judge0 language_id = 62)
        if language_id == 62:
            src_file = tmp / "Main.java"
            src_file.write_text(source_code or "", encoding="utf-8")
            try:
                comp = subprocess.run(
                    ["javac", "-J-Xmx128m", "-encoding", "UTF-8", "Main.java"],
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    cwd=tmpdir,
                    env=env,
                    timeout=15.0,
                )
            except FileNotFoundError:
                return {
                    "status": "INTERNAL_ERROR",
                    "stdout": "",
                    "stderr": "",
                    "compile_output": "",
                    "time_ms": None,
                    "memory_kb": None,
                    "message": "Môi trường Java (JDK) chưa được cài đặt trên máy chủ chấm code.",
                }
            except subprocess.TimeoutExpired:
                return {
                    "status": "COMPILATION_ERROR",
                    "stdout": "",
                    "stderr": "",
                    "compile_output": "Quá thời gian biên dịch Java.",
                    "time_ms": None,
                    "memory_kb": None,
                    "message": "Compilation Timeout",
                }

            if comp.returncode != 0:
                return {
                    "status": "COMPILATION_ERROR",
                    "stdout": "",
                    "stderr": "",
                    "compile_output": _truncate(comp.stderr or comp.stdout),
                    "time_ms": 0,
                    "memory_kb": 0,
                    "message": "Compilation Error",
                }

            t0 = time.perf_counter()
            try:
                proc = subprocess.run(
                    ["java", "-Xmx128m", "-Xms16m", "-cp", ".", "Main"],
                    input=stdin or "",
                    capture_output=True,
                    text=True,
                    encoding="utf-8",
                    errors="replace",
                    cwd=tmpdir,
                    env=env,
                    timeout=wall_timeout,
                    preexec_fn=preexec,
                )
                elapsed_ms = int(round((time.perf_counter() - t0) * 1000))
                if proc.returncode == 0:
                    return {
                        "status": "ACCEPTED",
                        "stdout": _truncate(proc.stdout),
                        "stderr": _truncate(proc.stderr),
                        "compile_output": "",
                        "time_ms": elapsed_ms,
                        "memory_kb": 32768,
                        "message": "Accepted",
                    }
                err_text = _truncate(proc.stderr)
                status = "MEMORY_LIMIT_EXCEEDED" if "outofmemory" in err_text.lower() else "RUNTIME_ERROR"
                return {
                    "status": status,
                    "stdout": _truncate(proc.stdout),
                    "stderr": err_text,
                    "compile_output": "",
                    "time_ms": elapsed_ms,
                    "memory_kb": 32768,
                    "message": "Runtime Error",
                }
            except subprocess.TimeoutExpired:
                return {
                    "status": "TIME_LIMIT_EXCEEDED",
                    "stdout": "",
                    "stderr": "",
                    "compile_output": "",
                    "time_ms": int(wall_timeout * 1000),
                    "memory_kb": 32768,
                    "message": "Time Limit Exceeded",
                }

        return {
            "status": "INTERNAL_ERROR",
            "stdout": "",
            "stderr": "",
            "compile_output": "",
            "time_ms": None,
            "memory_kb": None,
            "message": f"Ngôn ngữ (ID={language_id}) chưa được hỗ trợ trên Cloud Runner.",
        }
