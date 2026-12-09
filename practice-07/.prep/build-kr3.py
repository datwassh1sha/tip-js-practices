"""Пересборка листингов, скриншотов и DOCX КР3 из актуальных исходников.

Запуск из этой папки:
    <python> build-kr3.py

Шаги: make_listing1, make_listings234, make_shots, kr3_build.
Если исходники работ изменились, сначала пересоздайте скриншоты скриптами
practice-07/.prep/shot-completed2.mjs, practice-08/.prep/capture-logs.mjs,
practice-08/.prep/shot-network.mjs, practice-09/.prep/shot-requests.mjs.
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STEPS = ["make_listing1.py", "make_listings234.py", "make_shots.py", "kr3_build.py", "kr3_verify.py"]

for step in STEPS:
    print(f"== {step}")
    result = subprocess.run([sys.executable, str(HERE / step)], cwd=HERE)
    if result.returncode != 0:
        sys.exit(result.returncode)
print("готово")
