@echo off
setlocal
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" goto setup
if not exist ".env" goto setup
echo Buka http://127.0.0.1:8000 setelah Application startup complete.
".venv\Scripts\python.exe" -m uvicorn main:app --host 127.0.0.1 --port 8000
pause
exit /b
:setup
echo Jalankan 1-Setup-Windows.bat dulu.
pause
