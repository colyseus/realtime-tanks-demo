# Lanefall

3v3 · 1라인 MOBA. 서버 권위형 실시간 대전 (Colyseus) + Unity 클라이언트.

> 현재 상태: **Phase 0 (정리 & 기반)** — 기존 탱크 데모 기반 프로토타입을 MOBA 구조로 전환 중.
> 전체 계획은 [`docs/PLAN.md`](docs/PLAN.md).

## 빠른 실행 (macOS)

```bash
./start-game.command
```

Node.js 24가 필요합니다. 처음 실행하면 패키지를 설치하고 웹 클라이언트를 빌드한 뒤 브라우저를 엽니다.

## 직접 실행

```bash
# 터미널 1 — 서버
cd server && npm ci && npm run dev

# 터미널 2 — 웹 클라이언트 (디버그용)
cd client-web && npm ci && npm run dev
```

## 구조

```
server/         게임 서버 (Colyseus, TypeScript)
client-unity/   Unity 6 클라이언트 (본 클라이언트)
client-web/     Three.js 클라이언트 (동결, 디버그용)
shared/         공용 데이터 (밸런스, 맵)
docs/           계획, 작업 흐름, 알려진 문제, 에셋 출처
AGENTS.md       AI·사람 공통 작업 규칙 (CLAUDE.md가 불러옴)
```

## 작업 방식

AI 에이전트 여러 개(Claude, Codex)와 같이 개발합니다. 규칙은 [`AGENTS.md`](AGENTS.md), 도구별 역할은 [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## 라이선스

- 이 리포는 Colyseus "Realtime Tanks" 데모(MIT)의 포크입니다. 쓰지 않는 엔진 데모(Godot, Defold 등)는 지웠고, 커밋 기록에는 남아 있습니다. 원본 고지: [`docs/licenses/realtime-tanks-demo.MIT.txt`](docs/licenses/realtime-tanks-demo.MIT.txt)
- 이 프로젝트 자체의 라이선스는 아직 정하지 않았습니다 (비공개 리포).
- 에셋 출처: [`docs/ASSETS.md`](docs/ASSETS.md)
