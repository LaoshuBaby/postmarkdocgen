@echo off
chcp 65001 >nul
node "%~dp0server.mjs" --open
if not errorlevel 1 exit /b 0
pause
exit /b 1
