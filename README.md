# Stove 플레이크 도우미 (Chrome Extension)

스토브 리워드([https://reward.onstove.com](https://reward.onstove.com))에서 **럭키 캡슐 '한번 더' 뽑기**와 **데일리 미션 참가하기**를 탭으로 구분하여 안전하게 도와주는 크롬 확장 프로그램입니다.

- **럭키 캡슐 뽑기** (`https://reward.onstove.com/ko/event`): 100 / 1,000 플레이크 뽑기 및 결과 대화창의 **'한번 더'** 클릭 지원
- **데일리 미션 참가하기** (`https://reward.onstove.com/ko`): 데일리 미션 목록 상단의 **'미션하기'** 버튼을 설정한 개수(기본 6개)만큼 1초 간격으로 순차 클릭 지원

---

## 1. 설치 방법 (개발자 모드 로드)

### 1단계: 프로그램 다운로드
1. 아래 링크를 클릭하여 최신 버전의 확장 프로그램 압축 파일을 다운로드합니다:
   - <a href="https://github.com/parkjunhong/stove-flake-helper-extension/releases/latest/download/stove-flake-helper-extension-v1.4.0.zip"><b>📦 [원클릭 즉시 다운로드] stove-flake-helper-extension-v1.4.0.zip</b></a>
     > *클릭 시 현재 보고 있는 안내 문서 페이지를 벗어나지 않고 파일이 즉시 다운로드됩니다.*
   - *(이전 버전을 확인하시려면 <a href="https://github.com/parkjunhong/stove-flake-helper-extension/releases">전체 릴리스 목록 ↗</a>을 이용해 주세요. [새 창으로 열기: <b>Ctrl + Shift + 클릭</b>])*
2. 다운로드한 `stove-flake-helper-extension-v{version}.zip` 파일의 압축을 원하는 폴더에 해제합니다.
   - 압축을 해제하면 내부에 **`app`** 폴더가 생성됩니다.
   > **주의**: 설치 완료 후 압축을 해제한 `app` 폴더를 삭제하거나 다른 경로로 이동하면 확장 프로그램이 동작하지 않습니다. 안전한 경로에 보관해 주세요.

### 2단계: 크롬 브라우저에 등록
1. 크롬 브라우저 주소창에 `chrome://extensions` 를 입력하여 확장 프로그램 관리 페이지로 이동합니다.
2. 페이지 우측 상단의 **[개발자 모드]** 토글 스위치를 켭니다.
3. 좌측 상단에 나타난 **[압축해제된 확장 프로그램을 로드합니다.]** 버튼을 클릭합니다.
4. 압축을 해제한 경로 내의 **`app`** 폴더를 선택합니다.
5. 브라우저 우측 상단 퍼즐 모양 아이콘(확장 프로그램)을 클릭한 후, **Stove 플레이크 도우미** 옆의 핀(고정) 아이콘을 눌러 툴바에 고정합니다.

<p align="center">
  <a href="https://raw.githubusercontent.com/parkjunhong/stove-flake-helper-extension/refs/heads/main/docs/images/01_install_extension.png" title="Ctrl + Shift + 클릭 시 새 창에서 원본 크게 보기">
    <img src="https://raw.githubusercontent.com/parkjunhong/stove-flake-helper-extension/refs/heads/main/docs/images/01_install_extension.png" alt="크롬 확장 프로그램 설치 및 개발자 모드 로드 화면" width="850" style="max-width: 100%;">
  </a>
  <br>
  <small>🔍 <i>새 창에서 원본 이미지를 크게 보려면 <b>Ctrl + Shift + 클릭</b>하세요.</i></small>
</p>

---

## 2. 사용 방법

### 2-1. 럭키 캡슐 뽑기 (`https://reward.onstove.com/ko/event`)

#### 1단계: 이벤트 페이지 접속 및 팝업 열기
1. 스토브 리워드 이벤트 페이지([https://reward.onstove.com/ko/event](https://reward.onstove.com/ko/event))에 접속하여 로그인합니다.
   - 확장 프로그램 설치 전부터 페이지가 열려 있었다면 `F5` 키를 눌러 새로고침합니다.
2. 브라우저 우측 상단 툴바에 고정된 **Stove 플레이크 도우미** 아이콘을 클릭합니다. (`럭키 캡슐 뽑기` 탭이 기본 선택됩니다.)

#### 2단계: 금액 및 실행 횟수 설정
1. 팝업 창 상단의 **[오늘 뽑기 | X / 30회]** 뱃지를 통해 현재 진행 현황과 계산된 **최대 가능 횟수**를 확인합니다.
2. 소모할 뽑기 금액(`100 플레이크` 또는 `1,000 플레이크`)을 선택합니다.
3. `'한번 더'` 뽑기 실행 횟수를 입력하거나 확인한 후 **[캡슐 뽑기 시작 (Enter)]** 버튼을 클릭합니다.

<p align="center">
  <a href="https://raw.githubusercontent.com/parkjunhong/stove-flake-helper-extension/refs/heads/main/docs/images/02_popup_settings.png" title="Ctrl + Shift + 클릭 시 새 창에서 원본 크게 보기">
    <img src="https://raw.githubusercontent.com/parkjunhong/stove-flake-helper-extension/refs/heads/main/docs/images/02_popup_settings.png" alt="확장 프로그램 팝업 UI 및 뽑기 설정 화면" width="850" style="max-width: 100%;">
  </a>
  <br>
  <small>🔍 <i>새 창에서 원본 이미지를 크게 보려면 <b>Ctrl + Shift + 클릭</b>하세요.</i></small>
</p>

#### 3단계: 뽑기 진행 및 안전 중단
1. 캡슐 뽑기가 시작되면 웹페이지 우측 상단에 실시간 진행 뱃지(`[진행 중] 100 플레이크 뽑기 (N / M회)...`)가 표시되며, 실제 결과 모달 대화창이 뜰 때마다 **`[100 뽑기 한번 더! 👆]`** (또는 `1,000 뽑기 한번 더!`) 버튼을 이벤트 기반으로 안전하게 클릭합니다.
2. **진행 중 즉시 중단 방법**:
   - 웹페이지 당첨 대화창 하단의 **[닫기]** 버튼 클릭
   - 키보드의 **`Esc`** 키 입력
   - 확장 프로그램 팝업의 **[중단 (Esc)]** 버튼 클릭
   - 위 3가지 중 어느 하나라도 수행하면 진행 중인 뽑기 루프 및 감시자가 즉시 안전하게 멈춥니다.

<p align="center">     
   
   https://github.com/user-attachments/assets/be81e65a-3f07-4ec7-a360-8b20d7a95bff
   
  <small>🎬 <i>실제 사용 시연 영상 (20초)</i></small>
</p>

### 2-2. 데일리 미션 참가하기 (`https://reward.onstove.com/ko`)

1. 스토브 리워드 데일리 미션 페이지([https://reward.onstove.com/ko](https://reward.onstove.com/ko))에 접속하여 로그인합니다.
2. 툴바의 **Stove 플레이크 도우미** 아이콘을 클릭하면 **`데일리 미션 참가하기`** 탭이 자동으로 선택됩니다.
3. 상단 뱃지에서 현재 달성 현황(`N / 9 달성`)과 감지된 `'미션하기'` / `'받기'` 버튼 개수를 확인하고, 클릭할 미션 개수(기본 **6개**, 이벤트 구성에 따라 변경 가능)와 옵션을 설정합니다:
   - **`미션 후 '받기' 이어서 클릭`** (기본 선택): `'미션하기'`를 클릭한 대상의 버튼이 `'받기'`로 전환되면 이어서 순차 클릭하여 보상을 수령합니다.
   - **`열린 새 창·대화창 정리하기`** (기본 선택): 미션 참가 중 열리는 새 탭·팝업 창은 로드 완료 후 깔끔하게 닫고 원래 미션 탭으로 복귀하며, 페이지 내 안내·보상 완료 대화창도 함께 닫습니다.
4. **[미션시작]** 버튼을 클릭하면 목록 상단부터 설정한 개수만큼 **`미션하기`** 버튼을 **1초 간격**으로 클릭한 뒤, 열린 창 정리와 **`받기`** 클릭까지 순서대로 진행합니다.
5. 진행 중 중단하려면 팝업의 **[중단]** 버튼을 누르거나 웹페이지에서 **`Esc`** 키를 누릅니다.
   > **참고**: 방문 미션 클릭 시 새 탭이 열리는 과정에서 브라우저 팝업 차단기가 동작할 경우, 주소창 우측 팝업 차단 아이콘에서 `https://reward.onstove.com`의 팝업을 허용해 주세요.

---

## 3. '한번 더' 뽑기 종료 조건

다음과 같은 상황에서는 확장 프로그램이 안전하게 종료됩니다:

- 당일 최대 한도(30회)에 도달하여 `오늘 30회 뽑기 완료!` 창이 나타난 경우
- 보유 플레이크가 소진되어 `보유한 플레이크가 부족합니다` 창이 나타난 경우
- 일시적인 서버 통신 오류가 발생한 경우
- 사용자가 웹페이지 모달 대화창을 닫거나 확장 프로그램 팝업의 [중단] 버튼을 누른 경우

---

## 4. 빌드 및 패키징 (개발자용)

직접 확장 프로그램 배포용 ZIP 파일을 빌드하려면 PowerShell에서 다음 스크립트를 실행합니다:

```powershell
./scripts/build-dist.ps1
```

`app/manifest.json`에 정의된 버전을 읽어 `dist/stove-flake-helper-extension-v{version}.zip` 파일이 생성됩니다.

---

## 5. 변경 이력 (History)

버전별 세부 변경 사항은 [docs/history.md](docs/history.md)에서 확인하실 수 있습니다.

---

## 6. 라이선스

이 프로젝트는 [Apache License 2.0](LICENSE) 라이선스를 따릅니다.
