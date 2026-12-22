# pm-workspace

게임 개발 프로젝트 **Workspace** 사이트: https://darudari.github.io/pm-workspace/

| 탭 | 내용 |
|---|---|
| 오피스 | 3D 오피스. 로봇 = 프로젝트 멤버, 사업PM될래용 = 관리자 |
| 일정 관리 | 다음 일정, 멤버 현황, 일감 일정표 (`?tab=study`) |
| 시장 조사 | Steam 디펜스 게임 찾기·정렬 (`?tab=market`). 비교 박스는 다른 곳에 쓰려고 꺼 둠 (`memarket.js`의 `COMPARE`) |
| 밸런스 | 타워·적·맵 수치로 몇 웨이브에서 막히는지 계산 (`?tab=balance`) |
| 플레이테스트 | 프로토타입 열기(`melab.js`의 `PROTOTYPE_URL`), 의견을 디스코드용 글로 복사 (`?tab=play`) |
| 점검 | 관리자가 손볼 것만: 마감 지남, 시작 전, 담당·날짜 빈칸, 일감 없는 멤버, 자동화 상태 (`?tab=check`) |
| 공지 | 디스코드에 붙여 넣을 글 자동 작성 (`?tab=notice`) |
| 리포트 | 이번 주 완료·마감 지남·멤버별 진행 (`?tab=report`) |
| (게임 · 장르 비교 · 순위 변동) | 지금은 꺼 둠. `me.js`의 `GAME_TABS`를 `true`로 하면 다시 보임 |

- 2026-12-21, 포트폴리오 사이트(`tfd-pm-workspace`, 업데이트 판단 AI)에서 Workspace만 떼어 옮겼어요. 예전 주소의 `#me` 링크는 이 사이트로 자동으로 넘어와요.
- **화면 코드는 이 저장소**에 있어요: `index.html`, `me.js`, `meoffice.js`, `mestudy.js`, `meproj.js`(점검·공지·리포트), `memarket.js`(시장 조사), `melab.js`(밸런스·플레이테스트), `me.css`, `meoffice.css`, `mestudy.css`, `meproj.css` (`style.css`는 공통 변수용, `vendor/`는 three.js).
- **데이터는 `tfd-pm-workspace`의 자동 수집**이 그대로 만들어요. 이 사이트는 `index.html`의 `window.WS_DATA` 주소에서 읽어 와요.
  - `steam_games.json`: 3시간마다 Steam·YouTube 공개 수치
  - `study.json`, `study_schedule.json`: 관리 시트 → Apps Script → `pm-meetings` → 공개용 칸만 복사
- 오피스 입력창은 일정·일감·회의·멤버 질문에만 답해요. Steam 게임 분석과 데모는 꺼 둠 (`meoffice.js`의 `STEAM_TASK`). 그래서 지금은 `steam_games.json`을 불러오지 않아요.
- **시장 조사 데이터**는 이 저장소가 직접 모아요: `scripts/defense_games.py` → `data/defense_games.json` (GitHub Actions `defense_games.yml`, 하루 한 번, 공개 Steam 수치만).
- 운영 비용 0: GitHub Pages와 공개 저장소 무료 GitHub Actions만 써요. AI 호출 없음.
