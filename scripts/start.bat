@echo off
REM Navisha Learn - Quick Start Script (Windows)
REM Builds the backend, starts it, then launches the frontend dev server.

echo =========================================
echo   Starting Navisha Learn...
echo =========================================
echo.

REM Build backend
echo [1/2] Building backend...
cd backend
go build -o navisha-server.exe cmd/server/main.go

echo [2/2] Starting backend on port 9200...
start "Navisha Backend" navisha-server.exe

echo Waiting for server start...
timeout /t 5 /nobreak >nul

REM Verify backend
echo Verifying API response...
curl -s http://localhost:9200/api/v1/chapters
echo.
echo.

REM Start frontend
echo Starting frontend dev server on port 3000...
cd ..\web
start "Navisha Frontend" npm run dev

echo.
echo =========================================
echo   Navisha Learn is running!
echo   Backend:  http://localhost:9200
echo   Frontend: http://localhost:3000
echo =========================================
echo.
echo Close the terminal windows to stop servers.
