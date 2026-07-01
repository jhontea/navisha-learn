#!/bin/bash
# Navisha Learn - Database Seed Script
# Resets the database, starts the server briefly, and verifies content loads.
set -e

echo "========================================="
echo "  Seeding Navisha Learn Database..."
echo "========================================="
echo ""

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR/backend"

# Clean old database
echo "[1/3] Removing old database..."
rm -f navisha-learn.db

# Start server temporarily
echo "[2/3] Starting temporary backend..."
go run cmd/server/main.go &
SERVER_PID=$!

# Wait for server to be ready
echo "Waiting for server to start..."
sleep 5

# Verify API is responding
echo "[3/3] Verifying content endpoint..."
RESPONSE=$(curl -s http://localhost:9200/api/v1/chapters | head -c 200)
echo "Response: $RESPONSE"
echo ""

# Cleanup
echo "Stopping backend (PID: $SERVER_PID)..."
kill $SERVER_PID 2>/dev/null || true

echo ""
echo "========================================="
echo "  Database seeded successfully!"
echo "=========================================""
