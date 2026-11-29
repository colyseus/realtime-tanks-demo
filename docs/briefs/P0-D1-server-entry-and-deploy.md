# [P0-D1] 서버 진입점·배포 빌드 정리

- 담당: Codex
- 선행: 없음
- 영역: `server/src/index.ts`, `server/tsconfig.json`, `server/package.json`(scripts·type), `server/ecosystem.config.cjs`, 필요하면 `server/src/**`의 **상대 import 경로만**, `.github/workflows/ci.yml`의 `server` 잡, `README.md`의 실행 안내
- 건드리지 말 것: 게임 로직, `client-*`

## 목표

1. 개발용 화면(playground, monitor)이 운영 환경에서 열리지 않게 한다.
2. 배포용 빌드가 실제로 실행되게 한다.

## 현재 상태 (2026-11-29 재현)

- `index.ts`가 `/`에 playground, `/monitor`에 monitor를 조건 없이 붙인다.
- `npx tsc` 결과(`dist/`)를 `node dist/index.js`로 실행하면 바로 죽는다: `ERR_MODULE_NOT_FOUND: Cannot find module '.../dist/rooms/BattleRoom'`. ESM으로 출력되는데 상대 import에 확장자가 없기 때문이다.
- `ecosystem.config.cjs`(PM2)는 `build/index.js`를 실행하는데, `tsconfig.json`의 출력 폴더는 `dist/`다.
- `import { ..., Server } from "colyseus"`의 `Server`는 쓰이지 않는다.

## 하지 말 것

- Colyseus 버전을 올리지 않는다(0.17 유지).
- 개발 실행 방식(`npm run dev`, `start-game.command`의 `node --import tsx src/index.ts`)을 깨지 않는다.

## 스펙

1. playground와 monitor는 환경 변수 `LANEFALL_DEV_TOOLS=1`일 때만 붙인다. `npm run dev`와 `start-game.command`는 이 값을 켜고 실행한다.
2. 빌드 출력 폴더를 `build/`로 통일한다(PM2 설정과 맞춤).
3. 출력된 ESM이 Node에서 실행되게 한다. **기본 방식**: `tsconfig`를 `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`로 바꾸고, 상대 import에 `.js` 확장자를 붙이고, `package.json`에 `"type": "module"`을 넣는다. `ecosystem.config.cjs`는 `.cjs`라서 영향 없다.
4. `npm run start:prod` = `node build/index.js` 스크립트를 추가한다.
5. 상태 확인용 `GET /health` → 200 `ok`를 추가한다(개발용 화면과 무관하게 항상 켜짐). 배포 환경의 헬스 체크와 CI가 이걸 쓴다.
6. 쓰지 않는 `Server` import를 지우고, 시작 로그 문구를 `Lanefall server listening on ...`으로 바꾼다.
7. CI `server` 잡에 "빌드 후 실제 실행" 검사를 추가한다: `npm run build`, 백그라운드로 `node build/index.js` 실행, `curl localhost:2567/health`가 200을 받을 때까지 최대 15초 대기, 프로세스 종료.

## 완료 기준

- [ ] `npm run build && node build/index.js` → `curl localhost:2567/health`가 200
- [ ] `LANEFALL_DEV_TOOLS` 없이 실행하면 `/monitor`가 404, 켜면 열림
- [ ] `npm run dev`, `npm run loadtest`, `./start-game.command` 기존처럼 동작
- [ ] A0 테스트가 있으면 통과
- [ ] CI에 실행 검사 추가, 통과

## 검증

```bash
cd server && npm run build && (node build/index.js & sleep 4; curl -s localhost:2567/health; curl -s -o /dev/null -w "%{http_code}\n" localhost:2567/monitor; kill %1)
LANEFALL_DEV_TOOLS=1 npm run dev
```

## 열린 질문

- 운영에서 monitor가 필요해지면: **기본값** — 지금은 끈다. 필요할 때 인증을 붙이는 별도 이슈로.
