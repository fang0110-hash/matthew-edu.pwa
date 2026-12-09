/**
 * =========================================================================
 * gas-client.js — 讓原本使用 google.script.run 的 6 個 HTML 頁面
 * 無痛在 GitHub + Vercel 獨立託管環境中呼叫 Google Apps Script 後端！
 * =========================================================================
 */
(function () {
  'use strict';

  // 已填入您部署 ApiBridge.gs 後取得的 GAS /exec 網址
  var DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbyISFmMHeN1A1kuKXxwNAQ-7Brq-_ixU5IG3CH7nb-1eDznSCT_HG1_vftRABsrzkb_/exec';

  window.getGasApiUrl = function () {
    return localStorage.getItem('MATTHEW_GAS_API_URL') || DEFAULT_GAS_URL;
  };

  window.setGasApiUrl = function (url) {
    localStorage.setItem('MATTHEW_GAS_API_URL', String(url || '').trim());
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

          if (!apiUrl || apiUrl.indexOf('https://script.google.com/') !== 0) {
            var configErr = new Error('尚未設定有效的 GAS API 網址');
            window.__LAST_GAS_ERROR__ = configErr.message;
            if (failureHandler) failureHandler(configErr);
            return;
          }

          // 使用 text/plain + credentials: omit 避免 CORS 預檢與 Google 多帳號重導向錯誤
          function attemptFetch(retriesLeft) {
            fetch(apiUrl, {
              method: 'POST',
              mode: 'cors',
              redirect: 'follow',
              credentials: 'omit',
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
                if (json && json.ok) {
                  window.__LAST_GAS_ERROR__ = '';
                  if (successHandler) successHandler(json.data);
                } else {
                  var msg = (json && json.error) || 'GAS 後端執行錯誤';
                  if (retriesLeft > 0 && /忙碌中|busy|timeout|逾時/i.test(msg)) {
                    setTimeout(function () { attemptFetch(retriesLeft - 1); }, 1200);
                    return;
                  }
                  window.__LAST_GAS_ERROR__ = msg;
                  if (failureHandler) failureHandler(new Error(msg));
                }
              })
              .catch(function (err) {
                if (retriesLeft > 0) {
                  setTimeout(function () { attemptFetch(retriesLeft - 1); }, 1200);
                  return;
                }
                window.__LAST_GAS_ERROR__ = (err && err.message) || String(err);
                if (failureHandler) failureHandler(err);
              });
          }

          attemptFetch(1);
        };
      }
    });
  }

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
