#!/usr/bin/env bash

# 스크립트 실행 예상 결과 요약:
# 1. Openclaw 상태 디렉토리: OPENCLAW_STATE_DIR 환경 변수가 '/Users/song/.gemini/tmp/openclaw'로 설정됩니다.
#    Openclaw의 내부 임시 파일(초기 저장 스크린샷 포함)은 여기에 저장됩니다.
# 2. 웹 페이지 탐색: Openclaw는 브라우저에서 'https://www.naver.com'으로 이동합니다.
# 3. 스크린샷 및 스크롤 반복:
#    - 현재 뷰포트의 스크린샷을 찍습니다 (fullPage: false).
#    - Openclaw는 내부 미디어 디렉토리(예: '/Users/song/.gemini/tmp/openclaw/media/browser/uuid.png')에 스크린샷을 저장합니다.
#    - 'scroll_and_capture.mjs' 스크립트가 Openclaw의 JSON 응답을 파싱하여 저장된 스크린샷의 정확한 경로를 가져옵니다.
#    - 스크린샷을 Openclaw의 내부 임시 위치에서 최종 목적지인
#      '/Users/song/git-repo/tcg_card_db/captures/naver/naver_screenshot_X.png' (X는 1, 2, 3 등)로 이동합니다.
#    - 브라우저가 내부 높이의 80%만큼 아래로 스크롤합니다.
#    - 이 과정은 총 3번 반복되어, 초기 화면을 포함하여 총 4장의 스크린샷이 찍힙니다.
# 4. 최종 출력 위치: '/Users/song/git-repo/tcg_card_db/captures/naver/' 디렉토리에 4개의 PNG 이미지 파일이 저장됩니다.
# 5. 콘솔 로그: 스크립트 실행 과정 및 결과에 대한 다양한 한글 메시지가 콘솔에 출력됩니다.

# Set the Openclaw state directory to a temporary location
# This is where Openclaw will temporarily save its media files before they are moved by the mjs script
export OPENCLAW_STATE_DIR="/Users/song/.gemini/tmp/openclaw"

# Navigate to the openclaw project directory
cd /Users/song/git-repo/openclaw

# Run the Node.js script
node scroll_and_capture.mjs
