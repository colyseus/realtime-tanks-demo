# 작업 흐름 & 도구별 역할

원칙: **GitHub이 유일한 원본.** 채팅·메모에서 나온 결정은 이슈나 `docs/`에 옮겨야 존재하는 것으로 친다.

## 도구별 역할

| 도구 | 맡는 일 | 맡기지 않는 일 |
|---|---|---|
| **GitHub** | 코드·문서·이슈 원본. Projects 보드로 Phase 관리. Actions로 자동 검사 | — |
| **Claude (Claude Code / claude.ai 프로젝트)** | 주 개발자. 서버 게임 로직, 구조 설계, 리팩터링, 큰 기능. PR에서 `@claude`로 리뷰·수정 요청 | 동시에 같은 파일을 Codex와 작업 |
| **Codex** | 병렬 작업자. 범위가 명확한 이슈(데이터 입력, 테스트, 작은 버그). Claude PR 교차 리뷰 | 구조를 바꾸는 큰 작업 |
| **ChatGPT** | 기획 토론(세계관, 챔피언 컨셉, 밸런스), 이미지 생성(컨셉아트, 아이콘, UI 시안, 텍스처 초안) | 코드 원본 수정 |
| **Visual Studio** | Unity C# 디버깅 (브레이크포인트, Unity 연결) | — |
| **VS Code** | 서버 TypeScript 편집·디버깅 | — |
| **Unity (+ Unity MCP)** | 클라이언트, 연출, UI, 맵 아트. MCP로 AI가 씬·프리팹 조작 | 게임 판정 로직 (서버 몫) |
| **Blender** | 모델 수정, 리깅 보정, 맵 지형·구조물 | — |

## 기능 하나의 흐름

```
1. GitHub 이슈 작성 — 템플릿 "작업" 사용 (목표 / 담당 영역 / 완료 기준)
2. 담당 배정 — Claude 또는 Codex (같은 영역에 둘 다 배정 금지)
3. 브랜치 작업 — claude/<번호>-<요약> 또는 codex/<번호>-<요약>
4. PR 생성 — 템플릿 체크리스트 채움, CI 자동 실행
5. 교차 리뷰 — 작성하지 않은 쪽 AI가 리뷰
6. 플레이 테스트 — Cory가 직접 실행해서 완료 기준 확인
7. 머지 — master에 squash merge
```

## 문맥 공유

- 모든 AI가 같은 규칙을 읽도록: `AGENTS.md` (Codex가 읽음) ← `CLAUDE.md`가 불러옴.
- 기획 문서는 `docs/`가 원본. ChatGPT 프로젝트·Claude 프로젝트에는 같은 파일을 올리고, 바뀌면 같이 갱신.
- 밸런스 수치는 `shared/*.json`. ChatGPT와 수치 토론 → JSON만 고쳐서 PR.

## 연결 체크리스트

- [ ] `lanefall/init` 브랜치 푸시 & `master`에 머지
- [ ] claude.ai 프로젝트 동기화 소스를 이 리포로 교체
- [ ] Claude GitHub 앱 설치 (PR에서 `@claude` 사용)
- [ ] Codex에 이 리포 연결
- [ ] 브랜치 보호: `master` 직접 푸시 금지, CI 통과 필수
- [x] Unity 프로젝트 (`client-unity/`, 원본 데모 클라이언트, Colyseus SDK 포함)
- [ ] Unity Hub로 열어서 서버 접속 확인
- [ ] Unity MCP 연결
- [ ] Visual Studio를 Unity 외부 스크립트 편집기로 지정
