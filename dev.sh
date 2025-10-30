#!/bin/bash

# Trap to kill all background processes on exit
trap 'kill $(jobs -p) 2>/dev/null' EXIT SIGINT SIGTERM

# Start backend
echo "Starting backend..."
cd backend && [ -f .env ] && export $(cat .env | xargs) && bun run dev &
BACKEND_PID=$!

# Start frontend
echo "Starting frontend..."
cd frontend && bun run dev &
FRONTEND_PID=$!

# Wait for both processes
wait
