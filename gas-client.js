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
      get: function (_, prop) {
        if (prop === 'withSuccessHandler') {
          return function (fn) { return createRunner(fn, failureHandler); };
        }
        if (prop === 'withFailureHandler') {
          return function (fn) { return createRunner(successHandler, fn); };
        }
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var apiUrl = window.getGasApiUrl();
          if (!apiUrl || apiUrl.indexOf('YOUR_DEPLOYMENT_ID') !== -1) {
            var err = new Error('尚未設定 GAS API 網址，請在首頁設定或更新 gas-client.js');
            if (failureHandler) failureHandler(err);
            return;
          }

          // 使用 text/plain 避免瀏覽器觸發 CORS OPTIONS 預檢請求
          fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: String(prop), args: args })
          })
            .then(function (res) { return res.json(); })
            .then(function (json) {
              if (json && json.ok) {
                if (successHandler) successHandler(json.data);
              } else {
                var e = new Error((json && json.error) || 'GAS 後端執行錯誤');
                if (failureHandler) failureHandler(e);
              }
            })
            .catch(function (err) {
              if (failureHandler) failureHandler(err);
            });
        };
      }
    });
  }

  // 若不在 GAS iframe 內，自動掛載模拟的 google.script.run 與 google.script.url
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