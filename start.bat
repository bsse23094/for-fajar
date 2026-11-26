@echo off
echo ============================================================
echo   Starting Fajar's Never-Wilting Sunflower Website...
echo ============================================================
start http://localhost:3030
python -m http.server 3030
pause
