#!/bin/bash


# 실행 방법:
# 
# 
#    1. 터미널 열기: 프로젝트 루트 디렉토리(/Users/song/git-repo/openclaw)에서 터미널을 엽니다.
# 
#    2. 실행 명령어 입력: 다음 명령어를 터미널에 입력하고 Enter 키를 누릅니다.
#    1     bash batch/crawl_pokemon_db.sh
# 
#   중요 사항:
# 
# 
#    * 페이지 수 제한: 현재 batch/crawl_pokemon_db.mjs 파일은 TOTAL_PAGES가 1로 설정되어 있습니다. 이는 스크립트가
#      1페이지만 크롤링하고 종료됨을 의미합니다. (이전 대화에서 사용자가 1페이지, 그리고 2페이지까지만 테스트하고
#      싶다고 언급하셨기에 제가 임시로 TOTAL_PAGES를 1로 변경했었습니다.)
#    * 2페이지까지 테스트를 원하시면: batch/crawl_pokemon_db.mjs 파일을 열어 const TOTAL_PAGES = 1; 부분을 const
#      TOTAL_PAGES = 2; 로 변경한 후 다시 실행하시면 됩니다.
#    * 전체 페이지 크롤링: 전체 439페이지를 크롤링하려면 const TOTAL_PAGES = 439;로 다시 변경해야 합니다.
#    * openclaw 환경: 스크립트가 openclaw CLI 도구를 사용하므로, openclaw가 제대로 설정되어 있고 실행 가능한 상태여야
#      합니다.

export OPENCLAW_STATE_DIR="/Users/song/.gemini/tmp/openclaw"

echo "=================================================="
echo "[시작] 포켓몬 카드 DB 구축 대규모 크롤링 (1~439 페이지)"
echo "=================================================="

# Node.js 스크립트 실행
# 실행 시 ./crawl_pokemon_db.sh --overwrite 형태로 실행하면 덮어쓰기 모드 작동
# 옵션이 없으면 기본적으로 이미 다운받은 카드는 '스킵(Skip)' 합니다.
node /Users/song/git-repo/openclaw/batch/crawl_pokemon_db.mjs $1

echo "=================================================="
echo "[종료] 크롤링 작업 완료"
echo "=================================================="
