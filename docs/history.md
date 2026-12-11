# Stove 플레이크 도우미 변경 이력 (History)

## [v1.3.0] - 2026-12-11

### ✨ 신규 기능 (New Features)
- **'데일리 미션 참가하기' 기능 및 탭 UI 추가 (`https://reward.onstove.com/ko`)**:
  - 팝업 UI를 **`럭키 캡슐 뽑기`** 탭과 **`데일리 미션 참가하기`** 탭으로 구분하고, 현재 접속한 URL(`/ko/event` 또는 `/ko`)에 따라 해당 탭이 자동으로 선택되도록 개선했습니다.
  - 데일리 미션 페이지(`https://reward.onstove.com/ko`)에서 클릭할 `'미션하기'` 버튼 개수(기본 6개, 변경 가능)를 입력하고 **[미션시작]** 버튼을 누르면 목록 상단부터 설정한 개수만큼 1초 간격으로 순차 클릭합니다.
  - 미션 진행 중 우측 상단 실시간 진행 뱃지 표시 및 **[중단]** 버튼 / `Esc` 키 즉시 중단 기능을 지원합니다.
  - 다른 기능 탭을 선택했을 때 대상 페이지로 바로 이동할 수 있는 페이지 이동 버튼을 추가했습니다.
- **대상 사이트 활성화 범위 확장 (`background.js`)**:
  - 기존 `/ko/event`에 더해 `/ko` 데일리 미션 페이지에서도 툴바 아이콘이 컬러로 활성화되도록 `pathname` 기반 URL 판별 로직을 적용했습니다.

### 🎨 명칭 통합 (Branding)
- 두 가지 기능(럭키 캡슐 뽑기, 데일리 미션 참가하기)을 포괄하도록 확장 프로그램 명칭 및 팝업 상단 타이틀을 **`Stove 플레이크 도우미`**로 통합했습니다.

### ⚙️ 설정 및 패키징 (Configuration & Build)
- `app/manifest.json`: 버전 `1.3.0` 상향, 프로그램 명칭 및 설명 문구 갱신.
- `v1.3.0` 정식 릴리스 압축 파일(`stove-flake-helper-extension-v1.3.0.zip`) 빌드 및 배포.

---

## [v1.2.0] - 2026-11-23

### 🎨 명칭 및 UI/UX 문구 개선 (Refactoring & Terminology)
- **'자동' 관련 부정적 어조 완화 및 친화적 명칭 개편**:
  - 확장 프로그램 공식 명칭을 **Stove 럭키 캡슐 '한번 더' 뽑기 도우미**로 개편했습니다.
  - 팝업 UI 타이틀, 메인 헤더(`Stove 럭키 캡슐 도우미`), 실행 버튼(`'한번 더' 뽑기 시작`) 및 상태 안내 메시지를 도우미 성격에 맞게 정돈했습니다.
- **사용자 가이드 및 안내 문구 정제**:
  - `README.md` 전반의 '자동' 표현을 완화하고, 캡슐 뽑기 및 '한번 더' 뽑기 종료 조건 가이드를 정제했습니다.

### ⚙️ 설정 및 패키징 (Configuration & Build)
- `app/manifest.json`: 버전 1.2.0 상향 및 설명 문구 갱신.
- `v1.2.0` 정식 릴리스 압축 파일(`stove-flake-helper-extension-v1.2.0.zip`) 빌드 및 배포.

---

## [v1.1.0] - 2026-11-22

### ✨ 신규 기능 (New Features)
- **대상 사이트 외 아이콘 비활성화 지원**:
  - 확장 프로그램이 동작하는 대상 사이트(`https://reward.onstove.com/ko/event`)에 접속해 있을 때만 파란색 컬러 아이콘으로 활성화됩니다.
  - 그 외의 모든 사이트(예: 유튜브, 포털 등)에서는 툴바 아이콘이 회색조(Grayscale)로 비활성화(`chrome.action.disable`)되며, 툴팁에 비활성화 상태가 안내됩니다.
- **백그라운드 서비스 워커 (`background.js`) 도입**:
  - Chrome Manifest V3 기반의 백그라운드 서비스 워커를 추가하여 탭 URL 변경(`chrome.tabs.onUpdated`) 및 탭 전환(`chrome.tabs.onActivated`)을 실시간 감지하고 아이콘 상태를 즉각 동적 전환합니다.
- **비활성화 전용 회색조 아이콘 세트 추가**:
  - `app/icons/icon16_disabled.png` (16x16)
  - `app/icons/icon48_disabled.png` (48x48)
  - `app/icons/icon128_disabled.png` (128x128)

### 📚 문서 및 시각 자료 개선 (Documentation)
- **실제 사용 시연 영상 추가**:
  - 럭키 캡슐 '한번 더' 뽑기 및 결과 대화창의 클릭 과정을 담은 실제 시연 영상(`docs/videos/how-to-use-stove-flake-helper-extension.mp4`, 20초)과 고화질 대표 썸네일(`docs/images/03_video_preview.png`)을 [README.md](../README.md)에 반영했습니다.
- **새 창 열기 안내 문구 정제**:
  - 브라우저 표준에 맞추어 모든 이미지 및 동영상 원본 링크의 새 창 열기 안내 문구를 **`Ctrl + Shift + 클릭`**으로 통일했습니다.
- **변경 이력 문서 생성**:
  - 버전별 릴리스 내역을 체계적으로 관리할 수 있도록 `docs/history.md`를 신규 생성했습니다.

### ⚙️ 설정 및 패키징 (Configuration & Build)
- `app/manifest.json`: 버전 1.1.0 갱신, `background.service_worker` 및 `tabs` 권한 추가.
- `v1.1.0` 정식 릴리스 압축 파일(`stove-flake-helper-extension-v1.1.0.zip`) 빌드 및 배포.

---

## [v1.0.0] - 2026-11-22

### 🎉 최초 릴리스 (Initial Release)
- **Stove 럭키 캡슐 '한번 더' 뽑기 확장 프로그램 최초 출시**:
  - 스토브 리워드 이벤트 페이지([https://reward.onstove.com/ko/event](https://reward.onstove.com/ko/event)) 지원.
  - 100 플레이크 및 1,000 플레이크 선택 뽑기 지원.
  - 오늘 남은 한도 계산 및 `'한번 더'` 반복 뽑기 횟수 입력 지원.
  - MutationObserver 기반 결과 대화창 감지 및 안전한 이벤트 트리거 제어.
  - 웹페이지 우측 상단 실시간 진행 상태 뱃지(`[진행 중] N / M회...`) 표시.
  - 대화창 [닫기], 키보드 `Esc`, 팝업 [중단] 등 3중 즉시 안전 중단 기능 탑재.
  - 경량 패키징 자동화 스크립트(`scripts/build-dist.ps1`) 및 README 사용자 가이드 제공.
