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
 * 확장 프로그램이 동작하는 대상 호스트 오리진입니다.
 * @type {string}
 */
const TARGET_ORIGIN = 'https://reward.onstove.com';

/**
 * 데일리 미션 실행 세션 정보를 저장할 chrome.storage.session 키입니다.
 * @type {string}
 */
const MISSION_SESSION_KEY = 'dailyMissionSession';

/**
 * 새 탭 로드 완료 후 닫기 전 안정화 대기 시간(밀리초)입니다.
 * @type {number}
 */
const TAB_CLOSE_AFTER_LOAD_MS = 800;

/**
 * 미션 클릭 직후 openerTabId가 없는 팝업 창을 연관 탭으로 인정할 시간 윈도우(밀리초)입니다.
 * @type {number}
 */
const CLICK_POPUP_WINDOW_MS = 2500;

/**
 * Phase 1.5에서 잔여 미션 탭 로드 완료를 기다릴 최대 타임아웃(밀리초)입니다.
 * @type {number}
 */
const MAX_WAIT_TABS_MS = 3500;

/**
 * chrome.storage.session 읽기/쓰기 경합을 방지하기 위한 직렬화 체인입니다.
 * @type {Promise<unknown>}
 */
let sessionLockChain = Promise.resolve();

/**
 * 세션 스토리지 조작을 직렬화하여 원자적으로 실행합니다.
 *
 * @template T
 * @param {() => Promise<T>} task - 실행할 비동기 작업
 * @returns {Promise<T>} 작업 결과 프로미스
 */
const withSessionLock = (task) => {
  const next = sessionLockChain.then(task, task);
  sessionLockChain = next.catch(() => {});
  return next;
};

/**
 * 세션 스토리지에서 현재 데일리 미션 세션 상태를 읽어옵니다.
 *
 * @returns {Promise<{ active: boolean, missionTabId: number, autoCloseTabs: boolean, lastClickAt: number, trackedTabs: Record<string, { createdAt: number, completedAt: number | null }>, closedCount: number } | null>}
 * @async
 */
const getMissionSession = async () => {
  try {
    const data = await chrome.storage.session.get(MISSION_SESSION_KEY);
    return data?.[MISSION_SESSION_KEY] || null;
  } catch (err) {
    return null;
  }
};

/**
 * 세션 스토리지에 데일리 미션 세션 상태를 저장합니다.
 *
 * @param {object | null} session - 저장할 세션 객체 (null이면 삭제)
 * @returns {Promise<void>}
 * @async
 */
const saveMissionSession = async (session) => {
  try {
    if (!session) {
      await chrome.storage.session.remove(MISSION_SESSION_KEY);
    } else {
      await chrome.storage.session.set({ [MISSION_SESSION_KEY]: session });
    }
  } catch (err) {
    // 스토리지 접근 불가 환경 무시
  }
};

/**
 * URL이 브라우저 내부 시스템 페이지인지 확인합니다.
 *
 * @param {string} url - 검사할 URL
 * @returns {boolean} 시스템 페이지 여부
 */
const isInternalBrowserUrl = (url) => {
  if (!url) return false;
  return /^(chrome|chrome-extension|edge|devtools|about:newtab)/i.test(url);
};

/**
 * 새로 생성된 탭이 현재 데일리 미션 실행으로 열린 대상인지 판별합니다.
 *
 * @param {chrome.tabs.Tab} tab - 생성된 탭 객체
 * @param {{ active: boolean, missionTabId: number, autoCloseTabs: boolean, lastClickAt: number }} session - 현재 미션 세션
 * @returns {boolean} 추적 대상 여부
 */
const shouldTrackCreatedTab = (tab, session) => {
  if (!session || !session.active || !session.autoCloseTabs) return false;
  if (!tab || !tab.id || tab.id === session.missionTabId) return false;

  const rawUrl = tab.pendingUrl || tab.url || '';
  if (isInternalBrowserUrl(rawUrl)) return false;

  // 1순위: 데일리 미션 탭에서 직접 열린 탭/팝업 (openerTabId 일치)
  if (tab.openerTabId === session.missionTabId) {
    return true;
  }

  // 2순위: noopener 등으로 openerTabId가 비어있지만 클릭 직후 시간 윈도우 내 열린 탭/팝업
  const elapsed = Date.now() - (session.lastClickAt || 0);
  if (elapsed >= 0 && elapsed <= CLICK_POPUP_WINDOW_MS) {
    return true;
  }

  return false;
};

/**
 * Chrome 확장 API를 콜백 방식으로 안전하게 호출하고 chrome.runtime.lastError를 명시적으로 소비합니다.
 * Chrome MV3의 chrome.action.setIcon 등 비동기 바인딩에서 탭 소멸 시 발생하는
 * 'Unchecked runtime.lastError: No tab with id' 및 미처리 Promise 오류를 원천 차단합니다.
 *
 * @param {object} targetObj - Chrome API 네임스페이스 객체 (예: chrome.action, chrome.tabs)
 * @param {string} methodName - 호출할 메서드 이름
 * @param {...any} args - API 전달 인자
 * @returns {Promise<{ ok: boolean, result: any, error: any }>} 실행 결과 객체
 */
const safeChromeCall = (targetObj, methodName, ...args) =>
  new Promise((resolve) => {
    const fn = targetObj?.[methodName];
    if (typeof fn !== 'function') {
      resolve({ ok: false, result: undefined, error: null });
      return;
    }

    try {
      fn.call(targetObj, ...args, (result) => {
        const lastError = chrome.runtime?.lastError || null;
        resolve({ ok: !lastError, result, error: lastError });
      });
    } catch (err) {
      resolve({ ok: false, result: undefined, error: err });
    }
  });

/**
 * 원래 데일리 미션 탭으로 포커스를 복귀시킵니다.
 *
 * @param {number} missionTabId - 데일리 미션 탭 ID
 * @returns {Promise<void>}
 * @async
 */
const focusMissionTab = async (missionTabId) => {
  if (!missionTabId || missionTabId < 0) return;

  const tabRes = await safeChromeCall(chrome.tabs, 'get', missionTabId);
  if (!tabRes.ok || !tabRes.result) return;

  await safeChromeCall(chrome.tabs, 'update', missionTabId, { active: true });
  if (tabRes.result.windowId && chrome.windows?.update) {
    await safeChromeCall(chrome.windows, 'update', tabRes.result.windowId, { focused: true });
  }
};

/**
 * 추적 중인 단일 미션 탭을 안전하게 닫고 세션 카운트를 갱신합니다.
 *
 * @param {number} tabId - 닫을 탭 ID
 * @returns {Promise<boolean>} 닫기 성공 여부
 * @async
 */
const closeTrackedTab = async (tabId) => {
  const result = await withSessionLock(async () => {
    const session = await getMissionSession();
    if (!session || !session.trackedTabs?.[String(tabId)]) {
      return { shouldClose: false, missionTabId: null };
    }
    delete session.trackedTabs[String(tabId)];
    session.closedCount = (session.closedCount || 0) + 1;
    await saveMissionSession(session);
    return { shouldClose: true, missionTabId: session.missionTabId };
  });

  if (!result.shouldClose) return false;

  await safeChromeCall(chrome.tabs, 'remove', tabId);

  if (result.missionTabId) {
    await focusMissionTab(result.missionTabId);
  }

  return true;
};

/**
 * 현재 추적 중인 모든 잔여 미션 탭의 로드를 최대 지정 시간까지 대기한 뒤 일괄 닫고 원래 탭으로 복귀합니다.
 *
 * @param {number} [maxWaitMs=MAX_WAIT_TABS_MS] - 최대 대기 시간(밀리초)
 * @returns {Promise<{ closedCount: number }>} 닫힌 탭 수
 * @async
 */
const waitAndCloseTrackedTabs = async (maxWaitMs = MAX_WAIT_TABS_MS) => {
  const startedAt = Date.now();

  while (Date.now() - startedAt < maxWaitMs) {
    const session = await getMissionSession();
    if (!session || !session.active || !session.autoCloseTabs) {
      return { closedCount: session?.closedCount || 0 };
    }

    const remainingIds = Object.keys(session.trackedTabs || {});
    if (remainingIds.length === 0) {
      await focusMissionTab(session.missionTabId);
      return { closedCount: session.closedCount || 0 };
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  // 타임아웃 이후에도 남아있는 추적 탭을 강제 정리
  const snapshot = await getMissionSession();
  if (snapshot && snapshot.autoCloseTabs) {
    const remainingIds = Object.keys(snapshot.trackedTabs || {}).map((id) => Number(id));
    for (const tabId of remainingIds) {
      await closeTrackedTab(tabId);
    }
    await focusMissionTab(snapshot.missionTabId);
  }

  const finalSession = await getMissionSession();
  return { closedCount: finalSession?.closedCount || 0 };
};

/**
 * URL을 분석하여 확장 프로그램이 지원하는 페이지 유형을 반환합니다.
 * - 'capsule': 럭키 캡슐 뽑기 페이지 (https://reward.onstove.com/ko/event)
 * - 'mission': 데일리 미션 페이지 (https://reward.onstove.com/ko)
 * - null: 비대상 페이지
 *
 * @param {string | undefined} url - 검사할 탭 URL
 * @returns {'capsule' | 'mission' | null} 지원 페이지 유형
 */
const getSupportedPageType = (url) => {
  if (typeof url !== 'string' || !url) return null;

  try {
    const parsed = new URL(url);
    if (parsed.origin !== TARGET_ORIGIN) return null;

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
 * 활성화 상태(동작 사이트)일 때 적용할 아이콘 세트입니다.
 * @type {Record<number, string>}
 */
const ACTIVE_ICONS = {
  16: 'icons/icon16.png',
  48: 'icons/icon48.png',
  128: 'icons/icon128.png'
};

/**
 * 비활성화 상태(비동작 사이트)일 때 적용할 아이콘 세트입니다.
 * @type {Record<number, string>}
 */
const DISABLED_ICONS = {
  16: 'icons/icon16_disabled.png',
  48: 'icons/icon48_disabled.png',
  128: 'icons/icon128_disabled.png'
};

/**
 * 탭의 URL에 따라 확장 프로그램 아이콘 및 활성 상태를 동적으로 갱신합니다.
 * 콜백 기반 safeChromeCall과 조기 종료를 통해 닫힌/소멸된 탭의
 * 'Unchecked runtime.lastError: No tab with id' 오류를 완전히 차단합니다.
 *
 * @param {number} tabId - 대상 탭 식별자
 * @param {string | undefined} url - 대상 탭의 현재 URL
 * @returns {Promise<void>}
 * @async
 */
const updateActionState = async (tabId, url) => {
  if (!tabId || tabId < 0) return;

  // 미션 실행 세션에서 곧 닫힐 추적 탭은 아이콘/타이틀 갱신을 생략
  const session = await getMissionSession();
  if (session?.active && session?.trackedTabs?.[String(tabId)]) {
    return;
  }

  const pageType = getSupportedPageType(url);

  if (pageType) {
    const title =
      pageType === 'capsule'
        ? 'Stove 플레이크 도우미 - 럭키 캡슐 뽑기 (활성화)'
        : 'Stove 플레이크 도우미 - 데일리 미션 참가하기 (활성화)';

    const enableRes = await safeChromeCall(chrome.action, 'enable', tabId);
    if (!enableRes.ok) return;

    const iconRes = await safeChromeCall(chrome.action, 'setIcon', { tabId, path: ACTIVE_ICONS });
    if (!iconRes.ok) return;

    await safeChromeCall(chrome.action, 'setTitle', { tabId, title });
  } else {
    const disableRes = await safeChromeCall(chrome.action, 'disable', tabId);
    if (!disableRes.ok) return;

    const iconRes = await safeChromeCall(chrome.action, 'setIcon', { tabId, path: DISABLED_ICONS });
    if (!iconRes.ok) return;

    await safeChromeCall(chrome.action, 'setTitle', {
      tabId,
      title: 'Stove 플레이크 도우미 (비활성화 - 대상 페이지 아님)'
    });
  }
};

// 1. 탭 생성 감지 리스너 (미션 실행 중 열리는 새 탭·팝업 창 추적)
chrome.tabs.onCreated.addListener(async (tab) => {
  try {
    await withSessionLock(async () => {
      const session = await getMissionSession();
      if (!shouldTrackCreatedTab(tab, session)) return;

      session.trackedTabs = session.trackedTabs || {};
      session.trackedTabs[String(tab.id)] = {
        createdAt: Date.now(),
        completedAt: null
      };
      await saveMissionSession(session);
    });
  } catch (err) {
    // 무시
  }
});

// 2. 탭 URL 변경 및 로드 완료 감지 리스너
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    await updateActionState(tabId, tab.url || changeInfo.url);
  }

  // 추적 중인 미션 새 탭이 시스템 페이지로 이동했으면 추적 해제, 로드 완료 시 안정화 대기 후 닫기
  try {
    const currentUrl = changeInfo.url || tab?.url || '';
    if (isInternalBrowserUrl(currentUrl)) {
      await withSessionLock(async () => {
        const session = await getMissionSession();
        if (session?.trackedTabs?.[String(tabId)]) {
          delete session.trackedTabs[String(tabId)];
          await saveMissionSession(session);
        }
      });
      return;
    }

    if (changeInfo.status === 'complete') {
      const shouldScheduleClose = await withSessionLock(async () => {
        const session = await getMissionSession();
        const entry = session?.trackedTabs?.[String(tabId)];
        if (!session?.active || !session?.autoCloseTabs || !entry || entry.completedAt) {
          return false;
        }
        entry.completedAt = Date.now();
        await saveMissionSession(session);
        return true;
      });

      if (shouldScheduleClose) {
        setTimeout(() => {
          closeTrackedTab(tabId).catch(() => {});
        }, TAB_CLOSE_AFTER_LOAD_MS);
      }
    }
  } catch (err) {
    // 무시
  }
});

// 3. 탭 닫힘 감지 리스너 (사용자가 먼저 닫은 탭을 추적 목록에서 정리)
chrome.tabs.onRemoved.addListener(async (tabId) => {
  try {
    await withSessionLock(async () => {
      const session = await getMissionSession();
      if (!session) return;

      if (session.missionTabId === tabId) {
        await saveMissionSession(null);
        return;
      }

      if (session.trackedTabs?.[String(tabId)]) {
        delete session.trackedTabs[String(tabId)];
        await saveMissionSession(session);
      }
    });
  } catch (err) {
    // 무시
  }
});

// 4. 활성 탭 전환 감지 리스너
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tabRes = await safeChromeCall(chrome.tabs, 'get', activeInfo.tabId);
  if (tabRes.ok && tabRes.result) {
    await updateActionState(tabRes.result.id, tabRes.result.url);
  }
});

// 5. 확장 프로그램 설치 시 모든 기존 탭 상태 초기화
chrome.runtime.onInstalled.addListener(async () => {
  await saveMissionSession(null);
  const queryRes = await safeChromeCall(chrome.tabs, 'query', {});
  if (queryRes.ok && Array.isArray(queryRes.result)) {
    for (const tab of queryRes.result) {
      if (tab.id) {
        await updateActionState(tab.id, tab.url);
      }
    }
  }
});

// 6. 브라우저 시작 시 모든 기존 탭 상태 초기화
chrome.runtime.onStartup.addListener(async () => {
  await saveMissionSession(null);
  const queryRes = await safeChromeCall(chrome.tabs, 'query', {});
  if (queryRes.ok && Array.isArray(queryRes.result)) {
    for (const tab of queryRes.result) {
      if (tab.id) {
        await updateActionState(tab.id, tab.url);
      }
    }
  }
});

// 7. 콘텐츠 스크립트로부터 데일리 미션 세션 제어 메시지 수신
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'MISSION_SESSION_START') {
    (async () => {
      const missionTabId = sender?.tab?.id;
      const autoCloseTabs = message.payload?.autoCloseTabs !== false;
      if (missionTabId) {
        await withSessionLock(async () => {
          await saveMissionSession({
            active: true,
            missionTabId,
            autoCloseTabs,
            lastClickAt: Date.now(),
            trackedTabs: {},
            closedCount: 0
          });
        });
      }
      sendResponse({ ok: true, missionTabId: missionTabId || null });
    })();
    return true;
  }

  if (message.type === 'MISSION_CLICK_PING') {
    (async () => {
      await withSessionLock(async () => {
        const session = await getMissionSession();
        if (session?.active) {
          session.lastClickAt = Date.now();
          await saveMissionSession(session);
        }
      });
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message.type === 'MISSION_WAIT_AND_CLOSE_TABS') {
    (async () => {
      const result = await waitAndCloseTrackedTabs(message.payload?.maxWaitMs || MAX_WAIT_TABS_MS);
      sendResponse({ ok: true, closedCount: result.closedCount });
    })();
    return true;
  }

  if (message.type === 'MISSION_SESSION_END') {
    (async () => {
      const shouldCleanupRemaining = message.payload?.cleanupRemaining !== false;
      let closedCount = 0;

      const session = await getMissionSession();
      if (session) {
        closedCount = session.closedCount || 0;
        if (shouldCleanupRemaining && session.autoCloseTabs) {
          const remainingIds = Object.keys(session.trackedTabs || {}).map((id) => Number(id));
          for (const tabId of remainingIds) {
            await closeTrackedTab(tabId);
          }
          const updated = await getMissionSession();
          closedCount = updated?.closedCount || closedCount;
        }
        await withSessionLock(async () => {
          await saveMissionSession(null);
        });
      }

      sendResponse({ ok: true, closedCount });
    })();
    return true;
  }
});
