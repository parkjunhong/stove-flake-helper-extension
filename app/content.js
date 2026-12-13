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

(() => {
  /**
   * 현재 실행 중인 작업 루프 여부 플래그입니다.
   * @type {boolean}
   */
  let isRunning = false;

  /**
   * 현재 실행 중인 작업 모드('capsule' | 'mission' | null)입니다.
   * @type {'capsule' | 'mission' | null}
   */
  let activeMode = null;

  /**
   * 사용자가 대화창을 닫거나 확장 프로그램 중단 버튼을 눌렀는지 나타내는 플래그입니다.
   * @type {boolean}
   */
  let isUserStopped = false;

  /**
   * 확장 프로그램이 내부적으로 모달/대화창 닫기를 수행 중인지 나타내는 플래그입니다.
   * 내부 닫기 동작이 사용자 중단(isUserStopped)으로 오인되지 않도록 보호합니다.
   * @type {boolean}
   */
  let isInternalDialogDismissing = false;

  /**
   * 종료 후 상태 뱃지 제거를 예약하는 타이머 핸들입니다.
   * @type {number | null}
   */
  let badgeRemoveTimer = null;

  /**
   * 문자열에서 공백과 특수문자를 제거하고 언어 문자 및 숫자만 추출합니다.
   *
   * @param {string} text - 원본 문자열
   * @returns {string} 정제된 문자열
   */
  const cleanText = (text) => {
    return (text || '').replace(/[^\p{L}\p{N}]/gu, '');
  };

  /**
   * 웹페이지 우측 상단 상태 뱃지를 갱신하고 팝업 UI에도 진행 상태를 전달합니다.
   *
   * @param {string} text - 표시할 상태 문구
   * @param {string} [borderColor='#2196f3'] - 상태 강조 색상
   * @param {boolean} [finished=false] - 작업 완료 및 종료 여부
   * @param {'capsule' | 'mission' | null} [mode=activeMode] - 작업 모드 식별자
   * @returns {void}
   */
  const updateStatus = (text, borderColor = '#2196f3', finished = false, mode = activeMode) => {
    if (badgeRemoveTimer) {
      clearTimeout(badgeRemoveTimer);
      badgeRemoveTimer = null;
    }

    /**
     * 페이지 우측 상단 상태 뱃지 요소입니다.
     * @type {HTMLElement | null}
     */
    let badge = document.getElementById('stove-draw-badge');

    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'stove-draw-badge';
      badge.style.cssText =
        'position:fixed;top:20px;right:20px;z-index:999999;background:rgba(0,0,0,0.88);color:#fff;padding:12px 18px;border-radius:10px;font-size:14px;font-family:sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.3);transition:all 0.3s;pointer-events:none;';
      document.body.appendChild(badge);
    }

    badge.style.borderLeft = '5px solid ' + borderColor;
    badge.textContent = text;

    try {
      chrome.runtime.sendMessage({
        type: 'STATUS_UPDATE',
        mode,
        text,
        color: borderColor,
        finished
      }).catch(() => {});
    } catch (e) {
      // 팝업이 닫혀있는 경우 무시
    }
  };

  /**
   * 대상 요소가 DOM에 포함되어 있고 화면에 시각적으로 노출 중인지 확인합니다.
   *
   * @param {HTMLElement | null} el - 검사할 DOM 요소
   * @returns {boolean} 화면 노출 여부
   */
  const isElementVisible = (el) => {
    if (!el || !document.contains(el)) return false;

    /**
     * 요소의 렌더링 영역 크기입니다.
     * @type {DOMRect}
     */
    const rect = el.getBoundingClientRect();

    /**
     * 계산된 CSS 스타일 객체입니다.
     * @type {CSSStyleDeclaration}
     */
    const style = window.getComputedStyle(el);

    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };

  /**
   * 대상 요소 또는 상위 버튼이 비활성화(disabled) 상태인지 확인합니다.
   *
   * @param {HTMLElement | null} el - 검사할 DOM 요소
   * @returns {boolean} 비활성화 여부
   */
  const isElementDisabled = (el) => {
    if (!el) return true;

    /**
     * 실제 상호작용 대상 버튼 요소입니다.
     * @type {HTMLElement}
     */
    const btn = el.closest("button, a, [role='button']") || el;

    return !!(
      btn.disabled ||
      btn.getAttribute('disabled') !== null ||
      btn.getAttribute('aria-disabled') === 'true'
    );
  };

  /**
   * 정제된 텍스트와 일치하며 화면에 노출 중인 요소를 탐색합니다.
   *
   * @param {string} targetClean - 정제된 탐색 대상 텍스트
   * @param {boolean} [requireEnabled=false] - 활성화(클릭 가능) 상태 필수 여부
   * @returns {HTMLElement | null} 탐색된 대상 요소 또는 null
   */
  const findElementByCleanText = (targetClean, requireEnabled = false) => {
    /**
     * 대화형 후보 태그 셀렉터입니다.
     * @type {string}
     */
    const selector = "button, a, [role='button'], div, span";

    /**
     * 문서 내 후보 요소 목록입니다.
     * @type {HTMLElement[]}
     */
    const candidates = Array.from(document.querySelectorAll(selector));

    /**
     * 화면에 표시 중이며 활성화 조건을 만족하는 요소 목록입니다.
     * @type {HTMLElement[]}
     */
    const visible = candidates.filter((el) => isElementVisible(el) && (!requireEnabled || !isElementDisabled(el)));

    /**
     * 정제 텍스트가 일치하는 요소 목록입니다.
     * @type {HTMLElement[]}
     */
    const exactMatches = visible.filter((el) => cleanText(el.innerText || el.textContent) === targetClean);

    if (exactMatches.length > 0) {
      /**
       * 표준 버튼 태그를 우선 선택합니다.
       * @type {HTMLElement | undefined}
       */
      const preferred = exactMatches.find(
        (el) => el.tagName === 'BUTTON' || el.tagName === 'A' || el.getAttribute('role') === 'button'
      );
      return preferred || exactMatches[exactMatches.length - 1];
    }

    return null;
  };

  /**
   * 단일 네이티브 클릭 이벤트를 안전하게 실행합니다.
   *
   * @param {HTMLElement | null} element - 클릭할 대상 요소
   * @returns {void}
   */
  const triggerClick = (element) => {
    if (!element) return;

    /**
     * 상위 버튼 또는 자체 요소입니다.
     * @type {HTMLElement}
     */
    const target = element.closest("button, a, [role='button']") || element;
    target.click();
  };

  /**
   * 화면에서 '오늘 뽑기 | X/30회' 정보를 분석하여 현재 진행 횟수 및 잔여 횟수를 계산합니다.
   *
   * @returns {{ current: number, max: number, remaining: number }} 뽑기 진행 현황 객체
   */
  const getDailyDrawStatus = () => {
    /**
     * 전체 본문 텍스트입니다.
     * @type {string}
     */
    const bodyText = document.body.innerText || '';

    /**
     * 진행 횟수 정규식 매칭 결과입니다.
     * @type {RegExpMatchArray | null}
     */
    const match = bodyText.match(/오늘\s*뽑기[\s|:·-]*(\d+)\s*\/\s*(\d+)/);

    if (match) {
      /**
       * 당일 누적 진행 횟수입니다.
       * @type {number}
       */
      const current = parseInt(match[1], 10);

      /**
       * 당일 최대 허용 횟수입니다.
       * @type {number}
       */
      const max = parseInt(match[2], 10);

      return {
        current,
        max,
        remaining: Math.max(0, max - current)
      };
    }

    return { current: 0, max: 30, remaining: 30 };
  };

  /**
   * '오늘 30회 뽑기 완료!' 대화창 표시 여부를 확인합니다.
   *
   * @returns {boolean} 완료 팝업 노출 여부
   */
  const isDailyFinished = () => {
    /**
     * 공백이 제거된 본문 텍스트입니다.
     * @type {string}
     */
    const bodyText = (document.body.innerText || '').replace(/\s+/g, '');
    return bodyText.includes('오늘30회뽑기완료');
  };

  /**
   * '보유한 플레이크가 부족합니다' 팝업 표시 여부를 확인합니다.
   *
   * @returns {boolean} 잔액 부족 팝업 노출 여부
   */
  const isFlakeInsufficient = () => {
    /**
     * 공백이 제거된 본문 텍스트입니다.
     * @type {string}
     */
    const bodyText = (document.body.innerText || '').replace(/\s+/g, '');
    return bodyText.includes('보유한플레이크가부족합니다');
  };

  /**
   * 플레이크 부족 대화창을 감지하고 확인 버튼을 눌러 닫습니다.
   *
   * @returns {boolean} 부족 팝업 처리 여부
   */
  const handleInsufficientFlakes = () => {
    if (isFlakeInsufficient()) {
      /**
       * 확인 버튼 요소입니다.
       * @type {HTMLElement | null}
       */
      const confirmButton = findElementByCleanText('확인');
      if (confirmButton) {
        triggerClick(confirmButton);
      }
      return true;
    }
    return false;
  };

  /**
   * 일시적인 오류 대화창을 감지하고 확인 버튼을 눌러 닫습니다.
   *
   * @returns {boolean} 오류 팝업 처리 여부
   */
  const checkAndDismissError = () => {
    /**
     * 공백이 제거된 본문 텍스트입니다.
     * @type {string}
     */
    const bodyText = (document.body.innerText || '').replace(/\s+/g, '');

    if (bodyText.includes('일시적인오류가발생했어요')) {
      /**
       * 확인 버튼 요소입니다.
       * @type {HTMLElement | null}
       */
      const confirmButton = findElementByCleanText('확인');
      if (confirmButton) {
        triggerClick(confirmButton);
      }
      return true;
    }

    return false;
  };

  /**
   * 이전 버튼의 소멸/비활성화 전환을 먼저 확인한 뒤, 새로 활성화된 '한번 더' 버튼 생성 이벤트를 수신합니다.
   *
   * @param {string} retryClean - 재도전 버튼 정제 텍스트
   * @param {HTMLElement | null} [prevBtn=null] - 직전에 클릭한 버튼 참조
   * @param {number} [prevCount=-1] - 클릭 직전의 당일 누적 뽑기 횟수
   * @param {number} [timeoutMs=12000] - 최대 대기 시간(밀리초)
   * @returns {Promise<{ status: 'SUCCESS'|'USER_CLOSED'|'FINISHED'|'NO_FLAKES'|'ERROR'|'TIMEOUT', element?: HTMLElement }>} 이벤트 감지 결과 객체
   */
  const observeDrawEvent = (retryClean, prevBtn = null, prevCount = -1, timeoutMs = 12000) => {
    return new Promise((resolve) => {
      /**
       * 프로미스 중복 해결 방지 플래그입니다.
       * @type {boolean}
       */
      let settled = false;

      /**
       * 클릭 이후 기존 버튼이 사라지거나 비활성화되는 실제 상태 전환이 일어났는지 여부입니다.
       * @type {boolean}
       */
      let sawTransition = !prevBtn;

      /**
       * 애니메이션 안정화 디바운스 타이머입니다.
       * @type {number | null}
       */
      let debounceTimer = null;

      /**
       * 감시자를 해제하고 결과를 반환하는 정리 함수입니다.
       *
       * @param {{ status: string, element?: HTMLElement }} result - 반환할 결과 객체
       * @returns {void}
       */
      const finish = (result) => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        clearInterval(pollWatcher);
        if (debounceTimer) clearTimeout(debounceTimer);
        resolve(result);
      };

      /**
       * 이전 회차 버튼의 종료(제거/숨김/비활성화/카운트 증가) 여부를 검증합니다.
       *
       * @returns {boolean} 상태 전환 발생 여부
       */
      const checkTransition = () => {
        if (sawTransition) return true;

        if (!document.contains(prevBtn) || !isElementVisible(prevBtn) || isElementDisabled(prevBtn)) {
          sawTransition = true;
          return true;
        }

        if (prevCount >= 0 && getDailyDrawStatus().current > prevCount) {
          sawTransition = true;
          return true;
        }

        /**
         * 새로 마운트된 활성 버튼 요소입니다.
         * @type {HTMLElement | null}
         */
        const cur = findElementByCleanText(retryClean, true);
        if (cur && cur !== prevBtn) {
          sawTransition = true;
          return true;
        }

        return false;
      };

      /**
       * DOM 변경 이벤트 발생 시 현재 화면 상태를 판별하는 콜백 함수입니다.
       *
       * @returns {void}
       */
      const evaluate = () => {
        if (settled) return;
        if (isUserStopped) return finish({ status: 'USER_CLOSED' });
        if (isDailyFinished()) return finish({ status: 'FINISHED' });
        if (handleInsufficientFlakes()) return finish({ status: 'NO_FLAKES' });
        if (checkAndDismissError()) return finish({ status: 'ERROR' });

        if (!checkTransition()) return;

        /**
         * 전환 완료 후 탐색된 활성 재도전 버튼입니다.
         * @type {HTMLElement | null}
         */
        const readyBtn = findElementByCleanText(retryClean, true);

        if (readyBtn) {
          if (!debounceTimer) {
            debounceTimer = setTimeout(() => {
              debounceTimer = null;
              if (settled) return;
              if (isUserStopped) return finish({ status: 'USER_CLOSED' });
              if (isDailyFinished()) return finish({ status: 'FINISHED' });
              if (handleInsufficientFlakes()) return finish({ status: 'NO_FLAKES' });
              if (checkAndDismissError()) return finish({ status: 'ERROR' });

              /**
               * 안정화 후 최종 확인된 활성 버튼 요소입니다.
               * @type {HTMLElement | null}
               */
              const finalBtn = findElementByCleanText(retryClean, true);
              if (finalBtn) {
                finish({ status: 'SUCCESS', element: finalBtn });
              }
            }, 400);
          }
        } else if (debounceTimer) {
          clearTimeout(debounceTimer);
          debounceTimer = null;
        }
      };

      /**
       * DOM 트리의 생성 및 변경을 실시간 감지하는 옵저버 인스턴스입니다.
       * @type {MutationObserver}
       */
      const observer = new MutationObserver((mutations) => {
        /**
         * 상태 뱃지(#stove-draw-badge) 내부 변경을 제외한 실제 페이지 변경 여부입니다.
         * @type {boolean}
         */
        const hasRelevantMutation = mutations.some((mutation) => {
          /**
           * 변경이 발생한 대상 노드입니다.
           * @type {Node}
           */
          const target = mutation.target;

          /**
           * 대상 엘리먼트 참조입니다.
           * @type {HTMLElement | null}
           */
          const el = target.nodeType === 1 ? target : target.parentElement;

          return !el || !el.closest('#stove-draw-badge');
        });

        if (hasRelevantMutation) {
          evaluate();
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true
      });

      /**
       * 속성 비동기 반영 및 사용자 중단 감시 보조 타이머입니다.
       * @type {number}
       */
      const pollWatcher = setInterval(evaluate, 200);

      /**
       * 최대 응답 대기 타임아웃 타이머입니다.
       * @type {number}
       */
      const timer = setTimeout(() => {
        finish({ status: isUserStopped ? 'USER_CLOSED' : 'TIMEOUT' });
      }, timeoutMs);

      if (!prevBtn) {
        evaluate();
      }
    });
  };

  /**
   * '닫기' 버튼 클릭 이벤트를 감지하는 리스너입니다.
   *
   * @param {MouseEvent} event - 발생한 마우스 클릭 이벤트
   * @returns {void}
   */
  const onCloseClick = (event) => {
    if (!isRunning || isInternalDialogDismissing) return;

    /**
     * 클릭된 요소 기준 가장 가까운 버튼 또는 대화형 태그입니다.
     * @type {HTMLElement | null}
     */
    const button = event.target?.closest?.("button, a, [role='button']");

    if (button) {
      /**
       * 버튼 요소의 정제 텍스트입니다.
       * @type {string}
       */
      const text = cleanText(button.innerText || button.textContent || '');

      /**
       * 웹 접근성 라벨 텍스트입니다.
       * @type {string}
       */
      const aria = cleanText(button.getAttribute('aria-label') || button.getAttribute('title') || '');

      if (text === '닫기' || text === '창닫기' || aria === '닫기') {
        isUserStopped = true;
      }
    }
  };

  /**
   * Esc 키 입력을 감지하는 리스너입니다.
   *
   * @param {KeyboardEvent} event - 키보드 입력 이벤트
   * @returns {void}
   */
  const onKeyDown = (event) => {
    if (!isRunning || isInternalDialogDismissing) return;
    if (event.key === 'Escape' || event.keyCode === 27) {
      isUserStopped = true;
    }
  };

  document.addEventListener('click', onCloseClick, true);
  document.addEventListener('keydown', onKeyDown, true);

  /**
   * 전달받은 옵션(금액, 반복 횟수)에 따라 Stove '한번 더' 뽑기 시퀀스를 실행합니다.
   *
   * @param {string} drawAmount - 뽑기 금액('100' 또는 '1000')
   * @param {number} totalClicks - '한번 더' 반복 실행 횟수
   * @returns {Promise<void>} 실행 완료 프로미스
   *
   * @async
   */
  const executeAutoDraw = async (drawAmount, totalClicks) => {
    if (isRunning) return;
    isRunning = true;
    activeMode = 'capsule';
    isUserStopped = false;

    /**
     * 1,000 플레이크 선택 여부 플래그입니다.
     * @type {boolean}
     */
    const is1000 = drawAmount === '1000';

    /**
     * 표시용 뽑기 금액 문자열입니다.
     * @type {string}
     */
    const targetType = is1000 ? '1,000' : '100';

    /**
     * 초기 뽑기 버튼 정제 텍스트입니다.
     * @type {string}
     */
    const initClean = is1000 ? '1000뽑기' : '100뽑기';

    /**
     * 재도전 버튼 정제 텍스트입니다.
     * @type {string}
     */
    const retryClean = is1000 ? '1000뽑기한번더' : '100뽑기한번더';

    try {
      if (isDailyFinished()) {
        updateStatus('[종료] 오늘 30회 뽑기가 이미 완료되었습니다.', '#2196f3', true);
        return;
      }

      if (handleInsufficientFlakes()) {
        updateStatus('[종료] 보유한 플레이크가 부족합니다.', '#ff9800', true);
        return;
      }

      /**
       * 현재 당일 뽑기 현황 객체입니다.
       * @type {{ current: number, max: number, remaining: number }}
       */
      const status = getDailyDrawStatus();

      if (status.remaining <= 0) {
        updateStatus('[종료] 오늘 뽑기 한도 도달 (' + status.current + '/' + status.max + '회)', '#2196f3', true);
        return;
      }

      /**
       * 현재 대화창이 이미 열려 있는지 여부입니다.
       * @type {boolean}
       */
      const isDialogOpen = !!findElementByCleanText(retryClean, true);

      /**
       * 클릭할 재도전 버튼 참조입니다.
       * @type {HTMLElement | null}
       */
      let currentRetryBtn = null;

      /**
       * 초기 메인 뽑기 버튼 클릭 여부(0 또는 1)입니다.
       * @type {number}
       */
      let initialClickUsed = 0;

      if (!isDialogOpen) {
        /**
         * 초기 뽑기 버튼 요소입니다.
         * @type {HTMLElement | null}
         */
        const initBtn = findElementByCleanText(initClean, true);
        if (!initBtn) {
          updateStatus('[오류] ' + targetType + ' 뽑기 버튼을 찾을 수 없습니다.', '#f44336', true);
          return;
        }

        updateStatus('[초기화] 대화창 생성 이벤트 대기 중...', '#ff9800', false);

        /**
         * 초기 클릭 직전 당일 뽑기 횟수입니다.
         * @type {number}
         */
        const beforeInitCount = status.current;

        /**
         * 초기 대화창 생성 감시 프로미스입니다.
         * @type {Promise<{ status: string, element?: HTMLElement }>}
         */
        const waitInitPromise = observeDrawEvent(retryClean, null, beforeInitCount, 12000);
        triggerClick(initBtn);
        initialClickUsed = 1;

        /**
         * 초기 대화창 생성 결과입니다.
         * @type {{ status: string, element?: HTMLElement }}
         */
        const initResult = await waitInitPromise;

        if (initResult.status === 'USER_CLOSED') {
          updateStatus('[종료] 사용자 요청으로 작업을 중단했습니다.', '#2196f3', true);
          return;
        }
        if (initResult.status === 'FINISHED') {
          updateStatus('[종료] 오늘 30회 뽑기를 완료했습니다!', '#2196f3', true);
          return;
        }
        if (initResult.status === 'NO_FLAKES') {
          updateStatus('[종료] 보유한 플레이크가 부족합니다.', '#ff9800', true);
          return;
        }
        if (initResult.status === 'ERROR') {
          updateStatus('[오류] 서버 통신 중 일시적 오류가 발생했습니다.', '#f44336', true);
          return;
        }
        if (initResult.status !== 'SUCCESS') {
          updateStatus('[오류] 대화창 응답 시간이 초과되었습니다.', '#f44336', true);
          return;
        }

        currentRetryBtn = initResult.element;
      } else {
        currentRetryBtn = findElementByCleanText(retryClean, true);
      }

      /**
       * 성공적으로 완료한 '한번 더' 회차 수입니다.
       * @type {number}
       */
      let completed = 0;

      for (let i = 1; i <= totalClicks; i++) {
        if (isUserStopped) {
          updateStatus('[종료] 작업이 중단되었습니다 (' + completed + '회 완료)', '#2196f3', true);
          return;
        }

        if (!currentRetryBtn || !isElementVisible(currentRetryBtn) || isElementDisabled(currentRetryBtn)) {
          /**
           * 재도전 버튼 활성화 대기 결과입니다.
           * @type {{ status: string, element?: HTMLElement }}
           */
          const waitRes = await observeDrawEvent(retryClean, null, -1, 10000);
          if (waitRes.status === 'USER_CLOSED' || isUserStopped) {
            updateStatus('[종료] 작업이 중단되었습니다 (' + completed + '회 완료)', '#2196f3', true);
            return;
          }
          if (waitRes.status === 'FINISHED') {
            updateStatus('[종료] 오늘 30회 뽑기를 모두 완료했습니다!', '#2196f3', true);
            return;
          }
          if (waitRes.status === 'NO_FLAKES') {
            updateStatus('[종료] 보유 플레이크 부족 (' + completed + '회 완료)', '#ff9800', true);
            return;
          }
          if (waitRes.status !== 'SUCCESS') {
            updateStatus('[오류] 버튼을 찾지 못해 중단되었습니다 (' + completed + '회 완료)', '#f44336', true);
            return;
          }
          currentRetryBtn = waitRes.element;
        }

        /**
         * 클릭 대상 버튼 요소입니다.
         * @type {HTMLElement}
         */
        const clickedBtn = currentRetryBtn;

        /**
         * 클릭 직전 누적 뽑기 횟수입니다.
         * @type {number}
         */
        const beforeClickCount = getDailyDrawStatus().current;

        /**
         * 다음 회차 버튼 생성 감시 프로미스입니다.
         * @type {Promise<{ status: string, element?: HTMLElement }>}
         */
        const nextEventPromise = observeDrawEvent(retryClean, clickedBtn, beforeClickCount, 10000);

        triggerClick(clickedBtn);
        currentRetryBtn = null;
        completed++;
        updateStatus('[진행 중] ' + targetType + ' 한번 더: ' + completed + ' / ' + totalClicks + '회', '#4caf50', false);

        /**
         * 다음 회차 결과 수신 객체입니다.
         * @type {{ status: string, element?: HTMLElement }}
         */
        const nextRes = await nextEventPromise;

        if (nextRes.status === 'USER_CLOSED' || isUserStopped) {
          updateStatus('[종료] 작업이 중단되었습니다 (' + completed + '회 완료)', '#2196f3', true);
          return;
        }
        if (nextRes.status === 'FINISHED') {
          updateStatus('[종료] 오늘 30회 뽑기를 모두 완료했습니다!', '#2196f3', true);
          return;
        }
        if (nextRes.status === 'NO_FLAKES') {
          updateStatus('[종료] 보유 플레이크 부족 (' + completed + '회 완료)', '#ff9800', true);
          return;
        }
        if (nextRes.status === 'ERROR') {
          updateStatus('[오류] 서버 응답 오류로 중단되었습니다 (' + completed + '회 완료)', '#f44336', true);
          return;
        }
        if (nextRes.status === 'SUCCESS') {
          currentRetryBtn = nextRes.element;
        } else {
          updateStatus('[오류] 응답 시간 초과 (' + completed + '회 완료)', '#f44336', true);
          return;
        }
      }

      /**
       * 작업 종료 후 재측정한 뽑기 현황입니다.
       * @type {{ current: number, max: number, remaining: number }}
       */
      const refreshed = getDailyDrawStatus();

      /**
       * 시작 잔여 횟수에서 실제 실행 횟수를 차감한 계산값입니다.
       * @type {number}
       */
      const calculatedRemaining = Math.max(0, status.remaining - initialClickUsed - completed);

      /**
       * 최종 남은 횟수입니다.
       * @type {number}
       */
      const actualRemaining = Math.min(refreshed.remaining, calculatedRemaining);

      if (actualRemaining > 0 && !isDailyFinished()) {
        updateStatus('[완료] ' + completed + '회 실행 완료 (남은 횟수: ' + actualRemaining + '회)', '#2196f3', true);
      } else {
        updateStatus('[종료] 오늘 30회 뽑기를 모두 완료했습니다!', '#2196f3', true);
      }
    } catch (error) {
      console.error(error);
      updateStatus('[오류 발생] ' + (error.message || error), '#f44336', true);
    } finally {
      isRunning = false;
      activeMode = null;
      badgeRemoveTimer = setTimeout(() => {
        /**
         * 종료 후 제거할 상태 뱃지 요소입니다.
         * @type {HTMLElement | null}
         */
        const badge = document.getElementById('stove-draw-badge');
        if (badge) badge.remove();
        badgeRemoveTimer = null;
      }, isUserStopped ? 1500 : 4000);
    }
  };

  /**
   * 보상 수령('받기') 버튼으로 인식할 정제 텍스트 집합입니다.
   * @type {Set<string>}
   */
  const CLAIM_BUTTON_TEXTS = new Set(['받기', '보상받기', '플레이크받기', '수령하기']);

  /**
   * 대화창 내부에서 닫기/확인 동작으로 인식할 버튼 정제 텍스트 집합입니다.
   * @type {Set<string>}
   */
  const DIALOG_CLOSE_TEXTS = new Set(['확인', '닫기', '창닫기', '보상확인', 'ok']);

  /**
   * 주어진 텍스트가 '받기' 계열 버튼 문구인지 판별합니다.
   *
   * @param {string} text - 원본 버튼 텍스트
   * @returns {boolean} 받기 버튼 여부
   */
  const isClaimButtonText = (text) => {
    return CLAIM_BUTTON_TEXTS.has(cleanText(text));
  };

  /**
   * 백그라운드 서비스 워커에 메시지를 안전하게 전송합니다.
   *
   * @param {string} type - 메시지 타입
   * @param {object} [payload] - 전달 데이터
   * @returns {Promise<any>} 응답 객체 또는 null
   * @async
   */
  const sendBgMessage = async (type, payload) => {
    try {
      return await chrome.runtime.sendMessage({ type, payload });
    } catch (err) {
      return null;
    }
  };

  /**
   * 지정된 조건 함수를 만족하는 활성 버튼을 DOM 순서대로 모두 탐색합니다.
   *
   * @param {(cleanedText: string) => boolean} textPredicate - 정제 텍스트 판별 함수
   * @param {ParentNode} [root=document] - 탐색 루트 노드
   * @returns {HTMLElement[]} 클릭 가능한 버튼 배열
   */
  const findButtonsByPredicate = (textPredicate, root = document) => {
    const interactiveCandidates = Array.from(root.querySelectorAll("button, a, [role='button']"));
    const uniqueTargets = [];
    const seen = new Set();

    for (const el of interactiveCandidates) {
      if (!isElementVisible(el) || isElementDisabled(el)) continue;
      if (!textPredicate(cleanText(el.innerText || el.textContent))) continue;

      const target = el.closest("button, a, [role='button']") || el;
      if (!seen.has(target)) {
        seen.add(target);
        uniqueTargets.push(target);
      }
    }

    if (uniqueTargets.length > 0) {
      return uniqueTargets;
    }

    // 표준 버튼 태그가 아닌 커스텀 요소(div, span)로 구현된 경우 보조 탐색
    const fallbackCandidates = Array.from(root.querySelectorAll('div, span'));
    for (const el of fallbackCandidates) {
      if (!isElementVisible(el) || isElementDisabled(el)) continue;
      if (!textPredicate(cleanText(el.innerText || el.textContent))) continue;

      const hasMatchingChild = Array.from(el.children).some((child) =>
        textPredicate(cleanText(child.innerText || child.textContent))
      );
      if (hasMatchingChild) continue;

      const target = el.closest("button, a, [role='button']") || el;
      if (!seen.has(target)) {
        seen.add(target);
        uniqueTargets.push(target);
      }
    }

    return uniqueTargets;
  };

  /**
   * 화면에 노출된 활성 상태의 '미션하기' 버튼을 DOM 순서대로 모두 탐색합니다.
   *
   * @returns {HTMLElement[]} 클릭 가능한 '미션하기' 버튼 배열
   */
  const findMissionButtons = () => {
    return findButtonsByPredicate((cleaned) => cleaned === '미션하기');
  };

  /**
   * 화면에 노출된 활성 상태의 '받기' 계열 버튼을 DOM 순서대로 모두 탐색합니다.
   *
   * @param {ParentNode} [root=document] - 탐색 루트 노드
   * @returns {HTMLElement[]} 클릭 가능한 '받기' 버튼 배열
   */
  const findClaimButtons = (root = document) => {
    return findButtonsByPredicate((cleaned) => CLAIM_BUTTON_TEXTS.has(cleaned), root);
  };

  /**
   * 미션 버튼이 속한 미션 카드 행 컨테이너 요소를 찾습니다.
   *
   * @param {HTMLElement | null} button - 미션하기 또는 받기 버튼 요소
   * @returns {HTMLElement | null} 미션 카드 컨테이너 요소
   */
  const getMissionCardElement = (button) => {
    if (!button) return null;

    let current = button.parentElement;
    let depth = 0;

    while (current && current !== document.body && depth < 6) {
      const cleaned = cleanText(current.innerText || current.textContent);
      if (cleaned.length >= 15 && cleaned.length <= 300) {
        return current;
      }
      current = current.parentElement;
      depth++;
    }

    return null;
  };

  /**
   * 미션 버튼이 속한 미션 카드 행의 고유 식별 텍스트 키를 추출합니다.
   * 버튼 텍스트('미션하기' / '받기')가 전환되어도 동일한 키가 나오도록 끝부분 버튼 텍스트를 분리합니다.
   *
   * @param {HTMLElement | null} button - 미션하기 또는 받기 버튼 요소
   * @returns {string | null} 카드 식별 키 또는 null
   */
  const getMissionCardKey = (button) => {
    const cardEl = getMissionCardElement(button);
    if (!cardEl) return null;

    const cardClean = cleanText(cardEl.innerText || cardEl.textContent);
    const btnClean = cleanText(button?.innerText || button?.textContent);

    if (btnClean && cardClean.endsWith(btnClean)) {
      return cardClean.slice(0, -btnClean.length);
    }

    return cardClean.replace(/(미션하기|보상받기|플레이크받기|수령하기|받기|참여완료|미션완료|완료)$/, '');
  };

  /**
   * 현재 페이지 내부에 떠 있는 모달/대화창 요소를 탐색합니다.
   * 상시 고정 위젯(예: 실시간 댓글) 및 상태 뱃지는 제외합니다.
   *
   * @returns {HTMLElement[]} 화면에 노출된 모달 대화창 요소 목록
   */
  const findVisibleMissionDialogs = () => {
    const selector =
      '[role="dialog"], [aria-modal="true"], dialog[open], [class*="modal" i], [class*="dialog" i], [class*="popup" i], [class*="layer" i]';
    const candidates = Array.from(document.querySelectorAll(selector));
    const dialogs = [];

    for (const el of candidates) {
      if (!isElementVisible(el)) continue;
      if (el.id === 'stove-draw-badge' || el.closest?.('#stove-draw-badge')) continue;

      const textClean = cleanText(el.innerText || el.textContent);
      // 우측 하단 실시간 댓글 등 상시 플로팅 위젯 제외
      if (textClean.includes('실시간댓글') && !el.matches?.('[role="dialog"], [aria-modal="true"], dialog[open]')) {
        continue;
      }

      const isExplicitDialog = Boolean(el.matches?.('[role="dialog"], [aria-modal="true"], dialog[open]'));
      if (!isExplicitDialog) {
        const style = window.getComputedStyle(el);
        const zIndex = parseInt(style.zIndex, 10);
        const rect = el.getBoundingClientRect();
        const isFloatingOverlay =
          style.position === 'fixed' &&
          !Number.isNaN(zIndex) &&
          zIndex >= 100 &&
          rect.width >= 180 &&
          rect.height >= 80;
        if (!isFloatingOverlay) continue;
      }

      dialogs.push(el);
    }

    // 중첩된 모달 요소가 함께 잡힌 경우 안쪽(가장 구체적인) 다이얼로그를 우선
    return dialogs.filter((el) => !dialogs.some((other) => other !== el && el.contains(other)));
  };

  /**
   * 모달 대화창 내부에서 닫기 또는 확인 버튼을 찾아 반환합니다.
   *
   * @param {HTMLElement} dialogEl - 모달 대화창 요소
   * @returns {HTMLElement | null} 닫기/확인 버튼 요소 또는 null
   */
  const findDialogDismissButton = (dialogEl) => {
    const buttons = Array.from(dialogEl.querySelectorAll("button, a, [role='button']"));
    const visibleButtons = buttons.filter((el) => isElementVisible(el) && !isElementDisabled(el));

    // 1순위: 텍스트가 '확인', '닫기', '창닫기' 등인 버튼
    const byText = visibleButtons.find((el) => {
      const cleaned = cleanText(el.innerText || el.textContent).toLowerCase();
      return DIALOG_CLOSE_TEXTS.has(cleaned);
    });
    if (byText) return byText;

    // 2순위: aria-label 또는 title이 닫기/close인 아이콘(X) 버튼
    const byAria = visibleButtons.find((el) => {
      const aria = cleanText(el.getAttribute('aria-label') || el.getAttribute('title') || '').toLowerCase();
      return aria === '닫기' || aria === '창닫기' || aria === 'close' || aria.includes('닫기');
    });
    if (byAria) return byAria;

    return null;
  };

  /**
   * 페이지 내부에 열려 있는 미션 관련 모달/대화창을 안전하게 닫습니다.
   *
   * @returns {Promise<number>} 닫은 대화창 개수
   * @async
   */
  const dismissMissionDialogs = async () => {
    let closedCount = 0;

    for (let attempt = 0; attempt < 3; attempt++) {
      const dialogs = findVisibleMissionDialogs();
      if (dialogs.length === 0) break;

      let dismissedInRound = false;

      for (const dialogEl of dialogs) {
        const dismissBtn = findDialogDismissButton(dialogEl);
        if (dismissBtn) {
          isInternalDialogDismissing = true;
          try {
            triggerClick(dismissBtn);
          } finally {
            isInternalDialogDismissing = false;
          }
          closedCount++;
          dismissedInRound = true;
        }
      }

      if (!dismissedInRound) {
        // 명시적 닫기 버튼이 없는 모달은 Escape 키 이벤트로 안전하게 닫기 시도
        const topDialog = dialogs[dialogs.length - 1];
        if (topDialog && topDialog.matches?.('[role="dialog"], [aria-modal="true"], dialog[open]')) {
          isInternalDialogDismissing = true;
          try {
            if (typeof topDialog.close === 'function') {
              topDialog.close();
            } else {
              document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
            }
          } catch (err) {
            // 무시
          } finally {
            isInternalDialogDismissing = false;
          }
          closedCount++;
        }
        break;
      }

      await waitWithCancel(250);
      if (isUserStopped) break;
    }

    return closedCount;
  };

  /**
   * 추적 중인 미션 대상에 대응하는 활성 '받기' 버튼을 3중 전략으로 탐색합니다.
   * 1순위: 원래 클릭한 동일 버튼 엘리먼트의 텍스트가 '받기'로 변경된 경우
   * 2순위: 원래 미션 카드 컨테이너 내부에 새 '받기' 버튼이 렌더링된 경우
   * 3순위: DOM 리렌더링 후 카드 식별 키가 일치하는 새 '받기' 버튼이 나타난 경우
   *
   * @param {{ buttonRef: HTMLElement | null, cardElement: HTMLElement | null, cardKey: string | null }} target - 추적 대상
   * @param {WeakSet<HTMLElement>} claimedElements - 이미 클릭한 받기 버튼 집합
   * @returns {HTMLElement | null} 매칭된 '받기' 버튼 또는 null
   */
  const resolveClaimButtonForTarget = (target, claimedElements) => {
    // 1순위: 동일 엘리먼트 텍스트 전환 확인
    const ref = target.buttonRef;
    if (
      ref &&
      document.contains(ref) &&
      isElementVisible(ref) &&
      !isElementDisabled(ref) &&
      !claimedElements.has(ref) &&
      isClaimButtonText(ref.innerText || ref.textContent)
    ) {
      return ref;
    }

    // 2순위: 동일 카드 컨테이너 내부 탐색
    const cardEl = target.cardElement;
    if (cardEl && document.contains(cardEl)) {
      const inCard = findClaimButtons(cardEl).find((btn) => !claimedElements.has(btn));
      if (inCard) return inCard;
    }

    // 3순위: 전체 문서에서 카드 키 일치 탐색 (리렌더링 대응)
    if (target.cardKey) {
      const matched = findClaimButtons().find(
        (btn) => !claimedElements.has(btn) && getMissionCardKey(btn) === target.cardKey
      );
      if (matched) return matched;
    }

    return null;
  };

  /**
   * 추적 대상들 중 하나라도 '받기' 상태로 전환될 때까지 대기합니다.
   *
   * @param {Array<{ buttonRef: HTMLElement | null, cardElement: HTMLElement | null, cardKey: string | null, claimed: boolean }>} targets - 추적 대상 목록
   * @param {WeakSet<HTMLElement>} claimedElements - 이미 수령한 버튼 집합
   * @param {number} [timeoutMs=4500] - 최대 대기 시간(밀리초)
   * @returns {Promise<boolean>} 하나라도 준비되면 true, 타임아웃/중단 시 false
   */
  const waitForAnyTrackedClaimReady = (targets, claimedElements, timeoutMs = 4500) => {
    const hasReadyTarget = () =>
      targets.some((t) => !t.claimed && !!resolveClaimButtonForTarget(t, claimedElements));

    if (hasReadyTarget()) {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (result) => {
        if (settled) return;
        settled = true;
        if (observer) observer.disconnect();
        clearInterval(pollTimer);
        clearTimeout(timeoutTimer);
        resolve(result);
      };

      const check = () => {
        if (isUserStopped) return done(false);
        if (hasReadyTarget()) return done(true);
      };

      let observer = null;
      if (typeof MutationObserver !== 'undefined' && document.body) {
        observer = new MutationObserver(check);
        try {
          observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true
          });
        } catch (err) {
          observer = null;
        }
      }

      const pollTimer = setInterval(check, 250);
      const timeoutTimer = setTimeout(() => done(false), timeoutMs);
    });
  };

  /**
   * 데일리 미션 페이지에서 'N/M 데일리 미션 달성' 현황 및 활성 '미션하기'/'받기' 버튼 수를 조회합니다.
   *
   * @returns {{ completed: number | null, total: number | null, availableCount: number, claimableCount: number, isRunning: boolean }} 데일리 미션 상태 객체
   */
  const getDailyMissionStatus = () => {
    const bodyText = document.body.innerText || '';
    const matchBefore = bodyText.match(/(\d+)\s*\/\s*(\d+)\s*데일리\s*미션\s*달성/);
    const matchAfter = bodyText.match(/데일리\s*미션\s*달성[\s|:·-]*(\d+)\s*\/\s*(\d+)/);
    const match = matchBefore || matchAfter;

    const availableCount = findMissionButtons().length;
    const claimableCount = findClaimButtons().length;

    if (match) {
      return {
        completed: parseInt(match[1], 10),
        total: parseInt(match[2], 10),
        availableCount,
        claimableCount,
        isRunning: isRunning && activeMode === 'mission'
      };
    }

    return {
      completed: null,
      total: null,
      availableCount,
      claimableCount,
      isRunning: isRunning && activeMode === 'mission'
    };
  };

  /**
   * 사용자 중단 요청을 감지하면서 지정된 밀리초 동안 대기합니다.
   *
   * @param {number} ms - 대기 시간(밀리초)
   * @returns {Promise<boolean>} 정상 대기 완료 시 true, 중단 시 false
   */
  const waitWithCancel = (ms) => {
    return new Promise((resolve) => {
      const startedAt = Date.now();
      const checkInterval = setInterval(() => {
        if (isUserStopped) {
          clearInterval(checkInterval);
          resolve(false);
          return;
        }
        if (Date.now() - startedAt >= ms) {
          clearInterval(checkInterval);
          resolve(true);
        }
      }, 100);
    });
  };

  /**
   * 데일리 미션 페이지에서 지정된 개수만큼 '미션하기' 버튼을 1초 간격으로 순차 클릭하고,
   * 옵션에 따라 새로 열린 창·대화창을 정리한 뒤 클릭한 대상의 '받기' 버튼까지 이어서 클릭합니다.
   *
   * @param {number} targetCount - 클릭할 미션 개수 (기본 6개)
   * @param {{ autoClaim?: boolean, autoCloseWindows?: boolean }} [options] - 실행 옵션
   * @returns {Promise<void>} 실행 완료 프로미스
   *
   * @async
   */
  const executeDailyMissions = async (targetCount, options = {}) => {
    if (isRunning) return;
    isRunning = true;
    activeMode = 'mission';
    isUserStopped = false;

    const requestedCount = Math.max(1, Number(targetCount) || 6);
    const autoClaim = options.autoClaim !== false;
    const autoCloseWindows = options.autoCloseWindows !== false;

    let missionClickedCount = 0;
    let claimedCount = 0;
    let closedDialogsCount = 0;
    let closedTabsCount = 0;

    try {
      await sendBgMessage('MISSION_SESSION_START', { autoCloseTabs: autoCloseWindows });

      const initialButtons = findMissionButtons();

      // '미션하기' 버튼이 없더라도 이미 전환된 '받기' 버튼이 있고 autoClaim이 켜져 있으면 바로 수령 지원
      if (initialButtons.length === 0) {
        if (autoClaim) {
          const existingClaimBtns = findClaimButtons().slice(0, requestedCount);
          if (existingClaimBtns.length > 0) {
            for (let i = 0; i < existingClaimBtns.length; i++) {
              if (isUserStopped) {
                updateStatus('[종료] 보상 받기가 중단되었습니다 (' + claimedCount + '회 완료)', '#2196f3', true, 'mission');
                return;
              }
              const btn = existingClaimBtns[i];
              if (document.contains(btn) && isElementVisible(btn) && !isElementDisabled(btn)) {
                try {
                  btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                } catch (e) {}
                triggerClick(btn);
                claimedCount++;
                updateStatus(
                  '[진행 중] 데일리 미션 보상 받기 (' + claimedCount + ' / ' + existingClaimBtns.length + '회)',
                  '#4caf50',
                  false,
                  'mission'
                );
                if (autoCloseWindows) {
                  await waitWithCancel(300);
                  if (!isUserStopped) {
                    closedDialogsCount += await dismissMissionDialogs();
                  }
                }
                if (i < existingClaimBtns.length - 1) {
                  const keep = await waitWithCancel(700);
                  if (!keep || isUserStopped) {
                    updateStatus('[종료] 보상 받기가 중단되었습니다 (' + claimedCount + '회 완료)', '#2196f3', true, 'mission');
                    return;
                  }
                }
              }
            }
            updateStatus('[완료] 데일리 미션 보상 ' + claimedCount + '개 받기 완료!', '#2196f3', true, 'mission');
            return;
          }
        }

        updateStatus("[종료] 클릭 가능한 '미션하기' 버튼을 찾을 수 없습니다.", '#ff9800', true, 'mission');
        return;
      }

      // === Phase 1: '미션하기' 순차 클릭 & 대상 3중 추적 ===
      const totalToClick = Math.min(requestedCount, initialButtons.length);
      const clickedElements = new WeakSet();
      const clickedCardKeys = new Set();
      const trackedTargets = [];

      for (let i = 0; i < totalToClick; i++) {
        if (isUserStopped) {
          updateStatus('[종료] 데일리 미션 참가가 중단되었습니다 (' + missionClickedCount + '회 완료)', '#2196f3', true, 'mission');
          return;
        }

        let targetBtn = initialButtons[i];
        const isSnapshotValid =
          targetBtn &&
          document.contains(targetBtn) &&
          isElementVisible(targetBtn) &&
          !isElementDisabled(targetBtn) &&
          cleanText(targetBtn.innerText || targetBtn.textContent) === '미션하기' &&
          !clickedElements.has(targetBtn);

        if (!isSnapshotValid) {
          const freshButtons = findMissionButtons();
          targetBtn =
            freshButtons.find((btn) => {
              if (clickedElements.has(btn)) return false;
              const key = getMissionCardKey(btn);
              return !key || !clickedCardKeys.has(key);
            }) || null;
        }

        if (!targetBtn) {
          break;
        }

        try {
          targetBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } catch (e) {
          // 스크롤 불가 환경 무시
        }

        const cardElement = getMissionCardElement(targetBtn);
        const cardKey = getMissionCardKey(targetBtn);
        clickedElements.add(targetBtn);
        if (cardKey) {
          clickedCardKeys.add(cardKey);
        }

        trackedTargets.push({
          buttonRef: targetBtn,
          cardElement,
          cardKey,
          claimed: false
        });

        await sendBgMessage('MISSION_CLICK_PING');
        triggerClick(targetBtn);
        missionClickedCount++;

        updateStatus(
          '[진행 중] 데일리 미션 참가하기 (' + missionClickedCount + ' / ' + totalToClick + '회)',
          '#4caf50',
          false,
          'mission'
        );

        // 미션 클릭 직후 페이지 내 모달/대화창이 나타난 경우 정리
        if (autoCloseWindows) {
          const keepAfterClick = await waitWithCancel(250);
          if (!keepAfterClick || isUserStopped) {
            updateStatus('[종료] 데일리 미션 참가가 중단되었습니다 (' + missionClickedCount + '회 완료)', '#2196f3', true, 'mission');
            return;
          }
          closedDialogsCount += await dismissMissionDialogs();
        }

        if (i < totalToClick - 1) {
          const remainingDelay = autoCloseWindows ? 750 : 1000;
          const keepGoing = await waitWithCancel(remainingDelay);
          if (!keepGoing || isUserStopped) {
            updateStatus('[종료] 데일리 미션 참가가 중단되었습니다 (' + missionClickedCount + '회 완료)', '#2196f3', true, 'mission');
            return;
          }
        }
      }

      // === Phase 1.5: 새로 열린 미션 탭/팝업 창 정리 및 원래 탭 포커스 복귀 ===
      if (autoCloseWindows && !isUserStopped) {
        updateStatus('[정리 중] 열린 미션 창을 정리하고 원래 화면으로 복귀합니다...', '#ff9800', false, 'mission');
        const waitRes = await sendBgMessage('MISSION_WAIT_AND_CLOSE_TABS', { maxWaitMs: 3500 });
        if (waitRes && typeof waitRes.closedCount === 'number') {
          closedTabsCount = waitRes.closedCount;
        }
        closedDialogsCount += await dismissMissionDialogs();
      }

      // === Phase 2: 클릭한 대상에 대한 '받기' 이어서 클릭 ===
      if (autoClaim && !isUserStopped && trackedTargets.length > 0) {
        updateStatus("[대기 중] 완료된 미션의 '받기' 버튼 전환을 확인합니다...", '#ff9800', false, 'mission');

        const claimedElements = new WeakSet();
        const claimOnePass = async () => {
          let claimedInPass = 0;

          for (const target of trackedTargets) {
            if (isUserStopped) return -1;
            if (target.claimed) continue;

            const claimBtn = resolveClaimButtonForTarget(target, claimedElements);
            if (!claimBtn) continue;

            try {
              claimBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            } catch (e) {}

            claimedElements.add(claimBtn);
            target.claimed = true;
            triggerClick(claimBtn);
            claimedCount++;
            claimedInPass++;

            updateStatus(
              "[진행 중] 미션 보상 '받기' 클릭 (" + claimedCount + ' / ' + trackedTargets.length + '회)',
              '#4caf50',
              false,
              'mission'
            );

            if (autoCloseWindows) {
              const keepAfterClaim = await waitWithCancel(300);
              if (!keepAfterClaim || isUserStopped) return -1;
              closedDialogsCount += await dismissMissionDialogs();
            }

            const hasMorePending = trackedTargets.some((t) => !t.claimed);
            if (hasMorePending) {
              const keepNext = await waitWithCancel(autoCloseWindows ? 500 : 800);
              if (!keepNext || isUserStopped) return -1;
            }
          }

          return claimedInPass;
        };

        // 1차 전환 대기 및 수령
        const ready = await waitForAnyTrackedClaimReady(trackedTargets, claimedElements, 4500);
        if (isUserStopped) {
          updateStatus(
            '[종료] 작업이 중단되었습니다 (참가 ' + missionClickedCount + '개, 받기 ' + claimedCount + '개)',
            '#2196f3',
            true,
            'mission'
          );
          return;
        }

        if (ready) {
          const pass1 = await claimOnePass();
          if (pass1 === -1 || isUserStopped) {
            updateStatus(
              '[종료] 작업이 중단되었습니다 (참가 ' + missionClickedCount + '개, 받기 ' + claimedCount + '개)',
              '#2196f3',
              true,
              'mission'
            );
            return;
          }

          // 네트워크 지연으로 늦게 '받기'로 바뀐 미션이 있다면 1회 재확인 수령
          const hasRemaining = trackedTargets.some((t) => !t.claimed);
          if (hasRemaining && !isUserStopped) {
            const readyRetry = await waitForAnyTrackedClaimReady(trackedTargets, claimedElements, 2000);
            if (readyRetry && !isUserStopped) {
              const pass2 = await claimOnePass();
              if (pass2 === -1 || isUserStopped) {
                updateStatus(
                  '[종료] 작업이 중단되었습니다 (참가 ' + missionClickedCount + '개, 받기 ' + claimedCount + '개)',
                  '#2196f3',
                  true,
                  'mission'
                );
                return;
              }
            }
          }
        }
      }

      // 최종 잔여 창/대화창 정리 및 세션 종료
      const endRes = await sendBgMessage('MISSION_SESSION_END', { cleanupRemaining: autoCloseWindows });
      if (endRes && typeof endRes.closedCount === 'number') {
        closedTabsCount = Math.max(closedTabsCount, endRes.closedCount);
      }
      if (autoCloseWindows && !isUserStopped) {
        closedDialogsCount += await dismissMissionDialogs();
      }

      const summaryParts = ['참가 ' + missionClickedCount + '개'];
      if (autoClaim) {
        summaryParts.push('받기 ' + claimedCount + '개');
      }
      const totalCleaned = closedTabsCount + closedDialogsCount;
      if (autoCloseWindows && totalCleaned > 0) {
        summaryParts.push('창 정리 ' + totalCleaned + '건');
      }

      updateStatus('[완료] 데일리 미션 완료 (' + summaryParts.join(' · ') + ')', '#2196f3', true, 'mission');
    } catch (error) {
      console.error(error);
      updateStatus('[오류 발생] ' + (error.message || error), '#f44336', true, 'mission');
    } finally {
      await sendBgMessage('MISSION_SESSION_END', { cleanupRemaining: autoCloseWindows && !isUserStopped });
      isRunning = false;
      activeMode = null;
      badgeRemoveTimer = setTimeout(() => {
        const badge = document.getElementById('stove-draw-badge');
        if (badge) badge.remove();
        badgeRemoveTimer = null;
      }, isUserStopped ? 1500 : 4000);
    }
  };

  // 확장 프로그램 팝업으로부터 메시지 수신
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'GET_STATUS') {
      /**
       * 현재 뽑기 현황입니다.
       * @type {{ current: number, max: number, remaining: number }}
       */
      const status = getDailyDrawStatus();

      /**
       * 현재 대화창이 열려 있는지 여부입니다.
       * @type {boolean}
       */
      const isDialogOpen = !!(
        findElementByCleanText('100뽑기한번더', true) ||
        findElementByCleanText('1000뽑기한번더', true)
      );

      sendResponse({
        ...status,
        isDialogOpen,
        isRunning: isRunning && activeMode === 'capsule'
      });
      return true;
    }

    if (message.type === 'START_DRAW') {
      const { drawAmount, retryCount } = message.payload || {};
      executeAutoDraw(drawAmount || '100', Number(retryCount) || 0);
      sendResponse({ started: true });
      return true;
    }

    if (message.type === 'STOP_DRAW') {
      isUserStopped = true;
      sendResponse({ stopped: true });
      return true;
    }

    if (message.type === 'GET_MISSION_STATUS') {
      sendResponse(getDailyMissionStatus());
      return true;
    }

    if (message.type === 'START_MISSION') {
      const { missionCount, autoClaim, autoCloseWindows } = message.payload || {};
      executeDailyMissions(Number(missionCount) || 6, {
        autoClaim: autoClaim !== false,
        autoCloseWindows: autoCloseWindows !== false
      });
      sendResponse({ started: true });
      return true;
    }

    if (message.type === 'STOP_MISSION') {
      isUserStopped = true;
      sendResponse({ stopped: true });
      return true;
    }
  });
})();
