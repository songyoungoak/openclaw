#!/usr/bin/env bash
set -e

echo "Node.js 설치에 심각한 문제가 발견되어, 완전한 재설치를 시도합니다."
echo "이 과정은 Homebrew에서 Node.js를 완전히 제거하고 새로 설치합니다."
echo ""

echo "===== 1. 기존 Node.js 제거 ====="
brew uninstall node --force
echo ""

echo "===== 2. Homebrew 정리 ====="
brew cleanup
echo ""

echo "===== 3. Node.js 새로 설치 ====="
brew install node
echo ""

echo "===== 4. 설치 후 검증 ====="
echo "Node.js 모듈 디렉토리가 제대로 생성되었는지 확인합니다..."
NODE_LIB_PATH=$(brew --prefix node)/lib/node_modules
if [ -d "$NODE_LIB_PATH" ]; then
    echo "성공: 디렉토리를 찾았습니다: $NODE_LIB_PATH"
    ls -l "$NODE_LIB_PATH"
else
    echo "오류: Node.js 재설치 후에도 lib/node_modules 디렉토리를 찾을 수 없습니다."
    echo "Homebrew 자체에 문제가 있을 수 있습니다. Homebrew를 재설치해야 할 수도 있습니다."
    exit 1
fi

echo ""
echo "Node.js 재설치 및 검증이 완료되었습니다."
echo "이제 'ZZ_1.install_deps.sh'를 다시 실행해 보십시오."
