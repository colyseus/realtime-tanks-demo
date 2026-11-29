# [P0-B1] 맵 데이터 원본 하나로

- 담당: Codex
- 선행: P0-A1 머지(서버 맵이 `server/src/config/map.ts`로 옮겨져 있어야 함), P0-C1 머지(Unity 맵 생성이 `LevelView`로 분리돼 있어야 함)
- 영역: `shared/maps/**`, `scripts/sync-shared.mjs`(새로), `server/src/config/map.ts`, `client-web/src/MapRenderer.ts`, `client-unity/Assets/Resources/Maps/**`, `client-unity/Assets/Scripts/`의 `LevelView`(C1이 만든 파일), `.github/workflows/ci.yml`
- 건드리지 말 것: 게임 로직, 맵 내용(좌표값)

## 목표

같은 맵 숫자 40줄이 세 곳(서버, 웹 클라, Unity)에 따로 복사돼 있다. **`shared/maps/arena-01.json` 하나를 원본**으로 만들고, 세 곳 모두 이 파일에서 읽게 한다.

## 하지 말 것

- 좌표를 바꾸지 않는다. 옮기기만 한다.
- 맵 에디터나 범용 로더를 만들지 않는다.

## 스펙

1. `shared/maps/arena-01.json` 형식 (Unity `JsonUtility`가 2차원 배열을 못 읽으므로 객체 배열을 쓴다)
   ```json
   {
     "id": "arena-01",
     "width": 48, "height": 48,
     "blocks": [ { "x": 13.5, "y": 2, "w": 1, "h": 4 } ],
     "lane": { "y": 15.5, "left": 13.5, "right": 43.5 },
     "turrets": [ { "team": 0, "x": 13 }, { "team": 1, "x": 44.6 } ],
     "minionSpawns": [ { "team": 0, "x": 16.5, "direction": 1 }, { "team": 1, "x": 40.5, "direction": -1 } ],
     "pickables": [ { "x": 23.5, "y": 9.5, "type": "repair", "delay": 5000 } ]
   }
   ```
2. **서버**: `config/map.ts`가 이 JSON을 읽고, 시작할 때 한 번 형식을 검사한다(필드 누락·숫자 아님이면 시작 실패). 나머지 코드는 지금처럼 `config/map.ts`의 export만 쓴다.
3. **웹 클라**: `MapRenderer.ts`가 Vite JSON import로 같은 파일을 읽는다.
4. **Unity**: `scripts/sync-shared.mjs`가 `shared/maps/*.json`을 `client-unity/Assets/Resources/Maps/`로 복사한다. `LevelView`는 `Resources.Load<TextAsset>("Maps/arena-01")` + `JsonUtility`로 읽는다. 복사본에는 `.meta`가 필요하니 Unity에서 한 번 열고 같이 커밋한다.
5. **CI**: `node scripts/sync-shared.mjs` 실행 후 `git diff --exit-code client-unity/Assets/Resources/Maps`. 원본만 고치고 동기화를 빼먹으면 실패한다.

## 완료 기준

- [ ] `grep -rn "13.5, 2, 1, 4\|13.5f,2f,1f,4f" server client-web/src client-unity/Assets/Scripts` 결과 없음
- [ ] JSON의 블록 40개가 기존 `LEVEL`과 순서·값까지 같음 (변환 스크립트 결과를 PR에 첨부)
- [ ] A0 테스트 통과
- [ ] 웹 클라와 Unity 둘 다 맵이 전과 똑같이 보임 (스크린샷 각 1장)
- [ ] CI 동기화 검사 동작

## 검증

```bash
node scripts/sync-shared.mjs && git status --short client-unity/Assets/Resources/Maps
cd server && npm test
```
