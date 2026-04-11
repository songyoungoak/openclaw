# openclaw upstream 동기화 가이드

openclaw는 `openclaw/openclaw` 원본 저장소를 fork한 커스텀 브랜치(`ollama_debug`)를 사용합니다.
이 문서는 upstream 최신 변경사항을 정기적으로 머지하는 절차와 이력을 기록합니다.

---

## 브랜치 구조

```
upstream/main  ← openclaw/openclaw 원본 (공식)
      ↓ (fast-forward)
origin/main    ← songyoungoak/openclaw fork의 main
      ↓ (merge)
ollama_debug   ← 커스텀 작업 브랜치 (TCG/ollama 추가 기능)
```

---

## 동기화 절차

```bash
# 1. openclaw 디렉토리로 이동
cd /Users/song/git-repo/tcg-ai-ecosystem/openclaw

# 2. upstream 최신 가져오기
git fetch upstream

# 3. origin/main → upstream/main fast-forward
git checkout main
git merge --ff-only upstream/main
git push origin main

# 4. ollama_debug에 main 머지
git checkout ollama_debug
git merge main --no-edit

# 5. 충돌이 있으면 아래 '충돌 해소 원칙' 참고 후 해소
# 6. 머지 커밋 후 push
git push origin ollama_debug
```

---

## 충돌 해소 원칙

| 파일/영역 | 원칙 | 이유 |
|-----------|------|------|
| `src/agents/ollama-stream.ts` | **HEAD 유지** | ollama 커스텀 구현. models-config.providers.ts에서 참조 중. upstream이 삭제해도 유지 |
| `src/agents/models-config.providers.ts` | **HEAD 유지** | ollama·TCG 커스텀 provider가 포함된 풀 구현 |
| `docker-setup.sh` | **HEAD 유지** | 풀 기능 스크립트. upstream은 단순 버전 |
| `Dockerfile.sandbox` | **HEAD 기반 + upstream 최적화 반영** | HEAD의 Node.js/Bun/pnpm 빌드 구조 유지, upstream의 apt BuildKit 캐시 적용 |
| `docker-compose.yml` | **upstream 방식 채택** | 토큰 하드코딩 금지. 환경변수 방식(`${VAR:-}`) 사용. HEAD의 추가 env var(CLAUDE_*) 보존 |
| `package.json` | **upstream 최신 버전 + HEAD 추가 패키지 보존** | 버전은 upstream 것이 최신. HEAD에서 추가한 패키지(execa 등)는 유지 |
| `pnpm-lock.yaml` | **upstream 채택** | 이후 `pnpm install`로 재생성 |

> **주의**: `docker-compose.yml`에 `OPENCLAW_GATEWAY_TOKEN`을 하드코딩하지 말 것. 반드시 `${OPENCLAW_GATEWAY_TOKEN:-}` 형태로 유지.

---

## 머지 이력

| 날짜 | upstream 기준 커밋 | 충돌 파일 수 | 비고 |
|------|--------------------|-------------|------|
| 2026-04-11 | `25c47231bb` (ci: shorten node shard names) | 7개 | 최초 문서화. docker-compose 하드코딩 토큰 제거 |
| (이전) | `c206c219e4` | - | 이전 머지 기록 (문서 없음) |

---

## 머지 후 확인사항

- [ ] `pnpm install` 실행 (pnpm-lock.yaml 변경 시)
- [ ] `docker-compose.yml`에 하드코딩 토큰 없는지 확인
- [ ] `src/agents/ollama-stream.ts` 파일 존재 확인
