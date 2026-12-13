/*
 * Copyright 2026 parkjunhong77@gmail.com
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * 럭키 캡슐 이벤트 페이지 URL입니다.
 * @type {string}
 */
const CAPSULE_PAGE_URL = 'https://reward.onstove.com/ko/event';

/**
 * 데일리 미션 페이지 URL입니다.
 * @type {string}
 */
const MISSION_PAGE_URL = 'https://reward.onstove.com/ko';

/**
 * 탭별 상단 뱃지 표시 문자열 캐시입니다.
 * @type {{ capsule: string, mission: string }}
 */
const badgeTextByTab = {
  capsule: '페이지 미접속',
  mission: '페이지 미접속'
};

/**
 * 현재 팝업에서 선택된 탭 식별자입니다.
 * @type {'capsule' | 'mission'}
 */
let currentSelectedTab = 'capsule';

/**
 * URL을 분석하여 지원하는 페이지 유형을 반환합니다.
 *
 * @param {string | undefined} url - 검사할 탭 URL
 * @returns {'capsule' | 'mission' | null} 지원 페이지 유형
 */
const getSupportedPageType = (url) => {
  if (typeof url !== 'string' || !url) return null;

  try {
    const parsed = new URL(url);
    if (parsed.origin !== 'https://reward.onstove.com') return null;

    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/ko/event' || pathname.startsWith('/ko/event/')) {
      return 'capsule';
    }
    if (pathname === '/ko') {
      return 'mission';
    }
    return null;
  } catch (err) {
    return null;
  }
};

/**
 * 현재 활성화된 브라우저 탭 정보를 조회합니다.
 *
 * @returns {Promise<chrome.tabs.Tab | undefined>} 활성 탭 객체
 *
 * @async
 */
const getActiveTab = async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
};

/**
 * 상단 상태 뱃지 문구를 현재 선택된 탭 기준으로 갱신합니다.
 *
 * @param {'capsule' | 'mission'} tabKey - 갱신할 탭 키
 * @param {string} text - 표시할 뱃지 문구
 * @returns {void}
 */
const updateHeaderBadge = (tabKey, text) => {
  badgeTextByTab[tabKey] = text;
  if (currentSelectedTab === tabKey) {
    const badge = document.getElementById('dailyStatusBadge');
    if (badge) {
      badge.textContent = text;
    }
  }
};

/**
 * 지정된 탭을 활성화하고 패널 표시 및 접근성 속성을 동기화합니다.
 *
 * @param {'capsule' | 'mission'} tabKey - 선택할 탭 키
 * @param {boolean} [shouldFocus=false] - 탭 버튼으로 포커스 이동 여부
 * @returns {void}
 */
const selectTab = (tabKey, shouldFocus = false) => {
  currentSelectedTab = tabKey;

  const tabCapsule = document.getElementById('tabCapsule');
  const tabMission = document.getElementById('tabMission');
  const panelCapsule = document.getElementById('panelCapsule');
  const panelMission = document.getElementById('panelMission');

  const isCapsule = tabKey === 'capsule';

  if (tabCapsule) {
    tabCapsule.setAttribute('aria-selected', String(isCapsule));
    tabCapsule.tabIndex = isCapsule ? 0 : -1;
    if (isCapsule && shouldFocus) tabCapsule.focus();
  }

  if (tabMission) {
    tabMission.setAttribute('aria-selected', String(!isCapsule));
    tabMission.tabIndex = !isCapsule ? 0 : -1;
    if (!isCapsule && shouldFocus) tabMission.focus();
  }

  if (panelCapsule) {
    panelCapsule.hidden = !isCapsule;
  }

  if (panelMission) {
    panelMission.hidden = isCapsule;
  }

  const badge = document.getElementById('dailyStatusBadge');
  if (badge) {
    badge.textContent = badgeTextByTab[tabKey];
  }
};

/**
 * 럭키 캡슐 탭의 상태 메시지 영역 문구와 강조 색상을 갱신합니다.
 *
 * @param {string} text - 표시할 상태 메시지
 * @param {string} [color='#3b82f6'] - 좌측 테두리 색상 코드
 * @returns {void}
 */
const setStatusMessage = (text, color = '#3b82f6') => {
  const box = document.getElementById('statusMessage');
  if (box) {
    box.style.borderLeftColor = color;
    box.textContent = text;
  }
};

/**
 * 데일리 미션 탭의 상태 메시지 영역 문구와 강조 색상을 갱신합니다.
 *
 * @param {string} text - 표시할 상태 메시지
 * @param {string} [color='#3b82f6'] - 좌측 테두리 색상 코드
 * @returns {void}
 */
const setMissionStatusMessage = (text, color = '#3b82f6') => {
  const box = document.getElementById('missionStatusMessage');
  if (box) {
    box.style.borderLeftColor = color;
    box.textContent = text;
  }
};

/**
 * 럭키 캡슐 실행 상태에 따라 시작/중단 버튼 활성화 여부를 전환합니다.
 *
 * @param {boolean} isRunning - 현재 '한번 더' 뽑기 실행 중 여부
 * @returns {void}
 */
const toggleButtons = (isRunning) => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');

  if (startBtn) startBtn.disabled = isRunning;
  if (stopBtn) stopBtn.disabled = !isRunning;
};

/**
 * 데일리 미션 실행 상태에 따라 미션시작/중단 버튼 활성화 여부를 전환합니다.
 *
 * @param {boolean} isRunning - 현재 데일리 미션 참가 실행 중 여부
 * @returns {void}
 */
const toggleMissionButtons = (isRunning) => {
  const startMissionBtn = document.getElementById('startMissionBtn');
  const stopMissionBtn = document.getElementById('stopMissionBtn');

  if (startMissionBtn) startMissionBtn.disabled = isRunning;
  if (stopMissionBtn) stopMissionBtn.disabled = !isRunning;
};

/**
 * 콘텐츠 스크립트로부터 받은 뽑기 현황 데이터를 기반으로 럭키 캡슐 UI를 동기화합니다.
 *
 * @param {{ current: number, max: number, remaining: number, isDialogOpen: boolean, isRunning: boolean }} status - 페이지 상태 정보
 * @returns {void}
 */
const syncPopupWithPageStatus = (status) => {
  const maxHint = document.getElementById('maxHint');
  const countInput = document.getElementById('retryCountInput');

  updateHeaderBadge('capsule', status.current + ' / ' + status.max + '회');

  const maxAllowed = status.isDialogOpen ? status.remaining : Math.max(0, status.remaining - 1);

  if (maxHint) {
    maxHint.textContent = '(최대 ' + maxAllowed + '회)';
  }

  if (countInput) {
    countInput.max = String(maxAllowed);
    countInput.value = String(maxAllowed);
  }

  toggleButtons(status.isRunning);

  if (status.remaining <= 0) {
    setStatusMessage('오늘 30회 뽑기 한도를 모두 완료했습니다.', '#10b981');
    toggleButtons(true);
    const stopBtn = document.getElementById('stopBtn');
    if (stopBtn) stopBtn.disabled = true;
  } else if (status.isRunning) {
    setStatusMessage("'한번 더' 뽑기가 진행 중입니다...", '#10b981');
  }
};

/**
 * 콘텐츠 스크립트로부터 받은 데일리 미션 현황 데이터를 기반으로 미션 탭 UI를 동기화합니다.
 *
 * @param {{ completed: number | null, total: number | null, availableCount: number, claimableCount?: number, isRunning: boolean }} status - 데일리 미션 상태 정보
 * @param {boolean} [preserveStatusMessage=false] - 기존 완료/중단 상태 메시지 유지 여부
 * @returns {void}
 */
const syncMissionTabWithPageStatus = (status, preserveStatusMessage = false) => {
  const detectHint = document.getElementById('missionDetectHint');
  const claimableCount = status.claimableCount || 0;

  if (status.completed !== null && status.total !== null) {
    updateHeaderBadge('mission', status.completed + ' / ' + status.total + ' 달성');
  } else {
    updateHeaderBadge('mission', '미션 ' + status.availableCount + '개 감지');
  }

  if (detectHint) {
    if (claimableCount > 0) {
      detectHint.textContent = '(미션 ' + status.availableCount + ' · 받기 ' + claimableCount + ')';
    } else {
      detectHint.textContent = '(현재 ' + status.availableCount + '개 감지)';
    }
  }

  toggleMissionButtons(status.isRunning);

  if (status.isRunning) {
    setMissionStatusMessage('데일리 미션 참가가 진행 중입니다...', '#10b981');
  } else if (!preserveStatusMessage && status.availableCount === 0 && claimableCount > 0) {
    setMissionStatusMessage("완료된 미션의 '받기' 버튼 " + claimableCount + '개가 대기 중입니다.', '#38bdf8');
  } else if (!preserveStatusMessage && status.availableCount === 0) {
    setMissionStatusMessage("클릭 가능한 '미션하기' 버튼이 없습니다.", '#f59e0b');
  }
};

/**
 * 탭 바 클릭 및 키보드 좌우 화살표 탐색 이벤트 리스너를 등록합니다.
 *
 * @returns {void}
 */
const bindTabEvents = () => {
  const tabCapsule = document.getElementById('tabCapsule');
  const tabMission = document.getElementById('tabMission');
  const tablist = document.querySelector('.tablist');

  if (tabCapsule) {
    tabCapsule.addEventListener('click', () => selectTab('capsule'));
  }

  if (tabMission) {
    tabMission.addEventListener('click', () => selectTab('mission'));
  }

  if (tablist) {
    tablist.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        if (event.key === 'Home') {
          selectTab('capsule', true);
        } else if (event.key === 'End') {
          selectTab('mission', true);
        } else {
          selectTab(currentSelectedTab === 'capsule' ? 'mission' : 'capsule', true);
        }
      }
    });
  }
};

/**
 * 팝업 초기화 및 이벤트 리스너를 등록합니다.
 *
 * @returns {Promise<void>} 초기화 완료 프로미스
 *
 * @async
 */
const initPopup = async () => {
  bindTabEvents();

  const tab = await getActiveTab();
  const pageType = getSupportedPageType(tab?.url);

  const capsuleUnsupportedView = document.getElementById('capsuleUnsupportedView');
  const capsuleMainView = document.getElementById('capsuleMainView');
  const missionUnsupportedView = document.getElementById('missionUnsupportedView');
  const missionMainView = document.getElementById('missionMainView');

  const goCapsulePageBtn = document.getElementById('goCapsulePageBtn');
  const goMissionPageBtn = document.getElementById('goMissionPageBtn');

  if (goCapsulePageBtn) {
    goCapsulePageBtn.addEventListener('click', async () => {
      if (tab?.id) {
        await chrome.tabs.update(tab.id, { url: CAPSULE_PAGE_URL });
        window.close();
      }
    });
  }

  if (goMissionPageBtn) {
    goMissionPageBtn.addEventListener('click', async () => {
      if (tab?.id) {
        await chrome.tabs.update(tab.id, { url: MISSION_PAGE_URL });
        window.close();
      }
    });
  }

  // 현재 탭 URL에 따라 지원 뷰/비지원 뷰 전환 및 초기 탭 선택
  const isCapsulePage = pageType === 'capsule';
  const isMissionPage = pageType === 'mission';

  if (capsuleUnsupportedView) capsuleUnsupportedView.classList.toggle('hidden', isCapsulePage);
  if (capsuleMainView) capsuleMainView.classList.toggle('hidden', !isCapsulePage);

  if (missionUnsupportedView) missionUnsupportedView.classList.toggle('hidden', isMissionPage);
  if (missionMainView) missionMainView.classList.toggle('hidden', !isMissionPage);

  selectTab(isMissionPage ? 'mission' : 'capsule');

  if (!tab?.id || !pageType) {
    updateHeaderBadge('capsule', '페이지 미접속');
    updateHeaderBadge('mission', '페이지 미접속');
    return;
  }

  // 1. 럭키 캡슐 뽑기 페이지 상태 동기화
  if (isCapsulePage) {
    updateHeaderBadge('mission', '미션 페이지 아님');
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_STATUS' });
      if (response) {
        syncPopupWithPageStatus(response);
      }
    } catch (error) {
      updateHeaderBadge('capsule', '새로고침 필요');
      setStatusMessage('페이지를 새로고침(F5)한 뒤 다시 시도해 주세요.', '#f59e0b');
    }
  }

  // 2. 데일리 미션 페이지 상태 동기화
  if (isMissionPage) {
    updateHeaderBadge('capsule', '캡슐 페이지 아님');
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_MISSION_STATUS' });
      if (response) {
        syncMissionTabWithPageStatus(response);
      }
    } catch (error) {
      updateHeaderBadge('mission', '새로고침 필요');
      setMissionStatusMessage('페이지를 새로고침(F5)한 뒤 다시 시도해 주세요.', '#f59e0b');
    }
  }

  // 럭키 캡슐 시작/중단 버튼 핸들러
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');

  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      const selectedRadio = document.querySelector('input[name="drawAmount"]:checked');
      const drawAmount = selectedRadio ? selectedRadio.value : '100';
      const countInput = document.getElementById('retryCountInput');
      const retryCount = countInput ? parseInt(countInput.value, 10) : 0;
      const maxAllowed = countInput ? parseInt(countInput.max, 10) : 29;

      if (isNaN(retryCount) || retryCount < 0 || retryCount > maxAllowed) {
        setStatusMessage('0부터 ' + maxAllowed + ' 사이의 숫자를 입력해 주세요.', '#ef4444');
        return;
      }

      toggleButtons(true);
      setStatusMessage("'한번 더' 뽑기 명령을 전송했습니다...", '#10b981');

      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'START_DRAW',
          payload: {
            drawAmount,
            retryCount
          }
        });
      } catch (err) {
        toggleButtons(false);
        setStatusMessage('명령 전송 실패: 페이지를 새로고침해 주세요.', '#ef4444');
      }
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', async () => {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'STOP_DRAW' });
        setStatusMessage('중단 요청을 보냈습니다.', '#f59e0b');
        toggleButtons(false);
      } catch (err) {
        setStatusMessage('중단 요청 중 오류가 발생했습니다.', '#ef4444');
      }
    });
  }

  // 데일리 미션 시작/중단 버튼 핸들러
  const startMissionBtn = document.getElementById('startMissionBtn');
  const stopMissionBtn = document.getElementById('stopMissionBtn');

  if (startMissionBtn) {
    startMissionBtn.addEventListener('click', async () => {
      const missionCountInput = document.getElementById('missionCountInput');
      const missionCount = missionCountInput ? parseInt(missionCountInput.value, 10) : 6;
      const minCount = missionCountInput ? parseInt(missionCountInput.min, 10) : 1;
      const maxCount = missionCountInput ? parseInt(missionCountInput.max, 10) : 30;

      if (isNaN(missionCount) || missionCount < minCount || missionCount > maxCount) {
        setMissionStatusMessage(minCount + '부터 ' + maxCount + ' 사이의 숫자를 입력해 주세요.', '#ef4444');
        return;
      }

      const autoClaimCheckbox = document.getElementById('autoClaimCheckbox');
      const autoCloseWindowsCheckbox = document.getElementById('autoCloseWindowsCheckbox');
      const autoClaim = autoClaimCheckbox ? autoClaimCheckbox.checked : true;
      const autoCloseWindows = autoCloseWindowsCheckbox ? autoCloseWindowsCheckbox.checked : true;

      toggleMissionButtons(true);
      setMissionStatusMessage('데일리 미션 참가 명령을 전송했습니다...', '#10b981');

      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: 'START_MISSION',
          payload: {
            missionCount,
            autoClaim,
            autoCloseWindows
          }
        });
      } catch (err) {
        toggleMissionButtons(false);
        setMissionStatusMessage('명령 전송 실패: 페이지를 새로고침해 주세요.', '#ef4444');
      }
    });
  }

  if (stopMissionBtn) {
    stopMissionBtn.addEventListener('click', async () => {
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'STOP_MISSION' });
        setMissionStatusMessage('중단 요청을 보냈습니다.', '#f59e0b');
        toggleMissionButtons(false);
      } catch (err) {
        setMissionStatusMessage('중단 요청 중 오류가 발생했습니다.', '#ef4444');
      }
    });
  }
};

// 콘텐츠 스크립트에서 보내는 실시간 진행/종료 상태 수신 리스너
chrome.runtime.onMessage.addListener((message) => {
  if (!message || message.type !== 'STATUS_UPDATE') return;

  if (message.mode === 'mission') {
    setMissionStatusMessage(message.text, message.color || '#3b82f6');
    if (message.finished) {
      toggleMissionButtons(false);
      (async () => {
        try {
          const tab = await getActiveTab();
          if (tab?.id) {
            const res = await chrome.tabs.sendMessage(tab.id, { type: 'GET_MISSION_STATUS' });
            if (res) syncMissionTabWithPageStatus(res, true);
          }
        } catch (err) {
          // 탭 통신 불가 시 무시
        }
      })();
    }
    return;
  }

  setStatusMessage(message.text, message.color || '#3b82f6');
  if (message.finished) {
    toggleButtons(false);
    (async () => {
      try {
        const tab = await getActiveTab();
        if (tab?.id) {
          const res = await chrome.tabs.sendMessage(tab.id, { type: 'GET_STATUS' });
          if (res) syncPopupWithPageStatus(res);
        }
      } catch (err) {
        // 탭 통신 불가 시 무시
      }
    })();
  }
});

document.addEventListener('DOMContentLoaded', initPopup);
