/**
 * 커피앳웍스 이마빌딩점 스케줄 — Google Sheets 연동 웹 앱 (Apps Script)
 * ------------------------------------------------------------------
 * 1) 구글 시트를 새로 만들고  확장 프로그램 → Apps Script  를 엽니다.
 * 2) 이 파일 내용을 전부 붙여넣고 저장합니다.
 * 3) (선택) 편집기에서 setup() 을 한 번 실행 → 데이터 시트와 PIN 기본값(1234)이 만들어집니다.
 * 4) 배포 → 새 배포 → 유형: 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 배포 → URL 복사.
 * 5) 웹 앱(index.html)의 🔒 관리자 → 구글 시트 연동 칸에 그 URL을 붙여넣고 [연결].
 *
 * 시트 구성
 *  - _schedule_data : 앱이 쓰는 원본 JSON (숨김). A1 셀 하나에 전체 상태가 들어갑니다.
 *  - 근무표         : 사람이 보기 좋은 주간 근무표 (앱이 저장할 때마다 다시 그립니다).
 *
 * 요청
 *  - GET  ?action=get            → { ok:true, updatedAt, data:{...} }   (없으면 data:null)
 *  - GET  ?action=ping           → { ok:true, pong }
 *  - POST (본문: JSON, Content-Type: text/plain)
 *      { action:"save", pin:"1234", data:{...} }  → { ok:true, updatedAt }
 *      { action:"setPin", pin:"현재PIN", newPin:"새PIN" } → { ok:true }
 *    ※ CORS 프리플라이트가 없도록 POST는 text/plain 본문으로 받습니다.
 */

var DATA_SHEET = '_schedule_data';
var VIEW_SHEET = '근무표';
var PROP_PIN = 'PIN';
var DEFAULT_PIN = '1234';
var MAX_DATES = 70;          // 사람이 보는 시트에 그릴 최대 날짜 수(열) — 약 2개월

/* ---------------------------------------------------------------- */
/* 응답                                                              */
/* ---------------------------------------------------------------- */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------------------------------------------------------------- */
/* PIN                                                               */
/* ---------------------------------------------------------------- */
function getPin_() {
  var props = PropertiesService.getScriptProperties();
  var pin = props.getProperty(PROP_PIN);
  if (!pin) { props.setProperty(PROP_PIN, DEFAULT_PIN); pin = DEFAULT_PIN; }
  return pin;
}

function pinOk_(input) {
  var a = String(input == null ? '' : input).replace(/\s/g, '');
  var b = String(getPin_()).replace(/\s/g, '');
  return !!a && a === b;
}

/* ---------------------------------------------------------------- */
/* 시트 준비                                                          */
/* ---------------------------------------------------------------- */
function ensureSheet_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  return sh;
}

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = ensureSheet_(ss, DATA_SHEET);
  data.getRange('A1').setValue('');
  try { data.hideSheet(); } catch (e) {}
  ensureSheet_(ss, VIEW_SHEET);
  getPin_();
  Logger.log('준비 완료. 웹 앱 배포 후 URL을 앱에 연결하세요.');
}

/* ---------------------------------------------------------------- */
/* 읽기                                                              */
/* ---------------------------------------------------------------- */
function readState_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(DATA_SHEET);
  if (!sh) return null;
  var raw = sh.getRange('A1').getValue();
  if (!raw) return null;
  try {
    var st = JSON.parse(raw);
    if (!st || typeof st !== 'object') return null;
    return st;
  } catch (e) {
    return null;
  }
}

/* ---------------------------------------------------------------- */
/* 쓰기                                                              */
/* ---------------------------------------------------------------- */
function writeState_(st) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var data = ensureSheet_(ss, DATA_SHEET);
    st.updatedAt = st.updatedAt || new Date().toISOString();
    data.getRange('A1').setValue(JSON.stringify(st));
    writeView_(st);
    return st.updatedAt;
  } finally {
    lock.releaseLock();
  }
}

function collectDates_(st) {
  var seen = {};
  var sched = st.sched || {};
  Object.keys(sched).forEach(function (id) {
    Object.keys(sched[id] || {}).forEach(function (d) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) seen[d] = 1;
    });
  });
  var dates = Object.keys(seen).sort();
  if (dates.length > MAX_DATES) dates = dates.slice(0, MAX_DATES);
  return dates;
}

var DOW = ['일', '월', '화', '수', '목', '금', '토'];

function dowOf_(d) {
  var p = String(d).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2]).getDay();
}

function writeView_(st) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ensureSheet_(ss, VIEW_SHEET);
  var dates = collectDates_(st);
  var emps = st.emps || [];
  var sched = st.sched || {};

  sh.clear();
  var cols = Math.max(3, dates.length + 2);

  sh.getRange(1, 1).setValue('커피앳웍스 이마빌딩점 · 근무표')
    .setFontWeight('bold').setFontSize(14);
  sh.getRange(2, 1).setValue('마지막 저장 ' + (st.updatedAt || '') + ' · 앱에서 자동으로 갱신됩니다')
    .setFontColor('#8a7a68').setFontSize(9);

  var head = ['직원', '직책'];
  var dows = ['', ''];
  dates.forEach(function (d) { head.push(d.slice(5).replace('-', '/')); dows.push(DOW[dowOf_(d)]); });
  var r = 4;
  sh.getRange(r, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f2e7d9');
  sh.getRange(r + 1, 1, 1, dows.length).setValues([dows]).setFontColor('#8a7a68').setFontSize(9);

  var rows = [];
  emps.forEach(function (e) {
    var row = [e.name || '', e.role || ''];
    dates.forEach(function (d) { row.push((sched[e.id] || {})[d] || ''); });
    rows.push(row);
  });
  if (rows.length) {
    sh.getRange(r + 2, 1, rows.length, head.length).setValues(rows);
    sh.getRange(r + 2, 1, rows.length, head.length).setBorder(true, true, true, true, true, true, '#e6d8c6', SpreadsheetApp.BorderStyle.SOLID);
  }

  /* 일별 근무 인원 */
  var startRow = r + 2 + rows.length;
  if (rows.length) {
    var staffRow = ['근무 인원', ''];
    dates.forEach(function (d) {
      var n = 0;
      emps.forEach(function (e) {
        var code = (sched[e.id] || {})[d] || '';
        if (code && code !== '휴무' && code !== '휴가') n++;
      });
      staffRow.push(n || '');
    });
    sh.getRange(startRow, 1, 1, staffRow.length).setValues([staffRow]).setFontColor('#5c7a50');
  }

  if (!dates.length) {
    sh.getRange(4, 1).setValue('아직 저장된 근무표가 없습니다. 앱에서 근무표를 입력하고 저장하면 여기에 나타납니다.');
  }

  sh.setFrozenColumns(2);
  sh.setColumnWidth(1, 110);
  sh.setColumnWidth(2, 90);
  for (var i = 0; i < dates.length; i++) sh.setColumnWidth(3 + i, 74);
}

/* ---------------------------------------------------------------- */
/* 웹 앱 엔드포인트                                                    */
/* ---------------------------------------------------------------- */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = p.action || 'get';
  if (action === 'ping') return json_({ ok: true, pong: new Date().toISOString() });
  if (action === 'setPin') {
    if (!pinOk_(p.pin)) return json_({ ok: false, error: 'PIN이 맞지 않아요' });
    if (!p.newPin) return json_({ ok: false, error: '새 PIN이 없어요' });
    PropertiesService.getScriptProperties().setProperty(PROP_PIN, String(p.newPin));
    return json_({ ok: true });
  }
  var st = readState_();
  if (!st) return json_({ ok: true, empty: true, data: null, updatedAt: '' });
  return json_({ ok: true, updatedAt: st.updatedAt || '', data: st });
}

function doPost(e) {
  var body = {};
  if (e && e.postData && e.postData.contents) {
    try { body = JSON.parse(e.postData.contents) || {}; } catch (err) { body = {}; }
  }
  /* 본문이 없거나 비었을 때: 폼 전송(payload=JSON) 또는 필드 전송도 받아 줍니다 */
  if ((!body || !body.action) && e && e.parameter && e.parameter.payload) {
    try { body = JSON.parse(e.parameter.payload) || {}; } catch (e2) { body = {}; }
  }
  if ((!body || !body.action) && e && e.parameter && e.parameter.action) {
    body = { action: e.parameter.action, pin: e.parameter.pin, newPin: e.parameter.newPin };
    if (e.parameter.data) {
      try { body.data = JSON.parse(e.parameter.data); } catch (e3) { body.data = null; }
    }
  }
  var action = (body && body.action) || 'save';
  body = body || {};

  if (action === 'ping') return json_({ ok: true, pong: new Date().toISOString() });

  if (action === 'setPin') {
    if (!pinOk_(body.pin)) return json_({ ok: false, error: 'PIN이 맞지 않아요' });
    if (!body.newPin) return json_({ ok: false, error: '새 PIN이 없어요' });
    PropertiesService.getScriptProperties().setProperty(PROP_PIN, String(body.newPin));
    return json_({ ok: true });
  }

  if (action !== 'save') return json_({ ok: false, error: '알 수 없는 action: ' + action });
  if (!pinOk_(body.pin)) return json_({ ok: false, error: 'PIN이 맞지 않아요' });

  var data = body.data;
  if (!data || typeof data !== 'object' || !Array.isArray(data.emps) && !data.sched) {
    return json_({ ok: false, error: '저장할 데이터 형식이 올바르지 않아요' });
  }

  var st = {
    v: data.v || 1,
    updatedAt: new Date().toISOString(),
    settings: data.settings || {},
    emps: data.emps || [],
    rules: data.rules || [],
    sched: data.sched || {},
    sales: data.sales || {}
  };
  var at = writeState_(st);
  return json_({ ok: true, updatedAt: at });
}

/* PIN을 코드에서 바로 바꾸고 싶을 때 (편집기에서 실행) */
function setPin(newPin) {
  if (!newPin) { Logger.log('setPin("새PIN") 형태로 실행해 주세요'); return; }
  PropertiesService.getScriptProperties().setProperty(PROP_PIN, String(newPin));
  Logger.log('PIN을 변경했습니다.');
}
