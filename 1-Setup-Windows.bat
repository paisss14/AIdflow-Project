@echo off
setlocal
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv
  if errorlevel 1 goto fail
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" setup_db.py
if errorlevel 1 goto fail
echo Selesai. Jalankan 2-Jalankan-AidFlow.bat.
pause
exit /b 0
:fail
echo Setup belum selesai. Periksa pesan di atas.
pause
exit /b 1
