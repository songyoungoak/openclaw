#!/usr/bin/env bash
set -euo pipefail

# Homebrew 설치 여부 확인
if ! command -v brew &> /dev/null; then
    echo "Homebrew가 설치되어 있지 않습니다. https://brew.sh/index_ko 에서 설치를 진행해주세요."
    exit 1
fi

echo "==> Homebrew를 사용하여 필수 패키지 설치 중..."
brew install node

# Node.js 버전 확인 (22 이상)
echo "==> Node.js 버전 확인 중..."
major_version=$(node -v | cut -d. -f1 | tr -d 'v')

if [[ "$major_version" -lt 22 ]]; then
    echo "경고: openclaw는 Node.js v22 이상을 필요로 합니다. 현재 버전: v$major_version"
    echo "node 업그레이드를 시도합니다: brew upgrade node"
    brew upgrade node
    major_version=$(node -v | cut -d. -f1 | tr -d 'v')
    if [[ "$major_version" -lt 22 ]]; then
        echo "오류: Node.js v22 이상으로 업그레이드하지 못했습니다. 수동으로 설치해주세요."
        exit 1
    fi
fi
echo "Node.js 버전: $(node -v) (요구사항 충족)"

echo "==> corepack을 강제로 전역 설치하여 문제를 해결합니다..."
npm install -g corepack

echo "==> corepack을 사용하여 pnpm 활성화 중..."
corepack enable
corepack prepare pnpm@latest --activate

echo "==> npm을 사용하여 bun 설치 중..."
npm install -g bun

echo "==> 필수 콤포넌트 설치 완료!"
echo "이제 'build_and_run.sh' 스크립트를 실행하여 프로젝트를 빌드하고 실행하세요."
