/*!
 * ima-schedule 웹 확장 공용 로직 — 관리자 PIN 잠금 + 구글 시트(Apps Script) 동기화
 * DOM에 의존하지 않으므로 테스트(quickjs)에서 그대로 돌려 검증할 수 있습니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ImaWeb = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DEFAULT_PIN = '1234';
  var APP_PREFIX = 'v1:';      /* 앱 데이터 저장 키 접두사 (index.html의 P와 동일) */
  var WEB_PREFIX = 'web:';     /* 웹 설정(api URL, pin) 접두사 */

  /* ---------------- PIN ---------------- */
  function normPin(v) {
    return String(v == null ? '' : v).replace(/[\s\u200b]/g, '');
  }

  function pinOk(input, saved) {
    var a = normPin(input);
    var b = normPin(saved || DEFAULT_PIN) || DEFAULT_PIN;
    if (!a || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= (a.charCodeAt(i) ^ b.charCodeAt(i));
    return diff === 0;
  }

  /* ---------------- 연결 URL ---------------- */
  function normalizeApi(url) {
    var u = String(url == null ? '' : url).trim().replace(/^["'<]+|["'>]+$/g, '');
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) return '';
    return u;
  }

  function isAppsScriptUrl(url) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_\-]+\/exec/i.test(String(url || ''));
  }

  function parseApiParam(search) {
    var m = /[?&]api=([^&#]*)/.exec(String(search == null ? '' : search));
    if (!m) return '';
    var raw = m[1].replace(/\+/g, ' ');
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }

  function withParams(url, params) {
    var u = String(url || '');
    if (!u) return '';
    var qs = [];
    Object.keys(params || {}).forEach(function (k) {
      qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
    });
    if (!qs.length) return u;
    return u + (u.indexOf('?') < 0 ? '?' : '&') + qs.join('&');
  }

  /* ---------------- 상태 직렬화 ---------------- */
  function buildState(S) {
    var sched = {};
    Object.keys((S && S.sched) || {}).forEach(function (id) {
      var row = S.sched[id] || {};
      var keep = {};
      Object.keys(row).forEach(function (d) { if (row[d]) keep[d] = row[d]; });
      if (Object.keys(keep).length) sched[id] = keep;
    });
    var sales = {};
    Object.keys((S && S.sales) || {}).forEach(function (d) {
      if (S.sales[d] != null && S.sales[d] !== '') sales[d] = S.sales[d];
    });
    return {
      v: 1,
      updatedAt: new Date().toISOString(),
      settings: (S && S.settings) || {},
      emps: (S && S.emps) || [],
      rules: (S && S.rules) || [],
      sched: sched,
      sales: sales
    };
  }

  function normalizeState(data) {
    if (!data) return null;
    var st = data.data || data.state || data;
    if (typeof st === 'string') {
      try { st = JSON.parse(st); } catch (e) { return null; }
    }
    if (!st || typeof st !== 'object') return null;
    var emps = Array.isArray(st.emps) ? st.emps : null;
    var sched = (st.sched && typeof st.sched === 'object') ? st.sched : {};
    if (!emps && !Object.keys(sched).length) return null;
    return {
      v: st.v || 1,
      updatedAt: st.updatedAt || '',
      settings: (st.settings && typeof st.settings === 'object') ? st.settings : {},
      emps: emps || [],
      rules: Array.isArray(st.rules) ? st.rules : [],
      sched: sched,
      sales: (st.sales && typeof st.sales === 'object') ? st.sales : {}
    };
  }

  /* store: { set(k,v), del(k), keys() -> 접두사 없는 키 목록 } */
  function applyState(store, data) {
    var st = normalizeState(data);
    if (!st) return false;
    (store.keys() || []).forEach(function (k) {
      if (/^(emp:|sched:|sales:|rule:)/.test(k) || k === 'empids' || k === 'ruleids') store.del(k);
    });
    store.set('settings', st.settings || {});
    store.set('empids', st.emps.map(function (e) { return e.id; }));
    st.emps.forEach(function (e) { if (e && e.id) store.set('emp:' + e.id, e); });
    Object.keys(st.sched).forEach(function (id) {
      var row = st.sched[id] || {};
      Object.keys(row).forEach(function (d) { if (row[d]) store.set('sched:' + id + ':' + d, row[d]); });
    });
    Object.keys(st.sales).forEach(function (d) {
      if (st.sales[d] != null) store.set('sales:' + d, st.sales[d]);
    });
    store.set('ruleids', st.rules.map(function (r) { return r.id; }));
    st.rules.forEach(function (r) { if (r && r.id) store.set('rule:' + r.id, r); });
    store.set('seeded', 1);
    store.set('syncedAt', st.updatedAt || new Date().toISOString());
    return true;
  }

  function readState(store) {
    var s = store || {};
    var emps = (s.get('empids', []) || []).map(function (id) { return s.get('emp:' + id, null); }).filter(Boolean);
    var rules = (s.get('ruleids', []) || []).map(function (id) { return s.get('rule:' + id, null); }).filter(Boolean);
    var sched = {}, sales = {};
    (s.keys() || []).forEach(function (k) {
      if (k.indexOf('sched:') === 0) {
        var rest = k.slice(6), cut = rest.lastIndexOf(':');
        var id = rest.slice(0, cut), d = rest.slice(cut + 1);
        var code = s.get(k, null);
        if (code) { sched[id] = sched[id] || {}; sched[id][d] = code; }
      } else if (k.indexOf('sales:') === 0) {
        var v = s.get(k, null);
        if (v != null) sales[k.slice(6)] = v;
      }
    });
    return { settings: s.get('settings', {}), emps: emps, rules: rules, sched: sched, sales: sales };
  }

  function sameState(a, b) {
    try { return JSON.stringify(sortDeep(a)) === JSON.stringify(sortDeep(b)); }
    catch (e) { return false; }
  }

  function sortDeep(v) {
    if (Array.isArray(v)) return v.map(sortDeep);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).sort().forEach(function (k) { o[k] = sortDeep(v[k]); });
      return o;
    }
    return v;
  }

  function summarize(data) {
    var st = normalizeState(data);
    if (!st) return '데이터 없음';
    var cells = 0;
    Object.keys(st.sched).forEach(function (id) { cells += Object.keys(st.sched[id] || {}).length; });
    return st.emps.length + '명 · 근무 ' + cells + '칸 · 규칙 ' + st.rules.length + '건';
  }

  /* ---------------- 시간 표시 ---------------- */
  function fmtTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  return {
    DEFAULT_PIN: DEFAULT_PIN,
    APP_PREFIX: APP_PREFIX,
    WEB_PREFIX: WEB_PREFIX,
    normPin: normPin,
    pinOk: pinOk,
    normalizeApi: normalizeApi,
    isAppsScriptUrl: isAppsScriptUrl,
    parseApiParam: parseApiParam,
    withParams: withParams,
    buildState: buildState,
    normalizeState: normalizeState,
    applyState: applyState,
    readState: readState,
    sameState: sameState,
    summarize: summarize,
    fmtTime: fmtTime
  };
});
