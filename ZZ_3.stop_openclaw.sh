#!/usr/bin/env bash
set -euo pipefail

PID_FILE="$HOME/.openclaw/gateway.pid"

echo "==> local openclaw gateway 중지를 시도합니다..."

if [ -f "$PID_FILE" ]; then
    PID_TO_KILL=$(cat "$PID_FILE")
    echo "PID 파일에서 PID($PID_TO_KILL)를 확인했습니다."
    # kill -0 $PID_TO_KILL 은 프로세스가 존재하는지 확인만 합니다.
    if kill -0 "$PID_TO_KILL" &> /dev/null; then
        echo "프로세스(PID: $PID_TO_KILL)를 종료합니다."
        kill "$PID_TO_KILL"
        rm -f "$PID_FILE"
        echo "openclaw gateway가 성공적으로 중지되었습니다."
    else
        echo "PID 파일은 있지만, 해당 프로세스는 이미 종료되었습니다. PID 파일을 삭제합니다."
        rm -f "$PID_FILE"
    fi
else
    echo "실행 중인 local openclaw gateway를 찾을 수 없습니다 (PID 파일 없음)."
fi
