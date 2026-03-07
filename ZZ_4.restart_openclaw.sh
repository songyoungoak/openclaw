#!/usr/bin/env bash
set -euo pipefail

echo "==> local openclaw gateway를 재시작합니다..."

# 현재 스크립트의 디렉토리 경로를 기준으로 stop 스크립트 실행
SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" &> /dev/null && pwd)
"$SCRIPT_DIR/ZZ_3.stop_openclaw.sh"

sleep 2 # 프로세스가 완전히 종료될 시간을 줍니다.

echo "==> local openclaw gateway를 다시 시작합니다..."

PID_FILE="$HOME/.openclaw/gateway.pid"
mkdir -p logs
nohup node openclaw.mjs gateway --verbose > logs/gateway.log 2>&1 &

GATEWAY_PID=$!
echo "$GATEWAY_PID" > "$PID_FILE"
echo "openclaw gateway가 PID: $GATEWAY_PID 로 재시작되었습니다."
echo "PID가 '$PID_FILE' 파일에 저장되었습니다."
echo "로그는 'logs/gateway.log' 파일에서 확인할 수 있습니다."
