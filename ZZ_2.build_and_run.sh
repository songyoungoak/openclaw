#!/usr/bin/env bash
set -euo pipefail

PID_FILE="$HOME/.openclaw/gateway.pid"

# 실행 중인 openclaw gateway가 있다면 중지
if [ -f "$PID_FILE" ]; then
    PID_TO_KILL=$(cat "$PID_FILE")
    echo "==> 기존에 실행 중인 local openclaw gateway (PID: $PID_TO_KILL)를 중지합니다..."
    # kill -0 $PID_TO_KILL 은 프로세스가 존재하는지 확인만 합니다.
    if kill -0 "$PID_TO_KILL" &> /dev/null; then
        kill "$PID_TO_KILL"
        sleep 2
    else
        echo "PID 파일은 있지만, 해당 프로세스는 이미 종료되었습니다."
    fi
    rm -f "$PID_FILE"
else
    # PID 파일이 없는 경우를 대비한 안전 장치
    if pgrep -f "node openclaw.mjs gateway" &> /dev/null; then
        echo "==> PID 파일 없이 실행중인 프로세스를 발견하여 중지합니다..."
        pkill -f "node openclaw.mjs gateway"
        sleep 2
    fi
fi

echo "==> 전역으로 설치된 openclaw를 제거합니다 (충돌 방지)..."
npm uninstall -g openclaw || pnpm uninstall -g openclaw || echo "전역 openclaw가 설치되어 있지 않습니다. 계속합니다."

echo "==> pnpm으로 프로젝트 의존성을 설치합니다..."
pnpm install

echo "==> Playwright를 사용하여 브라우저 바이너리(Chromium)를 설치합니다..."
pnpm exec playwright-core install --with-deps chromium

echo "==> 프로젝트를 빌드합니다..."
pnpm build

echo "==> UI를 빌드합니다..."
pnpm ui:build

echo "==> 기본 설정 파일(openclaw.json)을 준비합니다 (항상 업데이트)..."
CONFIG_DIR="$HOME/.openclaw"
CONFIG_PATH="$CONFIG_DIR/openclaw.json"
CONFIG_COPY_SOURCE="openclaw.json.copy"

mkdir -p "$CONFIG_DIR"
cp -f "$CONFIG_COPY_SOURCE" "$CONFIG_PATH"
echo "성공: '$CONFIG_COPY_SOURCE'를 '$CONFIG_PATH'로 업데이트했습니다."
echo "기존 설정 파일이 있었다면 덮어쓰여졌습니다."
echo "필요에 따라 이 파일을 수정하여 openclaw를 설정할 수 있습니다."

echo "==> local openclaw gateway를 백그라운드에서 시작합니다..."
# 로그 파일을 저장할 디렉토리 생성
mkdir -p logs
# nohup을 사용하여 백그라운드에서 실행하고 로그를 파일에 저장
nohup node openclaw.mjs gateway --verbose > logs/gateway.log 2>&1 &

GATEWAY_PID=$!
echo "$GATEWAY_PID" > "$PID_FILE"
echo "openclaw gateway가 PID: $GATEWAY_PID 로 시작되었습니다."
echo "PID가 '$PID_FILE' 파일에 저장되었습니다."
echo "로그는 'logs/gateway.log' 파일에서 확인할 수 있습니다."
echo "tail -f logs/gateway.log 명령어로 실시간 로그를 확인하세요."
# tail -f logs/gateway.log  
