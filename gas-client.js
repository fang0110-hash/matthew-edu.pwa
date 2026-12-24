/**
 * =========================================================================
 * gas-client.js — 讓原本使用 google.script.run 的 6 個 HTML 頁面
 * 無痛在 GitHub + Vercel 獨立託管環境中呼叫 Google Apps Script 後端！
 * 強化項目：
 *   1. 加入 25 秒逾時保護與 cache: 'no-store'，避免連線卡死或被舊快取干擾
 *   2. 離線時立即回報，不再無效重試
 *   3. 驗證 localStorage 內的自訂 GAS 網址格式並提供 resetGasApiUrl()
 *   4. 自動偵測授權失效並廣播 matthew-gas-status 事件，供導覽列亮燈提醒
 *   5. 提供 testGasConnection()，點擊「已完成授權」後可即時驗證連線
 * =========================================================================
 */
(function () {
  'use strict';

  // 已填入您部署 ApiBridge.gs 後取得的 GAS /exec 網址
  var DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbyISFmMHeN1A1kuKXxwNAQ-7Brq-_ixU5IG3CH7nb-1eDznSCT_HG1_vftRABsrzkb_/exec';
  var FETCH_TIMEOUT_MS = 25000;

  window.__GAS_AUTH_NEEDED__ = false;
  window.__LAST_GAS_ERROR__ = '';

  function isAuthLikeError(msg) {
    return /failed to fetch|非 json|授權|auth|login|permission|access|401|403/i.test(String(msg || ''));
  }

  function notifyGasStatus(ok, errMsg) {
    var authNeeded = !ok && isAuthLikeError(errMsg);
    window.__GAS_AUTH_NEEDED__ = authNeeded;
    if (ok) window.__LAST_GAS_OK_AT__ = Date.now();
    try {
      window.dispatchEvent(new CustomEvent('matthew-gas-status', {
        detail: {
          ok: !!ok,
          authNeeded: authNeeded,
          error: String(errMsg || ''),
          ts: Date.now()
        }
      }));
    } catch (e) {}
  }

  function isValidGasUrl(url) {
    var s = String(url || '').trim();
    return s.indexOf('https://script.google.com/macros/s/') === 0;
  }

  window.getGasApiUrl = function () {
    try {
      var saved = localStorage.getItem('MATTHEW_GAS_API_URL');
      if (isValidGasUrl(saved)) return saved.trim();
    } catch (e) {}
    return DEFAULT_GAS_URL;
  };

  window.setGasApiUrl = function (url) {
    try {
      var clean = String(url || '').trim();
      if (isValidGasUrl(clean)) localStorage.setItem('MATTHEW_GAS_API_URL', clean);
      else localStorage.removeItem('MATTHEW_GAS_API_URL');
    } catch (e) {}
  };

  window.resetGasApiUrl = function () {
    try { localStorage.removeItem('MATTHEW_GAS_API_URL'); } catch (e) {}
  };

  // 建立與原生 google.script.run 100% 相同語法的 Proxy
  function createRunner(successHandler, failureHandler) {
    return new Proxy({}, {
      get: function (target, prop) {
        if (prop === 'withSuccessHandler') {
          return function (fn) { return createRunner(fn, failureHandler); };
        }
        if (prop === 'withFailureHandler') {
          return function (fn) { return createRunner(successHandler, fn); };
        }
        if (prop === 'withUserObject') {
          return function () { return createRunner(successHandler, failureHandler); };
        }

        // 呼叫任意 GAS 後端函式
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var apiUrl = window.getGasApiUrl();

          if (!isValidGasUrl(apiUrl)) {
            var configErr = new Error('尚未設定有效的 GAS API 網址');
            window.__LAST_GAS_ERROR__ = configErr.message;
            if (failureHandler) failureHandler(configErr);
            return;
          }

          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            var offlineErr = new Error('目前裝置處於離線狀態，請檢查網路連線');
            window.__LAST_GAS_ERROR__ = offlineErr.message;
            if (failureHandler) failureHandler(offlineErr);
            return;
          }

          // 使用 text/plain + credentials: omit 避免 CORS 預檢與 Google 多帳號重導向錯誤
          function attemptFetch(retriesLeft) {
            var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
            var timerId = controller
              ? setTimeout(function () { controller.abort(); }, FETCH_TIMEOUT_MS)
              : null;

            fetch(apiUrl, {
              method: 'POST',
              mode: 'cors',
              cache: 'no-store',
              redirect: 'follow',
              credentials: 'omit',
              signal: controller ? controller.signal : undefined,
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ action: String(prop), args: args })
            })
              .then(function (res) {
                return res.text().then(function (text) {
                  try {
                    return JSON.parse(text);
                  } catch (parseErr) {
                    throw new Error('GAS 回傳非 JSON（請確認 ApiBridge.gs 已以「誰可以存取：所有人」重新部署新版本）');
                  }
                });
              })
              .then(function (json) {
                if (timerId) clearTimeout(timerId);
                if (json && json.ok) {
                  window.__LAST_GAS_ERROR__ = '';
                  notifyGasStatus(true, '');
                  if (successHandler) successHandler(json.data);
                } else {
                  var msg = (json && json.error) || 'GAS 後端執行錯誤';
                  if (retriesLeft > 0 && /忙碌中|busy|timeout|逾時/i.test(msg)) {
                    setTimeout(function () { attemptFetch(retriesLeft - 1); }, 1200);
                    return;
                  }
                  window.__LAST_GAS_ERROR__ = msg;
                  notifyGasStatus(false, msg);
                  if (failureHandler) failureHandler(new Error(msg));
                }
              })
              .catch(function (err) {
                if (timerId) clearTimeout(timerId);
                var isAbort = err && err.name === 'AbortError';
                var errObj = isAbort ? new Error('GAS 連線逾時（超過 25 秒無回應）') : err;
                var msg = (errObj && errObj.message) || String(errObj);

                // 若剛斷線或已回傳非 JSON 錯誤頁，直接回報不重複打無效請求
                var isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
                var canRetry = retriesLeft > 0 && isOnline && !/非 JSON/i.test(msg);
                if (canRetry) {
                  setTimeout(function () { attemptFetch(retriesLeft - 1); }, 1000);
                  return;
                }
                window.__LAST_GAS_ERROR__ = msg;
                notifyGasStatus(false, msg);
                if (failureHandler) failureHandler(errObj);
              });
          }

          attemptFetch(1);
        };
      }
    });
  }

  // 供導覽列點擊「已完成授權」後快速測試連線狀態
  window.testGasConnection = function (cb) {
    var apiUrl = window.getGasApiUrl();
    if (!isValidGasUrl(apiUrl)) {
      notifyGasStatus(false, '尚未設定有效的 GAS API 網址');
      if (typeof cb === 'function') cb(false, '尚未設定有效的 GAS API 網址');
      return;
    }
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timerId = controller
      ? setTimeout(function () { controller.abort(); }, FETCH_TIMEOUT_MS)
      : null;

    fetch(apiUrl, {
      method: 'POST',
      mode: 'cors',
      cache: 'no-store',
      redirect: 'follow',
      credentials: 'omit',
      signal: controller ? controller.signal : undefined,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'getAppData', args: [] })
    })
      .then(function (res) { return res.text(); })
      .then(function (text) {
        if (timerId) clearTimeout(timerId);
        var json = JSON.parse(text);
        var ok = !!(json && json.ok);
        var msg = ok ? '' : ((json && json.error) || '授權尚未完成');
        notifyGasStatus(ok, msg);
        if (typeof cb === 'function') cb(ok, msg);
      })
      .catch(function (err) {
        if (timerId) clearTimeout(timerId);
        var msg = (err && err.message) || '連線失敗，請確認已完成授權';
        notifyGasStatus(false, msg);
        if (typeof cb === 'function') cb(false, msg);
      });
  };

  // 若不在 GAS iframe 內，自動掛載模擬的 google.script.run 與 google.script.url
  if (!window.google) window.google = {};
  if (!window.google.script) {
    window.google.script = {
      run: createRunner(null, null),
      url: {
        getLocation: function (cb) {
          var params = {};
          new URLSearchParams(window.location.search).forEach(function (v, k) { params[k] = v; });
          if (typeof cb === 'function') cb({ parameter: params });
        }
      }
    };
  }

  // 自動註冊 PWA Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
