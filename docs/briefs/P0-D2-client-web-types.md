# [P0-D2] 웹 클라이언트 타입 오류 15건 정리

- 담당: Codex
- 선행: 없음
- 영역: `client-web/src/Game.ts`, `client-web/tsconfig.json`, `.github/workflows/ci.yml`의 `client-web` 잡, `docs/KNOWN-ISSUES.md`의 해당 항목
- 건드리지 말 것: `server/**`, 웹 클라의 다른 동작 (이 클라이언트는 기능 동결 상태. 수리만 허용)

## 목표

`cd client-web && npx tsc --noEmit`을 통과시키고, CI의 타입 검사를 경고가 아니라 **실패 조건**으로 바꾼다.

## 현재 상태

오류 15건 전부 `src/Game.ts`의 TS2769입니다. `callbacks.listen(tankState, "x", ...)`처럼 **스키마 인스턴스를 넘기는 `listen` 호출**이 `@colyseus/schema` 4.x 타입 정의와 맞지 않습니다(`restore` 시그니처 불일치). 실행과 빌드에는 영향이 없습니다.

## 하지 말 것

- `@ts-ignore`나 `as any`로 덮지 않는다. 덮어야 한다면 이유를 주석으로 남긴 **한 곳의 작은 헬퍼**에서만 한다.
- `@colyseus/sdk`나 `@colyseus/schema` 버전을 바꾸지 않는다. 바꿔야 해결된다면 멈추고 PR에 적는다.
- 게임 동작을 바꾸지 않는다.

## 스펙

1. 먼저 원인을 확인한다. `node_modules/@colyseus/schema`의 `Callbacks` 타입 정의에서 인스턴스용 `listen` 오버로드가 무엇을 요구하는지 보고, PR에 한 문단으로 적는다.
2. 해결 우선순위:
   1. SDK가 의도한 올바른 호출 방식이 있으면 그걸 쓴다.
   2. 없으면 `listenTo(instance, field, handler)` 같은 타입 안전한 헬퍼 하나를 만들고, 15곳을 그걸로 바꾼다.
3. CI `client-web` 잡에서 타입 검사 단계의 `continue-on-error: true`를 지운다.
4. `docs/KNOWN-ISSUES.md`에서 해당 항목을 지운다.

## 완료 기준

- [ ] `npx tsc --noEmit` 오류 0
- [ ] `npm run build` 성공, 빌드 결과물 크기 변화 ±1% 이내
- [ ] 서버 켜고 웹 클라로 접속해서 이동·체력바·사망·포탑 체력 표시가 그대로인지 확인
- [ ] CI에서 타입 검사가 실패 조건으로 동작

## 검증

```bash
cd server && npm ci
cd ../client-web && npm ci && npx tsc --noEmit && npm run build
```
