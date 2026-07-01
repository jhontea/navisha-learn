#!/bin/bash
# Navisha Learn - Quick Start Script
# Builds the backend, starts it in the background, then launches the frontend dev server.
set -e

echo "========================================="
echo "  Starting Navisha Learn..."
echo "========================================="
echo ""

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Build and start backend
echo "[1/2] Building backend..."
cd "$PROJECT_DIR/backend"
go build -o navisha-server.exe cmd/server/main.go

echo "[2/2] Starting backend on port 9200..."
./navisha-server.exe &
BACKEND_PID=$!

echo "Backend PID: $BACKEND_PID"

# Wait briefly for backend to be ready
sleep 2

# Start frontend
echo "Starting frontend dev server on port 3000..."
cd "$PROJECT_DIR/web"
npm run dev &

FRONTEND_PID=$!

echo ""
echo "========================================="
echo "  Navisha Learn is running!"
echo "  Backend:  http://localhost:9200"
echo "  Frontend: http://localhost:3000"
echo "=========================================""
echo ""
echo "Press Ctrl+C to stop both servers."

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID
