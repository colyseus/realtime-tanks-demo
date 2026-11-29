# client-unity — Unity 클라이언트

![Screenshot](screenshot.webp)

Colyseus "Realtime Tanks" 데모의 Unity 클라이언트에서 출발한 **Unity 6 (6000.3.6f1)** 프로젝트입니다.
앞으로 Lanefall의 본 클라이언트가 됩니다. 지금은 탱크·총알·아이템만 그리고, 미니언·포탑은 아직 그리지 않습니다.

## 여는 법

1. 이 컴퓨터에서 한 번: `git lfs install`
2. Unity Hub → **Add project from disk** → 이 폴더(`client-unity/`) 선택
   - 에디터 버전 `6000.3.6f1`이 없으면 Hub가 설치를 제안합니다. 같은 6000.3.x 버전이면 대부분 그대로 열립니다.
3. Colyseus Unity SDK는 `Packages/manifest.json`에 이미 들어 있어서 처음 열 때 자동으로 받아집니다.
4. `Assets/Main.unity` 씬을 열고 Play. 서버(`server/`)가 `ws://localhost:2567`에서 돌고 있어야 합니다.

## 처음 한 번 설정 확인

- Edit → Project Settings → Editor → **Version Control: Visible Meta Files**, **Asset Serialization: Force Text**
- Edit → Preferences → External Tools → **External Script Editor: Visual Studio**
- 새로 생성된 스키마 파일(`MinionState.cs`, `TurretState.cs`)은 `.meta`가 아직 없습니다. Unity가 열 때 만들어 주니 그 `.meta`도 같이 커밋해 주세요.

## 서버 스키마가 바뀌면

C# 스키마 클래스는 서버 TypeScript 정의에서 자동 생성합니다. **직접 고치지 마세요.**

```bash
cd server
npx schema-codegen src/schema/BattleState.ts --csharp --output ../client-unity/Assets/Scripts/Schema/
```

CI가 이 결과와 커밋된 파일을 비교해서, 재생성을 빼먹으면 실패합니다.

## 구조

| 파일 | 역할 |
|---|---|
| `Assets/Scripts/GameManager.cs` | 접속, 상태 콜백, 입력, 카메라, HUD |
| `Assets/Scripts/TankEntity.cs` | 플레이어 표현 (보간, 체력바) |
| `Assets/Scripts/Schema/*.cs` | 서버 스키마 자동 생성 파일 |
| `Assets/Main.unity` | 메인 씬 |

## 다음 할 일

- 미니언·포탑 렌더링 (`minions`, `turrets` 콜백)
- 입력을 우클릭 이동 + 타겟 평타 방식으로 교체 (Phase 1)
- 탱크 → 챔피언 모델 교체 (KayKit 캐릭터)
