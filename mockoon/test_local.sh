#!/bin/bash
set -e

# Cleanup previous runs safely
if command -v mockoon-cli &> /dev/null; then
    mockoon-cli stop all > /dev/null 2>&1 || true
fi

# Kill specific nc process if it's running (we will capture PID later, but for cleanup we can try pkill with full path if possible, or just rely on port)
# Using lsof or fuser to find process on port 3001 would be safer, but pkill nc is relatively safe in this isolated test env context,
# though better to be precise.
# For now, we'll just rely on start-up cleanup of the file.
rm -f output.txt

echo "Starting netcat listener..."
# Start nc. We use -k in docker but locally we might want to just listen once or use -k.
# -k keeps it running.
nc -l -k -p 3001 > output.txt &
NC_PID=$!

sleep 1

echo "Starting Mockoon..."
# Use yes to accept repair prompt if needed
yes | mockoon-cli start --data ./environment.json --port 3000 > mockoon_start.log 2>&1 &
MOCKOON_PID=$!

# Give mockoon time to start
sleep 5

echo "Triggering webhook..."
curl -v http://127.0.0.1:3000/trigger

# Wait for callback
sleep 3

echo "Checking output..."
if grep -q "success" output.txt; then
    echo "Test Passed: Callback received."
else
    echo "Test Failed: Callback not received."
    echo "--- output.txt content ---"
    cat output.txt
    echo "--------------------------"
    echo "--- mockoon log ---"
    cat mockoon_start.log
    echo "-------------------"
    # Cleanup failure
    mockoon-cli stop all > /dev/null 2>&1 || true
    kill $NC_PID 2>/dev/null || true
    exit 1
fi

# Cleanup success
mockoon-cli stop all > /dev/null 2>&1 || true
kill $NC_PID 2>/dev/null || true
rm -f output.txt mockoon_start.log
echo "Done."
