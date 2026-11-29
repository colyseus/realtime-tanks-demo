#!/bin/bash
set -e

game_dir="$(cd -- "$(dirname -- "$0")" && pwd)"
game_url="http://127.0.0.1:5173/"

if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  printf '%s\n' 'Node.js 24와 npm을 설치한 뒤 이 명령을 다시 실행하세요.' >&2
  exit 1
fi

if [[ ! -x "$game_dir/server/node_modules/.bin/tsx" ]]; then
  printf '%s\n' '게임 서버에 필요한 패키지를 설치하는 중입니다.'
  npm --prefix "$game_dir/server" ci --no-audit --no-fund
fi

if [[ ! -x "$game_dir/client-web/node_modules/.bin/vite" ]]; then
  printf '%s\n' '웹 미리보기에 필요한 패키지를 설치하는 중입니다.'
  npm --prefix "$game_dir/client-web" ci --no-audit --no-fund
fi

if [[ ! -f "$game_dir/client-web/dist/index.html" ]]; then
  printf '%s\n' '웹 클라이언트를 빌드하는 중입니다.'
  npm --prefix "$game_dir/client-web" run build
fi

start_server() {
  cd -- "$game_dir/server"
  exec env PORT=2567 node --import tsx src/index.ts
}

start_preview() {
  cd -- "$game_dir/client-web"
  exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5173 --strictPort
}

cleanup() {
  kill "$server_pid" "$preview_pid" 2>/dev/null || true
  wait "$server_pid" "$preview_pid" 2>/dev/null || true
}

start_server &
server_pid=$!
start_preview &
preview_pid=$!
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

for attempt in {1..20}; do
  if ! kill -0 "$server_pid" "$preview_pid" 2>/dev/null; then
    printf '%s\n' '게임을 시작하지 못했습니다. 위의 오류를 확인하세요.' >&2
    exit 1
  fi
  if curl -fsS --max-time 1 "$game_url" >/dev/null 2>&1 &&
     curl -fsS --max-time 1 http://127.0.0.1:2567/ >/dev/null 2>&1; then
    printf '게임 주소 %s\n게임을 하는 동안 이 창을 열어두세요.\n' "$game_url"
    if [[ "$(uname -s)" == Darwin ]]; then
      open -a 'Google Chrome' "$game_url" 2>/dev/null || open "$game_url" || true
    fi
    wait "$preview_pid"
    exit
  fi
  sleep 1
done

printf '%s\n' '게임 접속 확인 시간이 초과됐습니다. 위의 오류를 확인하세요.' >&2
exit 1
