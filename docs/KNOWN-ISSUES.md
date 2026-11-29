# 알려진 문제

리포 이전(2026-11-29) 때 확인한 것들입니다. 해결하면 줄을 지우고 PR에 적어주세요.

## 빌드 / 타입

- **웹 클라이언트 타입 오류 15건** (`client-web/src/Game.ts`, 전부 TS2769)
  `callbacks.listen(instance, "필드", ...)` 호출이 `@colyseus/schema` 4.x 타입 정의와 맞지 않음 (`restore` 시그니처 불일치).
  실행·빌드에는 영향 없음. 이전엔 스키마 import 경로가 틀려서 가려져 있었음.
  CI에서는 경고로만 표시 (`continue-on-error`). → Phase 0에서 타입 래퍼로 정리.
- 서버(`@colyseus/schema` 4.0.19)와 웹 클라(4.0.17)의 스키마 라이브러리 버전이 다름. 웹 클라 tsconfig의 `paths`로 한쪽 사본을 보게 맞춰둠.
- **배포 빌드가 실행되지 않음** (재현함): `tsc` 출력(`dist/`)을 `node`로 실행하면 `ERR_MODULE_NOT_FOUND`로 죽고, PM2 설정은 없는 `build/index.js`를 가리킴. → [P0-D1](briefs/P0-D1-server-entry-and-deploy.md)
- **블록 모서리 NaN** (재현함): `Block.collideCircle`이 원 중심이 모서리와 정확히 같을 때 `NaN` 반환. → [P0-A3](briefs/P0-A3-single-damage-path.md)
- 전체 리뷰와 작업 지시서: [`review/2026-11-29-code-quality.md`](review/2026-11-29-code-quality.md), [`briefs/`](briefs/README.md)

## Unity 클라이언트

- 미니언·포탑을 그리지 않음 (스키마는 재생성 완료, 콜백·표현 미구현)
- 입력이 원본 데모 방식(WASD + 마우스 조준 + 좌클릭 사격)
- Unity 빌드는 CI에서 검사하지 않음 (GameCI는 Unity 라이선스 시크릿이 필요)

## 게임 로직 (Phase 1~2 대상)

- 플레이어 탄이 미니언에 맞지 않음
- 미니언이 시작 시 1회만 스폰 (웨이브 없음), 라인 끝에서 정지
- 포탑이 공격하지 않음
- 리스폰 위치가 라인 바로 옆 (본진 없음)
- 스키마에 4팀 잔재 (`teams` 4개, 색 4개), 실제 사용은 2팀

## 정리 대상 (Phase 0)

- `Tank*` 명칭, "Realtime Tanks Demo" 타이틀, "DESTROYED" 문구
- 탱크 데모 잔재 에셋: `client-web/public/models/pixelTank.fbx`, `T_pixelTank*.png`, `scripts/recolor-tank.mjs` (코드에서 미사용, 라이선스 출처 미확인)
- 픽업 아이템(수리/탄/쉴드)
