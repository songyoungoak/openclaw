#!/usr/bin/env bash
set -e

echo "===== 1. Node.js 설치 경로 확인 ====="
brew --prefix node
echo ""

echo "===== 2. Node.js 모듈 디렉토리 내용 확인 ====="
# Check if the directory exists before listing
NODE_LIB_PATH=$(brew --prefix node)/lib/node_modules
if [ -d "$NODE_LIB_PATH" ]; then
    ls -l "$NODE_LIB_PATH"
else
    echo "디렉토리를 찾을 수 없습니다: $NODE_LIB_PATH"
fi
echo ""

echo "===== 3. 'corepack.js' 파일 직접 검색 ====="
# Suppress "Permission denied" errors for clarity, but search everywhere under the prefix
find $(brew --prefix node) -name "corepack.js" -type f 2>/dev/null || echo "'corepack.js' 파일을 찾지 못했습니다."
echo ""

echo "===== 진단 완료 ====="
