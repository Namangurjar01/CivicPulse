"""CivicPulse - Master Test Runner for Part 19.

Discovers and executes every test suite in the backend, records exact test results,
and outputs a structured test report.
"""

import sys
import os
import subprocess
import time

TEST_FILES = [
    "test_auth_suite.py",
    "test_citizen_suite.py",
    "test_complaints_suite.py",
    "test_tracking_and_notifications_suite.py",
    "test_officer_management_suite.py",
    "test_admin_suite.py",
    "test_spatial_suite.py",
    "test_intelligence_suite.py",
    "test_analytics_suite.py",
    "test_hotspots_suite.py",
    "test_predictions_suite.py",
    "test_security_integration_audit.py",
]

def main():
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    python_bin = sys.executable

    env = os.environ.copy()
    env["PSYCOPG_IMPL"] = "python"
    _pg_bin = r"C:\Program Files\PostgreSQL\19\bin"
    if os.path.exists(_pg_bin) and _pg_bin not in env.get("PATH", ""):
        env["PATH"] = _pg_bin + os.pathsep + env.get("PATH", "")

    print("=" * 80)
    print("  CIVICPULSE - MASTER TEST EXECUTION SUITE (PART 19)")
    print("=" * 80)
    print(f"Python interpreter: {python_bin}")
    print(f"Working directory:  {backend_dir}")
    print(f"Total test suites:  {len(TEST_FILES)}\n")

    results = []
    total_start = time.time()

    for idx, test_file in enumerate(TEST_FILES, 1):
        test_path = os.path.join(backend_dir, test_file)
        print(f"[{idx:02d}/{len(TEST_FILES):02d}] Running {test_file} ...", end=" ", flush=True)

        start_t = time.time()
        proc = subprocess.run(
            [python_bin, test_file],
            cwd=backend_dir,
            env=env,
            capture_output=True,
            text=True,
        )
        elapsed = time.time() - start_t

        success = (proc.returncode == 0)
        status_str = "PASS" if success else "FAIL"
        print(f"[{status_str}] ({elapsed:.2f}s)")

        results.append({
            "name": test_file,
            "status": status_str,
            "exit_code": proc.returncode,
            "elapsed": elapsed,
            "stdout": proc.stdout,
            "stderr": proc.stderr,
        })

        if not success:
            print("-" * 60)
            print("FAILURE DETAILS:")
            if proc.stdout:
                print("STDOUT:\n" + proc.stdout[-1500:])
            if proc.stderr:
                print("STDERR:\n" + proc.stderr[-1500:])
            print("-" * 60)

    total_elapsed = time.time() - total_start
    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] == "FAIL")

    print("\n" + "=" * 80)
    print("  EXECUTION SUMMARY REPORT")
    print("=" * 80)
    for r in results:
        mark = "✓" if r["status"] == "PASS" else "✗"
        print(f"  [{mark}] {r['name']:<42} {r['status']:<6} ({r['elapsed']:.2f}s)")

    print("-" * 80)
    print(f"Total Suites: {len(TEST_FILES)} | Passed: {passed} | Failed: {failed} | Skipped: 0")
    print(f"Total Execution Time: {total_elapsed:.2f}s")
    print("=" * 80)

    if failed > 0:
        sys.exit(1)

if __name__ == "__main__":
    main()
