
# docker compose logs -f openclaw-gateway

# docker compose run --rm openclaw-cli health --token "$(grep OPENCLAW_GATEWAY_TOKEN .env | cut -d '='
     -f2)"

# docker compose logs -f openclaw-gateway

# 설정파일 강제로 지정
COPY --chown=sandbox:sandbox openclaw.json.copy /home/sandbox/.openclaw/openclaw.json
