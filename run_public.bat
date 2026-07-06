@echo off
title Bolo Public Server Runner
echo ========================================================
echo        Bolo बोल - Public Server Runner
echo ========================================================
echo.

:: Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Please install Python 3.10+ and try again.
    pause
    exit /b 1
)

:: Check if SSH is installed
ssh -V >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] OpenSSH client is not installed.
    echo Please enable OpenSSH Client in Windows Features.
    pause
    exit /b 1
)

echo [1/2] Starting Flask backend server...
:: Start the flask server in a separate window or background
start "Bolo Flask Server" cmd /k "python -m backend.app"

echo.
echo Waiting 5 seconds for backend server to initialize...
timeout /t 5 /nobreak > nul

echo.
echo [2/2] Starting localhost.run SSH tunnel...
echo --------------------------------------------------------
echo Your public URL will be printed below (look for the line with 'lhr.life')
echo Copy the HTTPS link and share it with anyone!
echo Press Ctrl+C in this window to stop the public tunnel.
echo --------------------------------------------------------
echo.

ssh -o StrictHostKeyChecking=no -R 80:127.0.0.1:5000 nokey@localhost.run

pause
