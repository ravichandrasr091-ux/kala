import json, subprocess, sys, time
from datetime import datetime, timezone

def run_verified_python(code: str, timeout_s: int = 5) -> dict:
    start = time.perf_counter()
    proc = subprocess.run(
        [sys.executable, "-c", code],
        capture_output=True,
        text=True,
        timeout=timeout_s,
    )
    elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
    record = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "exit_code": proc.returncode,
        "elapsed_ms": elapsed_ms,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
        "status": "completed" if proc.returncode == 0 else "failed",
    }
    with open("execution_audit.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(record) + "\n")
    return record

if __name__ == "__main__":
    ok_res = run_verified_python("print(round((1.2 * 5 * 0.1) / 1.81e-5, 2))")
    fail_res = run_verified_python("print(1 / 0)")
    print("OK:", ok_res)
    print("FAIL:", fail_res)
