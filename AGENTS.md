# AGENTS.md — Lanefall 작업 규칙

이 파일은 이 리포에서 일하는 **모든 AI 에이전트(Claude, Codex, ChatGPT 등)와 사람**의 공통 규칙입니다.
`CLAUDE.md`는 이 파일을 그대로 불러옵니다. 규칙을 바꿀 땐 **이 파일만** 수정하세요.

## 프로젝트

- **Lanefall**: 3v3 · 1라인 · 10~15분 MOBA (롤 스타일 시스템, 세계관·명칭·비주얼은 자체 제작)
- 현재 단계와 다음 할 일: [`docs/PLAN.md`](docs/PLAN.md)
- 알려진 문제: [`docs/KNOWN-ISSUES.md`](docs/KNOWN-ISSUES.md)
- 도구별 역할과 작업 흐름: [`docs/WORKFLOW.md`](docs/WORKFLOW.md)

## 폴더 구조

| 경로 | 내용 | 기술 |
|---|---|---|
| `server/` | 게임 서버 (서버 권위형, 20Hz 시뮬레이션) | Colyseus 0.17, TypeScript |
| `client-unity/` | 본 클라이언트 (원본 데모 Unity 클라이언트에서 출발, 미니언·포탑 미구현) | Unity 6 (6000.3), Colyseus Unity SDK |
| `client-web/` | 기존 Three.js 클라이언트. **기능 추가 동결**, 디버그 뷰어·부하 테스트용 | Three.js, Vite |
| `shared/` | 서버·클라가 같이 쓰는 데이터 (밸런스 JSON, 맵 데이터 등) | JSON |
| `docs/` | 기획, 계획, 규칙, 에셋 출처 | Markdown |

## 명령어

```bash
# 서버
cd server && npm ci
npm run dev            # 개발 서버 (ws://localhost:2567)
npx tsc --noEmit       # 타입 체크 (CI 필수 통과)

# 웹 클라이언트 (디버그용)
cd client-web && npm ci
npm run dev            # http://localhost:5173
npm run build          # 빌드 (CI 필수 통과)

# 한 번에 실행 (macOS)
./start-game.command
```

## 핵심 원칙

1. **서버가 진실이다.** 게임 판정(데미지, 이동, 쿨다운, 골드)은 전부 서버에서 계산한다. 클라이언트는 입력을 보내고 상태를 그린다.
2. **수치는 코드에 박지 않는다.** 속도·사거리·데미지·쿨다운·스폰 위치는 `server/src/config/` 또는 `shared/*.json`에 둔다.
3. **스키마는 계약이다.** `server/src/schema/`를 바꾸면 PR 설명에 바뀐 필드를 적고, 같은 PR에서 C# 스키마를 재생성한다 (명령은 `client-unity/README.md`). CI가 검사한다.
4. **`client-web/`에는 새 기능을 넣지 않는다.** 서버 변경으로 깨진 부분 수리와 디버그 표시만 허용.
5. **롤의 고유 명칭·챔피언·아이템명·UI 디자인·에셋을 쓰지 않는다.** 상용 출시 전제.

## 협업 규칙 (AI 여러 개가 동시에 일할 때)

- **한 이슈 = 한 브랜치 = 한 PR.** 브랜치 이름: `claude/<이슈번호>-<요약>`, `codex/<이슈번호>-<요약>`, `cory/<요약>`
- **같은 영역을 두 에이전트에게 동시에 맡기지 않는다.** 이슈에 담당 영역(파일·폴더)을 적고, 다른 열린 PR이 건드리는 파일은 피한다.
- `master`에 직접 푸시하지 않는다. PR + CI 통과 + Cory의 플레이 테스트 후 머지.
- PR 설명에는 반드시: **무엇을 / 왜 / 어떻게 테스트했는지 / 이슈의 완료 기준 충족 여부**.
- 작업 중 내린 설계 결정은 `docs/`에 남긴다. 채팅에만 있는 결정은 없는 것으로 친다.

## 코드 스타일

- TypeScript `strict`. `any`는 피하고 불가피하면 이유를 주석으로.
- 파일 하나가 400줄을 넘기 시작하면 분리를 검토 (`BattleRoom.ts`는 Phase 0에서 `systems/`로 분할 예정).
- 커밋 메시지: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:` 접두어 + 한 줄 요약 (한국어·영어 모두 가능).
- 새 npm 패키지 추가 시 PR 설명에 이유를 적는다.

## 에셋

- 상용 사용 가능한 라이선스(CC0, 구매한 에셋 등)만 사용. 추가할 때마다 [`docs/ASSETS.md`](docs/ASSETS.md)에 출처와 라이선스를 기록.
- Unity 바이너리 에셋은 Git LFS로 관리 (`.gitattributes` 참고).

## 하지 말 것

- `node_modules/`, `dist/`, `build/`, Unity `Library/` 등 생성물 커밋
- 비밀값(API 키, 토큰, `.env`) 커밋
- 테스트 없이 밸런스 수치 대량 변경
- 다른 에이전트가 작업 중인 PR의 파일 수정
