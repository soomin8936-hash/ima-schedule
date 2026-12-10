/* 커피앳웍스 이마빌딩점 스케줄 — 계산/검증/엑셀 로직 (UI와 분리) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ImaCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- 날짜 ---------------- */
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dowOf(s) { return parseYmd(s).getDay(); }
  function dowName(s) { return DOW[dowOf(s)]; }
  function isWeekend(s) { var w = dowOf(s); return w === 0 || w === 6; }
  function weekStartOf(s) { return addDays(s, -((dowOf(s) + 6) % 7)); }
  function weekDates(start) { var o = [], i; for (i = 0; i < 7; i++) o.push(addDays(start, i)); return o; }
  function monthDay(s) { var d = parseYmd(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function monthDayLong(s) { var d = parseYmd(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function fullLabel(s) { var d = parseYmd(s); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }

  function payPeriodFor(s, startDay) {
    startDay = startDay || 16;
    var d = parseYmd(s), y = d.getFullYear(), m = d.getMonth(), day = d.getDate(), sy = y, sm = m;
    if (day < startDay) { sm = m - 1; if (sm < 0) { sm = 11; sy = y - 1; } }
    var st = new Date(sy, sm, startDay);
    var en = new Date(sy, sm + 1, startDay - 1);
    return { start: ymd(st), end: ymd(en) };
  }

  function datesBetween(a, b) {
    var out = [], cur = a, g = 0;
    while (cur <= b && g < 400) { out.push(cur); cur = addDays(cur, 1); g++; }
    return out;
  }

  /* 급여기간을 월~일 주 단위로 나눔 (양끝은 기간에 맞춰 자름) */
  function weeksOf(start, end) {
    var out = [], cur = weekStartOf(start), g = 0;
    while (cur <= end && g < 12) {
      var wEnd = addDays(cur, 6);
      var a = cur < start ? start : cur;
      var b = wEnd > end ? end : wEnd;
      if (a <= b) out.push({ start: a, end: b, dates: datesBetween(a, b) });
      cur = addDays(cur, 7); g++;
    }
    return out;
  }

  /* ---------------- 공휴일 ---------------- */
  /* 2025~2028 대한민국 법정공휴일 · 대체공휴일 (한국천문연구원 특일정보/월력요항 기준)
     공휴일도 주말과 같이 10:00~17:00 영업(마감 정리 30분 → 17:30 퇴근)으로 봅니다.
     2026년부터 노동절(5/1)·제헌절(7/17)이 공휴일로 지정됐고, 2027년부터 두 날에도 대체공휴일이 적용됩니다.
     신정(1/1)과 현충일은 대체공휴일 대상이 아니어서 주말과 겹쳐도 대체일이 없습니다. */
  var HOLIDAYS = {
    '2025-01-01': '신정',
    '2025-01-27': '임시공휴일',
    '2025-01-28': '설 연휴', '2025-01-29': '설날', '2025-01-30': '설 연휴',
    '2025-03-01': '삼일절', '2025-03-03': '삼일절 대체',
    '2025-05-05': '어린이날·부처님오신날', '2025-05-06': '부처님오신날 대체',
    '2025-06-06': '현충일',
    '2025-08-15': '광복절',
    '2025-10-03': '개천절',
    '2025-10-05': '추석 연휴', '2025-10-06': '추석', '2025-10-07': '추석 연휴', '2025-10-08': '추석 대체',
    '2025-10-09': '한글날',
    '2025-12-25': '성탄절',

    '2026-01-01': '신정',
    '2026-02-16': '설 연휴', '2026-02-17': '설날', '2026-02-18': '설 연휴',
    '2026-03-01': '삼일절', '2026-03-02': '삼일절 대체',
    '2026-05-01': '노동절',
    '2026-05-05': '어린이날',
    '2026-05-24': '부처님오신날', '2026-05-25': '부처님오신날 대체',
    '2026-06-03': '지방선거',
    '2026-06-06': '현충일',
    '2026-07-17': '제헌절',
    '2026-08-15': '광복절', '2026-08-17': '광복절 대체',
    '2026-09-24': '추석 연휴', '2026-09-25': '추석', '2026-09-26': '추석 연휴',
    '2026-10-03': '개천절', '2026-10-05': '개천절 대체',
    '2026-10-09': '한글날',
    '2026-12-25': '성탄절',

    '2027-01-01': '신정',
    '2027-02-06': '설 연휴', '2027-02-07': '설날', '2027-02-08': '설 연휴', '2027-02-09': '설날 대체',
    '2027-03-01': '삼일절',
    '2027-05-01': '노동절', '2027-05-03': '노동절 대체',
    '2027-05-05': '어린이날',
    '2027-05-13': '부처님오신날',
    '2027-06-06': '현충일',
    '2027-07-17': '제헌절', '2027-07-19': '제헌절 대체',
    '2027-08-15': '광복절', '2027-08-16': '광복절 대체',
    '2027-09-14': '추석 연휴', '2027-09-15': '추석', '2027-09-16': '추석 연휴',
    '2027-10-03': '개천절', '2027-10-04': '개천절 대체',
    '2027-10-09': '한글날', '2027-10-11': '한글날 대체',
    '2027-12-25': '성탄절', '2027-12-27': '성탄절 대체',

    '2028-01-01': '신정',
    '2028-01-26': '설 연휴', '2028-01-27': '설날', '2028-01-28': '설 연휴',
    '2028-03-01': '삼일절',
    '2028-04-12': '국회의원선거',
    '2028-05-01': '노동절',
    '2028-05-02': '부처님오신날',
    '2028-05-05': '어린이날',
    '2028-06-06': '현충일',
    '2028-07-17': '제헌절',
    '2028-08-15': '광복절',
    '2028-10-02': '추석 연휴', '2028-10-03': '추석·개천절', '2028-10-04': '추석 연휴', '2028-10-05': '추석 대체',
    '2028-10-09': '한글날',
    '2028-12-25': '성탄절'
  };

  /* 내장 표의 공휴일 이름 (없으면 '') */
  function holidayName(s) {
    var k = String(s == null ? '' : s);
    return Object.prototype.hasOwnProperty.call(HOLIDAYS, k) ? HOLIDAYS[k] : '';
  }

  /* 날짜별 true/false 표에서 값 읽기 — 없으면 null (배열도 허용) */
  function flagOf(map, d) {
    if (!map) return null;
    if (Object.prototype.toString.call(map) === '[object Array]') return map.indexOf(d) >= 0 ? true : null;
    if (Object.prototype.hasOwnProperty.call(map, d)) return !!map[d];
    return null;
  }

  /* 공휴일인지 — 내장 표 + 사용자 지정(settings.holidays) − 사용자 해제(settings.holidayOverrides) */
  function isHoliday(dateStr, settings) {
    var d = String(dateStr == null ? '' : dateStr);
    var s = settings || {};
    var ov = flagOf(s.holidayOverrides, d);
    if (ov === false) return false;
    if (ov === true) return true;
    var us = flagOf(s.holidays, d);
    if (us === false) return false;
    if (us === true) return true;
    return !!holidayName(d);
  }

  /* 화면에 붙일 공휴일 이름 — 공휴일이 아니면 '' */
  function holidayLabel(dateStr, settings) {
    if (!isHoliday(dateStr, settings)) return '';
    return holidayName(dateStr) || '공휴일';
  }

  /* 주말과 같은 근무 기준(10~17시 영업, 마감 30분 연장, 주말 정규 인원)을 쓰는 날 */
  function isOffDaySchedule(dateStr, settings) {
    return isWeekend(dateStr) || isHoliday(dateStr, settings);
  }
  var isHolidayOrWeekend = isOffDaySchedule;

  /* ---------------- 근무 코드 ---------------- */
  /* 숫자 하나 = 그 시각 출근, 총 9시간 체류 / 휴게 1시간 → 실근로 8시간
     (마감 근무는 점포 정리 30분이 붙어 9시간 30분 체류 → 휴게 1시간 = 실근로 8시간 30분) */
  var DEFAULT_STAY = 540;

  function toMin(t) {
    if (t == null) return 0;
    if (typeof t === 'number') return Math.round(t * 60);
    var m = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
    return m ? (+m[1]) * 60 + (+(m[2] || 0)) : 0;
  }
  function fmtHM(min) {
    min = ((min % 1440) + 1440) % 1440;
    return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  }
  function hmShort(min) {
    min = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(min / 60), m = min % 60;
    return m ? h + ':' + pad(m) : '' + h;
  }
  function codeFromTimes(sMin, eMin) { return hmShort(sMin) + '~' + hmShort(eMin); }

  function workFrom(s, e, raw) {
    var stay = e - s;
    /* 근로기준법: 4시간 이상 30분, 8시간 넘는 장시간(9시간 체류)은 1시간 휴게 */
    var br = stay >= 540 ? 60 : (stay >= 240 ? 30 : 0);
    return { type: 'work', start: s, end: e, breakMin: br, stay: stay, hours: (stay - br) / 60, raw: raw };
  }

  /* 마감 후 점포 정리 고정 30분 */
  var CLEANUP_MIN = 30;

  /* 영업 시작 시각 — 평일 07:00, 주말 08:00, 공휴일 10:00 */
  function openAtOf(settings, date) {
    var s = settings || {};
    if (isWeekend(date)) return toMin(s.weekendOpenTime != null ? s.weekendOpenTime : '08:00');
    if (isHoliday(date, s)) return toMin(s.holidayOpenTime != null ? s.holidayOpenTime : '10:00');
    return toMin(s.openTime || '07:00');
  }

  /* 영업 종료 시각 — 평일 21:00, 주말 17:00 (마감 판정 기준) */
  function closeAtOf(settings, date) {
    return closeEndOf(settings, date) - CLEANUP_MIN;
  }

  /* 마감 근무 퇴근 시각 — 평일 21:30, 주말·공휴일 17:30 (정리 30분 포함, 근무표 커버리지 종료) */
  function closeEndOf(settings, date) {
    var s = settings || {};
    if (isWeekend(date)) return toMin(s.weekendCloserEnd || '17:30');
    if (isHoliday(date, s)) return toMin(s.holidayCloserEnd || s.weekendCloserEnd || '17:30');
    return toMin(s.closerEnd || '21:30');
  }

  function parseShift(code) {
    if (code == null) return null;
    var raw = String(code).trim();
    if (!raw) return null;
    if (raw === '휴무') return { type: 'off', label: '휴무', raw: raw };
    if (raw === '휴가') return { type: 'vac', label: '휴가', raw: raw };
    var m = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*[~\-–]\s*(\d{1,2})(?::(\d{2}))?$/);
    if (m) {
      var s = (+m[1]) * 60 + (+(m[2] || 0));
      var e = (+m[3]) * 60 + (+(m[4] || 0));
      if (e <= s) e += 1440;
      return workFrom(s, e, raw);
    }
    m = raw.match(/^(\d{1,2})(?::(\d{2}))?$/);
    if (m) {
      var st = (+m[1]) * 60 + (+(m[2] || 0));
      return workFrom(st, st + DEFAULT_STAY, raw);
    }
    return { type: 'etc', label: raw, raw: raw };
  }

  /* 오픈 / 미들 / 마감 분류 */
  function shiftKind(sh, closeEnd, openFrom) {
    if (!sh) return 'none';
    if (sh.type !== 'work') return sh.type;
    var ce = closeEnd == null ? 1290 : closeEnd;
    var of = openFrom == null ? 420 : openFrom;
    if (sh.end >= ce) return 'close';
    if (sh.start <= of + 30) return 'open';
    return 'mid';
  }

  var PRESETS = ['5', '6', '7', '8', '10', '12~21:30', '8~17:30', '7~14', '7:30~13:30', '17~21'];

  /* 직접 입력 문자열을 표준 코드로 */
  function normalizeCode(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return '';
    if (raw === '휴무' || raw === '휴가') return raw;
    var m = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*[~\-–]\s*(\d{1,2})(?::(\d{2}))?$/);
    if (m) {
      var s = (+m[1]) * 60 + (+(m[2] || 0));
      var e = (+m[3]) * 60 + (+(m[4] || 0));
      if (e <= s) e += 1440;
      return codeFromTimes(s, e);
    }
    m = raw.match(/^(\d{1,2})(?::(\d{2}))?$/);
    if (m) return hmShort((+m[1]) * 60 + (+(m[2] || 0)));
    return raw;
  }

  /* ---------------- 집계 ---------------- */
  function dayStaff(employees, sched, date) {
    var sum = 0;
    employees.forEach(function (e) {
      var sh = parseShift((sched[e.id] || {})[date]);
      if (sh && sh.type === 'work') sum += (e.portion || 1);
    });
    return Math.round(sum * 100) / 100;
  }

  function dayHours(employees, sched, date) {
    var sum = 0;
    employees.forEach(function (e) {
      var sh = parseShift((sched[e.id] || {})[date]);
      if (sh && sh.type === 'work') sum += sh.hours;
    });
    return Math.round(sum * 10) / 10;
  }

  /* 시간대별 바리스타 이상 배정 여부 (30분 단위) */
  function coverage(employees, sched, date, openMin, closeMin) {
    var slots = [], gaps = [], gap = null;
    for (var t = openMin; t < closeMin; t += 30) {
      var ok = false;
      for (var i = 0; i < employees.length; i++) {
        var e = employees[i];
        if (!e.barista) continue;
        var sh = parseShift((sched[e.id] || {})[date]);
        if (sh && sh.type === 'work' && sh.start <= t && sh.end >= t + 30) { ok = true; break; }
      }
      slots.push({ t: t, ok: ok });
      if (!ok) { if (!gap) gap = { from: t, to: t + 30 }; else gap.to = t + 30; }
      else if (gap) { gaps.push(gap); gap = null; }
    }
    if (gap) gaps.push(gap);
    return { slots: slots, gaps: gaps };
  }

  function statsFor(employees, sched, dates, settings) {
    return employees.map(function (e) {
      var row = { id: e.id, hours: 0, days: 0, open: 0, mid: 0, close: 0, off: 0, vac: 0, weekend: 0, holiday: 0, etc: 0, list: [] };
      dates.forEach(function (d) {
        var sh = parseShift((sched[e.id] || {})[d]);
        if (!sh) return;
        if (sh.type === 'work') {
          row.hours += sh.hours; row.days++;
          var k = shiftKind(sh, closeEndOf(settings, d), openAtOf(settings, d)); row[k]++;
          if (isWeekend(d)) row.weekend++;
          else if (isHoliday(d, settings)) row.holiday++;
          row.list.push({ date: d, code: sh.raw, kind: k, start: sh.start, end: sh.end, hours: sh.hours });
        } else if (sh.type === 'off') { row.off++; row.list.push({ date: d, code: '휴무', kind: 'off' }); }
        else if (sh.type === 'vac') { row.vac++; row.list.push({ date: d, code: '휴가', kind: 'vac' }); }
        else { row.etc++; row.list.push({ date: d, code: sh.raw, kind: 'etc' }); }
      });
      row.hours = Math.round(row.hours * 10) / 10;
      return row;
    });
  }

  /* 기간 내 주별 근로시간 (52시간 판정용) */
  function weeklyHours(employees, sched, start, end) {
    var weeks = weeksOf(start, end);
    return {
      weeks: weeks,
      rows: employees.map(function (e) {
        var per = weeks.map(function (w) {
          var h = 0;
          w.dates.forEach(function (d) {
            var sh = parseShift((sched[e.id] || {})[d]);
            if (sh && sh.type === 'work') h += sh.hours;
          });
          return Math.round(h * 10) / 10;
        });
        return {
          id: e.id, name: e.name, perWeek: per,
          max: per.length ? Math.max.apply(null, per) : 0,
          total: Math.round(per.reduce(function (a, b) { return a + b; }, 0) * 10) / 10
        };
      })
    };
  }

  /* ---------------- 배정 규칙 ---------------- */
  /* 사용자가 앱에서 직접 추가·수정·삭제하는 직원별 배정 규칙
     rule = { id, target:{type:'role',role:'점장'} | {type:'emp',empId:'e1'},
              days:'weekday'|'weekend'|'all', slot:'open'|'mid'|'close',
              strength:'prefer'|'require', on:true|false } */
  var RULE_DAYS = { weekday: '평일', weekend: '주말·공휴일', all: '매일' };
  var RULE_SLOTS = { open: '오픈', mid: '미들', close: '마감' };
  var RULE_STRENGTH = { prefer: '가능하면(우선)', require: '고정(반드시)' };

  function defaultRules() {
    return [{
      id: 'rule-manager-weekday-open',
      target: { type: 'role', role: '점장' },
      days: 'weekday', slot: 'open', strength: 'prefer', on: true
    }];
  }

  function ruleOn(r) { return !!r && r.on !== false; }

  function ruleDaysMatch(r, date, settings) {
    var k = r && r.days;
    if (k === 'weekday') return !isOffDaySchedule(date, settings);
    if (k === 'weekend') return isOffDaySchedule(date, settings);
    return true;
  }

  function ruleEmpMatch(r, e) {
    if (!r || !e) return false;
    var t = r.target || {};
    if (t.type === 'emp') return t.empId ? t.empId === e.id : (!!t.name && t.name === e.name);
    if (t.type === 'role') return !!t.role && e.role === t.role;
    return false;
  }

  function ruleMatches(r, e, date, slot, settings) {
    if (!ruleOn(r)) return false;
    if (slot && r.slot !== slot) return false;
    return ruleDaysMatch(r, date, settings) && ruleEmpMatch(r, e);
  }

  function ruleTargetLabel(r, employees) {
    var t = (r && r.target) || {};
    if (t.type === 'emp') {
      var found = null;
      (employees || []).forEach(function (e) { if (e.id === t.empId) found = e; });
      if (found) return found.nick ? found.name + '(' + found.nick + ')' : found.name;
      return t.name || '직원';
    }
    return t.role || '직책';
  }

  function ruleLabel(r, employees) {
    if (!r) return '';
    return [ruleTargetLabel(r, employees), RULE_DAYS[r.days] || '매일',
      RULE_SLOTS[r.slot] || '오픈', RULE_STRENGTH[r.strength] || RULE_STRENGTH.prefer].join(' · ');
  }

  /* ---------------- 시간대 연속성 ---------------- */
  /* 한 시간대를 맡으면 최소 2일 이어지게 본다.
     zigzags() = 1일짜리로 끊긴 시간대 목록. 사용자가 허용한 전환은 빼고 셈.
       · 휴무·휴가 바로 전날의 오픈 출근(기간 마지막 날 포함)은 1일이어도 허용
       · 미들 → 오픈 전환은 허용
       · 앞뒤가 모두 휴무인 1일 근무는 시간대 전환이 아니므로 제외
       · 마감 → 다음 날 오픈(클로픈)은 따로 금지 */
  function zigzags(employees, sched, dates, settings) {
    var bad = [];
    (employees || []).forEach(function (e) {
      var seq = (dates || []).map(function (d) {
        var sh = parseShift((sched[e.id] || {})[d]);
        if (!sh || sh.type !== 'work') return null;
        return shiftKind(sh, closeEndOf(settings, d), openAtOf(settings, d));
      });
      for (var i = 0; i < seq.length; i++) {
        var k = seq[i];
        if (!k) continue;
        var prevSame = i > 0 && seq[i - 1] === k;
        var nextSame = i + 1 < seq.length && seq[i + 1] === k;
        if (prevSame || nextSame) continue;           /* 2일 이상 이어짐 */
        var prevK = i > 0 ? seq[i - 1] : null;        /* null = 휴무·휴가·기간 밖 */
        var nextK = i + 1 < seq.length ? seq[i + 1] : null;
        if (prevK === null && nextK === null) continue;
        if (k === 'open') {
          if (nextK === null) continue;               /* 휴무 전 오픈 출근 — 허용 */
          if (prevK === 'mid') continue;              /* 미들 → 오픈 전환 — 허용 */
        }
        bad.push({ empId: e.id, name: e.name, date: dates[i], kind: k });
      }
    });
    return bad;
  }

  /* 하루만 일하고 앞뒤로 쉬는 근무(휴무-근무-휴무) 목록.
     기간의 첫날·마지막 날은 바깥을 알 수 없어 따지지 않음 */
  function isolatedWorks(employees, sched, dates, settings) {
    var bad = [];
    (employees || []).forEach(function (e) {
      /* AR·TM 고정 시간처럼 근무 요일이 정해진 사람은 규칙 대상 밖 */
      if (e.fixed && e.fixed.days && e.fixed.days.length) return;
      var seq = (dates || []).map(function (d) {
        var sh = parseShift((sched[e.id] || {})[d]);
        return !!(sh && sh.type === 'work');
      });
      for (var i = 1; i < seq.length - 1; i++) {
        if (!seq[i] || seq[i - 1] || seq[i + 1]) continue;
        bad.push({ empId: e.id, name: e.name, date: dates[i] });
      }
    });
    return bad;
  }

  /* ---------------- 자동 배정 ---------------- */
  function mix(a, b) {
    var o = {}, k;
    a = a || {}; b = b || {};
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) o[k] = a[k];
    for (k in b) if (Object.prototype.hasOwnProperty.call(b, k)) o[k] = b[k];
    return o;
  }

  /* ---------------- 셀 색상 (오픈·마감·휴무) ---------------- */
  /* 사용자가 배경색만 고르면 글자색은 명암에 맞춰 자동으로 정해요. */
  var COLOR_PRESETS = {
    open:  ['#F7E7CB', '#FBE7C6', '#F9DFD2', '#E9F0DA', '#DEE8F6', '#EFE4F5'],
    close: ['#3A261B', '#4A3020', '#23324A', '#2B3A2C', '#3B2A45', '#4A2B2B'],
    off:   ['#EFE7DB', '#F6E1DA', '#FBEFC9', '#E4EDDD', '#DCEAF7', '#EAE2F8']
  };
  var COLOR_KINDS = ['open', 'close', 'off'];

  function hexOf(v) {
    var s = String(v == null ? '' : v).trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ('#' + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3)).toUpperCase();
    }
    return '';
  }
  function rgbOf(hex) {
    var h = hexOf(hex);
    if (!h) return null;
    return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) };
  }
  function rgbToHsl(rgb) {
    var r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
      if (h < 0) h += 1;
    }
    var l = (mx + mn) / 2;
    var sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    return { h: h, s: sat, l: l };
  }
  function hslToHex(h, sat, l) {
    sat = Math.max(0, Math.min(1, sat));
    l = Math.max(0, Math.min(1, l));
    var c = (1 - Math.abs(2 * l - 1)) * sat;
    var x = c * (1 - Math.abs(((h * 6) % 2) - 1));
    var m = l - c / 2, r = 0, g = 0, b = 0;
    var i = Math.floor(h * 6) % 6;
    if (i === 0) { r = c; g = x; }
    else if (i === 1) { r = x; g = c; }
    else if (i === 2) { g = c; b = x; }
    else if (i === 3) { g = x; b = c; }
    else if (i === 4) { r = x; b = c; }
    else { r = c; b = x; }
    function q(v) {
      var n = Math.round((v + m) * 255);
      return pad(Math.max(0, Math.min(255, n)).toString(16).toUpperCase());
    }
    return '#' + q(r) + q(g) + q(b);
  }
  /* 상대 휘도 (WCAG) */
  function relLum(rgb) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(rgb.r) + 0.7152 * ch(rgb.g) + 0.0722 * ch(rgb.b);
  }
  /* 배경색에 어울리면서 읽히는 글자색 — 밝은 배경엔 같은 계열 진한 색, 어두운 배경엔 같은 계열 밝은 색 */
  function autoFg(hex) {
    var rgb = rgbOf(hex);
    if (!rgb) return '';
    var hsl = rgbToHsl(rgb);
    if (relLum(rgb) > 0.42) return hslToHex(hsl.h, Math.min(hsl.s, 0.7), 0.24);
    return hslToHex(hsl.h, Math.min(hsl.s, 0.42), 0.95);
  }
  function mixHex(a, b, t) {
    var x = rgbOf(a), y = rgbOf(b);
    if (!x || !y) return hexOf(a) || hexOf(b);
    t = t == null ? 0.5 : Math.max(0, Math.min(1, t));
    function f(p, q) { return pad(Math.round(p + (q - p) * t).toString(16).toUpperCase()); }
    return '#' + f(x.r, y.r) + f(x.g, y.g) + f(x.b, y.b);
  }
  /* settings.cellColors = { open:'#..', close:'#..', off:'#..' } → 실제로 칠할 색 */
  function cellColorsOf(settings) {
    var cc = (settings && settings.cellColors) || {};
    var out = {};
    COLOR_KINDS.forEach(function (k) {
      var bg = hexOf(cc[k]);
      if (!bg) { out[k] = null; return; }
      var fg = autoFg(bg);
      out[k] = { bg: bg, fg: fg, line: mixHex(bg, fg, 0.45) };
    });
    return out;
  }
  /* 근무표 카드에 붙일 CSS 변수 문자열 (고른 색이 없으면 '') */
  function cellColorStyle(settings) {
    var cc = cellColorsOf(settings), out = [];
    COLOR_KINDS.forEach(function (k) {
      if (!cc[k]) return;
      out.push('--c-' + k + '-bg:' + cc[k].bg);
      out.push('--c-' + k + '-fg:' + cc[k].fg);
      if (k === 'off') out.push('--c-off-line:' + cc[k].line);
    });
    return out.join(';');
  }

  /* ---------------- 목표 정규 인원 (평일 / 토요일 / 일·공휴일) ---------------- */
  /* 예전 weekendStaff 하나만 있던 설정도 그 값을 이어받아요. */
  function staffTargets(settings) {
    var s = settings || {};
    var legacy = s.weekendStaff == null ? 3 : s.weekendStaff;
    return {
      weekday: s.weekdayStaff == null ? 3 : s.weekdayStaff,
      saturday: s.saturdayStaff == null ? legacy : s.saturdayStaff,
      sunHoliday: s.sunHolidayStaff == null ? legacy : s.sunHolidayStaff
    };
  }
  function staffNeedFor(settings, dateStr) {
    var t = staffTargets(settings);
    var d = String(dateStr == null ? '' : dateStr);
    if (!d) return t.weekday;
    if (isHoliday(d, settings)) return t.sunHoliday;   /* 공휴일은 요일과 상관없이 일·공휴일 인원 */
    var dw = dowOf(d);
    if (dw === 6) return t.saturday;
    if (dw === 0) return t.sunHoliday;
    return t.weekday;
  }
  /* 그날 정규 인원(1인분 이상) 충족 여부 */
  function staffCheck(employees, sched, settings, date) {
    var need = staffNeedFor(settings, date), full = 0;
    (employees || []).forEach(function (e) {
      var sh = parseShift((sched[e.id] || {})[date]);
      if (sh && sh.type === 'work' && (e.portion || 1) >= 1) full++;
    });
    return { need: need, full: full, short: Math.max(0, need - full) };
  }

  function autoAssign(ctx) {
    var employees = ctx.employees || [];
    var dates = ctx.dates || [];
    var s = ctx.settings || {};
    var rules = (ctx.rules || []).filter(ruleOn);
    var maxH = (s.enforce52 === false) ? 999 : (s.maxWeekly || 52);
    var openMin = toMin(s.openTime || '07:00');
    /* 주말·공휴일 영업 시작 */
    function openAt(d) { return openAtOf(s, d); }
    var openerH = s.openerStart == null ? 7 : s.openerStart;
    var midH = s.midStart == null ? 10 : s.midStart;
    var closeStart = toMin(s.closerStart || '12:00');
    var closeEnd = toMin(s.closerEnd || '21:30');
    /* 평일 / 토요일 / 일·공휴일 목표 인원을 따로 봐요 */
    var noClopen = s.noClopen !== false;
    /* 같은 시간대 최소 2일 연속 — 스위치가 꺼지면 연속성 우선순위·보정을 모두 건너뜀 */
    var keepStreak = s.keepShiftStreak !== false;
    /* 징검다리 근무(휴무-근무-휴무) 지양 — 스위치가 꺼지면 배정 시 고려도, 보정도 하지 않음 */
    var avoidIso = s.avoidSingleWorkDay !== false;

    var out = {}, hours = {}, weekendCnt = {}, closeCnt = {}, openCnt = {}, lastClose = {};
    var pinned = {}, ruleNotes = [];

    employees.forEach(function (e) {
      out[e.id] = mix({}, (ctx.sched || {})[e.id] || {});
      hours[e.id] = 0; weekendCnt[e.id] = 0; closeCnt[e.id] = 0; openCnt[e.id] = 0;
    });

    /* 1) 근무 코드 비우기 — 휴무·휴가·특이사항(직접 적은 칸)은 그대로 유지 */
    dates.forEach(function (d) {
      employees.forEach(function (e) {
        var sh = parseShift(out[e.id][d]);
        if (sh && sh.type !== 'work') return;
        delete out[e.id][d];
      });
    });

    function free(e, d) { return !out[e.id][d]; }
    function isPinned(e, d) { return !!pinned[e.id + ':' + d]; }
    function ruleName(e) { return e.nick || e.name; }

    function assign(e, d, code) {
      out[e.id][d] = code;
      var sh = parseShift(code);
      if (sh && sh.type === 'work') {
        hours[e.id] += sh.hours;
        if (isWeekend(d)) weekendCnt[e.id]++;
        else if (isHoliday(d, s)) weekendCnt[e.id]++;
        var k = shiftKind(sh, closeEndOf(s, d), openAt(d));
        if (k === 'open') openCnt[e.id]++;
        if (k === 'close') closeCnt[e.id]++;
      }
      return sh;
    }

    /* 집계를 되돌리며 배정 취소 (규칙이 기존 배정을 덮어쓸 때) */
    function unassign(e, d) {
      var sh = parseShift(out[e.id][d]);
      if (sh && sh.type === 'work') {
        hours[e.id] -= sh.hours;
        if (isWeekend(d)) weekendCnt[e.id]--;
        else if (isHoliday(d, s)) weekendCnt[e.id]--;
        var k = shiftKind(sh, closeEndOf(s, d), openAt(d));
        if (k === 'open') openCnt[e.id]--;
        if (k === 'close') closeCnt[e.id]--;
      }
      delete out[e.id][d];
    }

    /* 시간대별 기본 근무 코드 — 주말·공휴일은 짧은 영업시간에 맞춘 코드
       (오픈은 영업 종료에 퇴근, 마감은 정리 30분까지) */
    function slotCode(slot, d) {
      if (isOffDaySchedule(d, s)) {
        if (slot === 'open') return codeFromTimes(openAt(d), closeAtOf(s, d));
        return codeFromTimes(openAt(d), closeEndOf(s, d));
      }
      if (slot === 'open') return String(openerH);
      if (slot === 'close') return codeFromTimes(closeStart, closeEnd);
      return String(midH);
    }

    function ruleOf(e, d, slot, strength) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (strength && r.strength !== strength) continue;
        if (ruleMatches(r, e, d, slot, s)) return r;
      }
      return null;
    }

    /* 2) AR·TM 고정 시간대 반영 — 고정 시간은 평일 근무 기준이므로 주말·공휴일에는 넣지 않음 */
    if (s.fixedReflect !== false) {
      dates.forEach(function (d) {
        if (isOffDaySchedule(d, s)) return;
        var wd = dowOf(d);
        employees.forEach(function (e) {
          if (!e.fixed || !e.fixed.days || e.fixed.days.indexOf(wd) < 0) return;
          if (!e.fixed.start || !e.fixed.end) return;
          if (!free(e, d)) return;
          assign(e, d, codeFromTimes(toMin(e.fixed.start), toMin(e.fixed.end)));
        });
      });
    }

    /* 2-2) 고정(반드시) 규칙 — 휴무·휴가가 아닌 날 최우선 고정 배정 */
    dates.forEach(function (d) {
      employees.forEach(function (e) {
        var cur = parseShift(out[e.id][d]);
        if (cur && cur.type !== 'work') return;
        var slots = [];
        ['open', 'mid', 'close'].forEach(function (sl) { if (ruleOf(e, d, sl, 'require')) slots.push(sl); });
        if (!slots.length) return;
        var who = ruleName(e);
        if (e.fixed && e.fixed.days && e.fixed.days.indexOf(dowOf(d)) >= 0) {
          ruleNotes.push({ date: d, type: 'rule', msg: dowName(d) + ' ' + monthDay(d) + ' ' + who + ' — 고정 근무 시간이 있어 규칙은 건너뜀' });
          return;
        }
        if (slots.length > 1) {
          ruleNotes.push({ date: d, type: 'rule', msg: dowName(d) + ' ' + monthDay(d) + ' ' + who + ' — 규칙이 여러 개 겹쳐 ' + RULE_SLOTS[slots[0]] + ' 자리로 배정' });
        }
        var slot = slots[0];
        unassign(e, d);
        assign(e, d, slotCode(slot, d));
        pinned[e.id + ':' + d] = slot;
        if (slot === 'close') lastClose[e.id] = d;
        if (hours[e.id] > maxH + 0.01) {
          ruleNotes.push({ date: d, type: 'rule', msg: dowName(d) + ' ' + monthDay(d) + ' ' + who + ' — 고정 규칙 때문에 주 ' + maxH + '시간을 넘을 수 있어요' });
        }
      });
    });

    /* ---------------- 시간대 연속성 (한 시간대를 맡으면 최소 2일) ---------------- */
    /* 그날 그 직원의 시간대 (근무가 아니면 null) */
    function kindOn(e, d) {
      if (!d) return null;
      var sh = parseShift(out[e.id][d]);
      if (!sh || sh.type !== 'work') return null;
      return shiftKind(sh, closeEndOf(s, d), openAt(d));
    }
    /* 그날이 근무가 아닌 것으로 확정됐는지 (휴무·휴가·특이사항) — 기간 밖은 모름 */
    function offConfirmed(e, d) {
      if (!d) return false;
      var sh = parseShift(out[e.id][d]);
      return !!sh && sh.type !== 'work';
    }
    /* 전날 시간대 대비 얼마나 자연스러운지 — 0이 가장 좋음 */
    function contRank(prev, target) {
      if (!keepStreak) return 0;                        /* 스위치 OFF — 시간대를 이어 붙이지 않음 */
      if (!prev) return 1;                              /* 휴무·휴가 뒤 = 새로 시작 (페널티 없음) */
      if (prev === target) return 0;                    /* 같은 시간대 유지 → 최우선 */
      if (prev === 'mid' && target === 'open') return 2; /* 미들 → 오픈은 허용되는 전환 */
      return 3;
    }
    /* 1일짜리로 끊긴 시간대(징검다리) — 사용자가 허용한 전환은 빼고 셈 */
    function zigzagList() { return zigzags(employees, out, dates, s); }
    /* 우선 규칙을 지키지 못한 횟수 (연속성 보정이 규칙을 깨지 않게 판정) */
    function ruleMissCount() {
      var n = 0;
      rules.forEach(function (rl) {
        if (rl.strength === 'require') return;
        dates.forEach(function (dd) {
          employees.forEach(function (e) {
            if (!ruleEmpMatch(rl, e) || !ruleDaysMatch(rl, dd, s)) return;
            var sh = parseShift(out[e.id][dd]);
            if (!sh || sh.type !== 'work') return;
            if (shiftKind(sh, closeEndOf(s, dd), openAt(dd)) === rl.slot) return;
            n++;
          });
        });
      });
      return n;
    }
    function clopenCount() {
      if (!noClopen) return 0;
      var n = 0;
      for (var i = 0; i < dates.length - 1; i++) {
        var d = dates[i], nd = dates[i + 1];
        employees.forEach(function (e) {
          if (kindOn(e, d) === 'close' && kindOn(e, nd) === 'open') n++;
        });
      }
      return n;
    }

    /* 3) 정규 인력 배정 */
    dates.forEach(function (d, dayIdx) {
      var prevD = dayIdx > 0 ? dates[dayIdx - 1] : null;
      var need = staffNeedFor(s, d);
      var staffed = employees.filter(function (e) {
        var sh = parseShift(out[e.id][d]);
        return sh && sh.type === 'work' && (e.portion || 1) >= 1;
      });
      var dayPinned = {};
      employees.forEach(function (e) { var p = pinned[e.id + ':' + d]; if (p) dayPinned[p] = true; });
      var nextD = dayIdx + 1 < dates.length ? dates[dayIdx + 1] : null;
      /* 하루만 일하고 다시 쉬는 배치(휴무-근무-휴무)를 피함:
         전날 이미 나왔거나 내일 근무가 정해진 사람을 먼저, 앞뒤가 모두 쉬는 사람은 뒤로 */
      function isoRisk(e) {
        if (!avoidIso) return 0;
        if (kindOn(e, prevD)) return 0;
        if (nextD && isPinned(e, nextD)) return 0;
        return (prevD && nextD && offConfirmed(e, nextD)) ? 1 : 0;
      }
      var pool = employees.filter(function (e) {
        return (e.portion || 1) >= 1 && free(e, d);
      }).sort(function (a, b) {
        return (hours[a.id] - hours[b.id]) || (weekendCnt[a.id] - weekendCnt[b.id]) ||
          (isoRisk(a) - isoRisk(b)) || (a.id < b.id ? -1 : 1);
      });

      var picked = [];
      while (staffed.length + picked.length < need) {
        var cand = null, idx = -1;
        for (var i = 0; i < pool.length; i++) {
          if (hours[pool[i].id] + 8 <= maxH) { cand = pool[i]; idx = i; break; }
        }
        if (!cand) break;
        pool.splice(idx, 1);
        picked.push(cand);
      }

      /* 오픈 우선 규칙 — 그날 오픈할 사람이 없으면 규칙 대상자를 데려옴 */
      function prefOpenOf(e) { return ruleOf(e, d, 'open', 'prefer'); }
      var working0 = staffed.concat(picked);
      var hasPref = false;
      for (var w0 = 0; w0 < working0.length; w0++) { if (prefOpenOf(working0[w0])) { hasPref = true; break; } }
      if (!hasPref) {
        var cands = employees.filter(function (e) {
          if (!prefOpenOf(e)) return false;
          if (!free(e, d)) return false;
          if ((e.portion || 1) < 1) return false;
          if (hours[e.id] + 8 > maxH) return false;
          if (noClopen && lastClose[e.id] === addDays(d, -1)) return false;
          return true;
        }).sort(function (a, b) { return (hours[a.id] - hours[b.id]) || (a.id < b.id ? -1 : 1); });
        var bring = cands.length ? cands[0] : null;
        if (bring) {
          if (picked.length) {
            /* 인원 수는 그대로 두고 근로시간이 가장 많은 사람과 교체 */
            var drop = picked.slice().sort(function (a, b) { return hours[b.id] - hours[a.id]; })[0];
            picked = picked.filter(function (x) { return x !== drop; });
            picked.push(bring);
          } else if (staffed.length < need) {
            picked.push(bring);
          }
        }
      }

      if (picked.length) {
        function safeOf(e) { return !noClopen || lastClose[e.id] !== addDays(d, -1); }
        var pool2 = picked.slice();
        /* 오픈을 맡아도 마감 시간대에 바리스타가 남는지 (오픈 근무는 마감까지 못 닿음)
           내일 오픈 우선 규칙이 있어 오늘 마감을 맡을 수 없는 사람은 마감 후보로 보지 않음 */
        function canOpen(e) {
          if (!e.barista) return true;
          var ceDay = closeEndOf(s, d);
          for (var ci = 0; ci < staffed.length; ci++) {
            var se = staffed[ci];
            if (!se.barista) continue;
            var ssh = parseShift(out[se.id][d]);
            if (ssh && ssh.type === 'work' && ssh.end >= ceDay - 30) return true;
          }
          for (var cj = 0; cj < pool2.length; cj++) {
            var pe = pool2[cj];
            if (pe.id === e.id || !pe.barista) continue;
            if (noClopen && ruleOf(pe, addDays(d, 1), 'open', 'prefer')) continue;
            return true;
          }
          return false;
        }
        var opener = null;
        if (!dayPinned.open) {
          var ranked = pool2.slice().sort(function (a, b) {
            var ra = prefOpenOf(a) ? 0 : 1, rb = prefOpenOf(b) ? 0 : 1;
            if (ra !== rb) return ra - rb;
            if (safeOf(a) !== safeOf(b)) return (safeOf(a) ? 0 : 1) - (safeOf(b) ? 0 : 1);
            if (canOpen(a) !== canOpen(b)) return (canOpen(a) ? 0 : 1) - (canOpen(b) ? 0 : 1);
            var ca = contRank(kindOn(a, prevD), 'open'), cb = contRank(kindOn(b, prevD), 'open');
            if (ca !== cb) return ca - cb;
            return (openCnt[a.id] - openCnt[b.id]) || (hours[a.id] - hours[b.id]);
          });
          for (var i2 = 0; i2 < ranked.length; i2++) {
            if (safeOf(ranked[i2])) { opener = ranked[i2]; break; }
          }
          if (!opener) opener = ranked[0];
        }
        var rest = pool2.filter(function (e) { return e !== opener; });
        var closer = null;
        if (!dayPinned.close && rest.length) {
          /* 마감 시간대를 지킬 바리스타가 이미 없으면 마감은 바리스타가 맡음 */
          var ceDay = closeEndOf(s, d);
          var closeCovered = false;
          for (var s1 = 0; s1 < staffed.length; s1++) {
            var se = staffed[s1];
            if (!se.barista) continue;
            var ssh = parseShift(out[se.id][d]);
            if (ssh && ssh.type === 'work' && ssh.end >= ceDay - 30) { closeCovered = true; break; }
          }
          var closerPool = rest;
          if (!closeCovered) {
            var baristas = rest.filter(function (e) { return e.barista; });
            if (baristas.length) closerPool = baristas;
          }
          closerPool.sort(function (a, b) {
            var ra = ruleOf(a, d, 'close', 'prefer') ? 0 : 1, rb = ruleOf(b, d, 'close', 'prefer') ? 0 : 1;
            if (ra !== rb) return ra - rb;
            /* 내일 오픈 우선 규칙 대상자는 오늘 마감을 피함 (클로픈 때문에 규칙이 깨지지 않게) */
            var na = ruleOf(a, addDays(d, 1), 'open', 'prefer') ? 1 : 0;
            var nb = ruleOf(b, addDays(d, 1), 'open', 'prefer') ? 1 : 0;
            if (na !== nb) return na - nb;
            var ca = contRank(kindOn(a, prevD), 'close'), cb = contRank(kindOn(b, prevD), 'close');
            if (ca !== cb) return ca - cb;
            return (closeCnt[a.id] - closeCnt[b.id]) || (hours[a.id] - hours[b.id]);
          });
          closer = closerPool[0];
        }
        var mids = rest.filter(function (e) { return e !== closer; });

        if (opener) assign(opener, d, slotCode('open', d));
        if (closer) { assign(closer, d, slotCode('close', d)); lastClose[closer.id] = d; }
        mids.forEach(function (e) { assign(e, d, slotCode('mid', d)); });
      }
    });

    function gapMin(d) {
      var cov = coverage(employees, out, d, openAt(d), closeEndOf(s, d));
      return cov.gaps.reduce(function (a, g) { return a + (g.to - g.from); }, 0);
    }

    /* 4~5) 바리스타 커버리지 채우기 — 같은 날 같은 근로시간끼리 역할 교환 + 쉬는 바리스타 투입 */
    function fillCoverage() {
      for (var r1 = 0; r1 < 6; r1++) {
        var improved = false;
        for (var di = 0; di < dates.length; di++) {
          var d1 = dates[di];
          var base = gapMin(d1);
          if (!base) continue;
          var working = employees.filter(function (e) {
            var sh = parseShift(out[e.id][d1]);
            return sh && sh.type === 'work';
          });
          var best = null;
          for (var a = 0; a < working.length; a++) {
            for (var b = a + 1; b < working.length; b++) {
              var A = working[a], B = working[b];
              if (isPinned(A, d1) || isPinned(B, d1)) continue;
              if (!!A.barista === !!B.barista) continue;
              var ca = out[A.id][d1], cb = out[B.id][d1];
              var sa = parseShift(ca), sb = parseShift(cb);
              if (!sa || !sb || Math.abs(sa.hours - sb.hours) > 0.01) continue;
              out[A.id][d1] = cb; out[B.id][d1] = ca;
              var m = gapMin(d1);
              if (m < base && (!best || m < best.m)) best = { m: m, A: A, B: B, ca: ca, cb: cb };
              out[A.id][d1] = ca; out[B.id][d1] = cb;
            }
          }
          if (best) {
            out[best.A.id][d1] = best.cb;
            out[best.B.id][d1] = best.ca;
            improved = true;
          }
        }
        if (!improved) break;
      }

      for (var r2 = 0; r2 < 4; r2++) {
        var changed2 = false;
        for (var dj = 0; dj < dates.length && !changed2; dj++) {
          var d2 = dates[dj];
          var cov = coverage(employees, out, d2, openAt(d2), closeEndOf(s, d2));
          if (!cov.gaps.length) continue;
          var g = cov.gaps[0];
          var cEnd = closeEndOf(s, d2);
          var cands2 = employees.filter(function (e) {
            return e.barista && free(e, d2) && hours[e.id] + 8 <= maxH;
          }).sort(function (x, y) { return hours[x.id] - hours[y.id]; });
          if (!cands2.length) continue;
          var pick = cands2[0];
          var st = Math.max(openAt(d2), Math.floor(g.from / 60) * 60);
          var en = Math.max(g.to, st + 540);
          if (en > cEnd) en = cEnd;
          /* 너무 짧게 잡히면 8시간 근무로 늘림 (마감 쪽 빈자리면 출근을 앞당김) */
          if (en - st < 300) {
            if (en >= cEnd) st = Math.max(openAt(d2), en - 540);
            else en = Math.min(cEnd, st + 540);
          }
          assign(pick, d2, codeFromTimes(st, en));
          changed2 = true;
        }
        if (!changed2) break;
      }
    }

    /* 6) 마감 후 오픈(클로픈) 금지 — 고정 규칙으로 잡힌 근무는 옮기지 않음 */
    function fixClopen() {
      if (!noClopen) return;
      for (var i3 = 0; i3 < dates.length - 1; i3++) {
        (function (d, nd) {
          employees.forEach(function (e) {
            if (!isClopenAt(e, d, nd)) return;
            if (isPinned(e, nd)) return;
            /* 1) 다음 날(오픈)의 다른 바리스타와 교환 — 전날 마감한 사람은 빼야 새 클로픈이 안 생김 */
            var alt = employees.filter(function (o) {
              if (o.id === e.id) return false;
              if (isPinned(o, nd)) return false;
              if (!o.barista) return false;
              if (kindOn(o, d) === 'close') return false;
              var os = parseShift(out[o.id][nd]);
              if (!os || os.type !== 'work') return false;
              var ko = shiftKind(os, closeEndOf(s, nd), openAt(nd));
              return ko === 'mid' || ko === 'close';
            });
            alt.sort(function (x, y) {
              var kx = shiftKind(parseShift(out[x.id][nd]), closeEndOf(s, nd), openAt(nd)) === 'mid' ? 0 : 1;
              var ky = shiftKind(parseShift(out[y.id][nd]), closeEndOf(s, nd), openAt(nd)) === 'mid' ? 0 : 1;
              return (kx - ky) || (openCnt[x.id] - openCnt[y.id]);
            });
            /* 우선 배정 규칙을 깨지 않는 교환을 고름 */
            var ruleBase = ruleMissCount();
            for (var ai = 0; ai < alt.length; ai++) {
              var o = alt[ai];
              var eCode = out[e.id][nd], oCode = out[o.id][nd];
              unassign(o, nd); unassign(e, nd);
              assign(o, nd, eCode);
              assign(e, nd, oCode);
              if (ruleMissCount() <= ruleBase) return;
              unassign(o, nd); unassign(e, nd);
              assign(o, nd, oCode);
              assign(e, nd, eCode);
            }
            /* 2) 전날(마감)을 다른 바리스타의 미들·오픈 근무와 교환 */
            var gapBase = gapMin(d);
            var cBase = clopenBaseAt(d, nd);
            var alts2 = employees.filter(function (o) {
              if (o.id === e.id) return false;
              if (isPinned(o, d)) return false;
              if (!o.barista) return false;
              var ko = kindOn(o, d);
              if (ko !== 'mid' && ko !== 'open') return false;
              if (kindOn(o, nd) === 'open') return false;   /* 교환 뒤 그 사람이 클로픈이 되면 안 됨 */
              return true;
            }).sort(function (x, y) {
              return (kindOn(x, d) === 'mid' ? 0 : 1) - (kindOn(y, d) === 'mid' ? 0 : 1);
            });
            for (var aj = 0; aj < alts2.length; aj++) {
              var o2 = alts2[aj];
              var c1 = out[e.id][d], c2 = out[o2.id][d];
              unassign(o2, d); unassign(e, d);
              assign(o2, d, c1);
              assign(e, d, c2);
              var ok = !isClopenAt(e, d, nd) && ruleMissCount() <= ruleBase &&
                clopenBaseAt(d, nd) < cBase && gapMin(d) <= gapBase;
              if (ok) return;
              unassign(o2, d); unassign(e, d);
              assign(o2, d, c2);
              assign(e, d, c1);
            }
          });
        })(dates[i3], dates[i3 + 1]);
      }
    }
    function isClopenAt(e, d, nd) {
      var a = kindOn(e, d), b = kindOn(e, nd);
      return a === 'close' && b === 'open';
    }
    function clopenBaseAt(d, nd) {
      var n = 0;
      employees.forEach(function (e) { if (isClopenAt(e, d, nd)) n++; });
      return n;
    }

    /* 기간 안에서 가장 긴 주간 근로시간 / 정규 인력 근로시간 편차 (배분이 나빠지지 않게) */
    function periodWeeks() { return weeksOf(dates[0], dates[dates.length - 1]); }
    function weekMaxHours() {
      var ws = periodWeeks(), mx = 0;
      employees.forEach(function (e) {
        ws.forEach(function (w) {
          var h = 0;
          w.dates.forEach(function (dd) {
            var sh = parseShift(out[e.id][dd]);
            if (sh && sh.type === 'work') h += sh.hours;
          });
          if (h > mx) mx = h;
        });
      });
      return Math.round(mx * 10) / 10;
    }
    function hoursSpread() {
      var min = Infinity, max = -Infinity;
      employees.forEach(function (e) {
        if ((e.portion || 1) < 1) return;
        var h = 0;
        dates.forEach(function (dd) {
          var sh = parseShift(out[e.id][dd]);
          if (sh && sh.type === 'work') h += sh.hours;
        });
        if (h < min) min = h;
        if (h > max) max = h;
      });
      if (min === Infinity) return 0;
      return Math.round((max - min) * 10) / 10;
    }

    /* 6-2) 시간대 연속성 보정 — 하루 안에서 역할을 맞바꿔 1일짜리 시간대를 2일 이상 블록으로 붙임
       커버리지·클로픈·우선 규칙·주 52시간·근로시간 배분이 나빠지는 교환은 하지 않음 */
    function settleContinuity() {
      for (var rz = 0; rz < 10; rz++) {
        var zNow = zigzagList();
        if (!zNow.length) break;
        var gapBase = {}, ruleBase = ruleMissCount(), clopenBase = clopenCount();
        var spreadBase = hoursSpread(), weekBase = weekMaxHours();
        dates.forEach(function (dd) { gapBase[dd] = gapMin(dd); });
        var bestSwap = null;
        dates.forEach(function (dd) {
          var workers = employees.filter(function (e) {
            var sh = parseShift(out[e.id][dd]);
            return sh && sh.type === 'work';
          });
          for (var a = 0; a < workers.length; a++) {
            for (var b = a + 1; b < workers.length; b++) {
              var A = workers[a], B = workers[b];
              if (isPinned(A, dd) || isPinned(B, dd)) continue;
              var ca = out[A.id][dd], cb = out[B.id][dd];
              if (!ca || !cb || ca === cb) continue;
              var sa = parseShift(ca), sb = parseShift(cb);
              if (!sa || !sb || Math.abs(sa.hours - sb.hours) > 0.51) continue;
              if (kindOn(A, dd) === kindOn(B, dd)) continue;
              out[A.id][dd] = cb; out[B.id][dd] = ca;
              var z = zigzagList().length;
              var ok = z < zNow.length && ruleMissCount() <= ruleBase &&
                clopenCount() <= clopenBase && gapMin(dd) <= gapBase[dd] &&
                hoursSpread() <= spreadBase && weekMaxHours() <= Math.max(weekBase, maxH);
              out[A.id][dd] = ca; out[B.id][dd] = cb;
              if (ok && (!bestSwap || z < bestSwap.z)) bestSwap = { A: A, B: B, d: dd, ca: ca, cb: cb, z: z };
            }
          }
        });
        if (!bestSwap) break;
        out[bestSwap.A.id][bestSwap.d] = bestSwap.cb;
        out[bestSwap.B.id][bestSwap.d] = bestSwap.ca;
      }
    }

    /* 6-3) 휴무-근무-휴무 해소 — 같은 주 안에서 근무일을 맞바꿔 하루만 일하는 날을 없앰 */
    function settleIsolated() {
      if (!avoidIso) return;
      for (var ri = 0; ri < 8; ri++) {
        var base = isolatedWorks(employees, out, dates, s);
        if (!base.length) break;
        var ruleBase = ruleMissCount(), clopenBase = clopenCount();
        var spreadBase = hoursSpread(), weekBase = weekMaxHours();
        var gapBase = {};
        dates.forEach(function (dd) { gapBase[dd] = gapMin(dd); });
        var best = null;
        for (var bi = 0; bi < base.length; bi++) {
          var A = null;
          for (var ai = 0; ai < employees.length; ai++) {
            if (employees[ai].id === base[bi].empId) A = employees[ai];
          }
          if (!A) continue;
          var di = dates.indexOf(base[bi].date);
          if (di < 0) continue;
          var d = dates[di];
          var ka = kindOn(A, d);
          if (!ka) continue;
          for (var j = 0; j < dates.length; j++) {
            var d2 = dates[j];
            if (d2 === d) continue;
            if (!free(A, d2) || isPinned(A, d2)) continue;
            /* 옮긴 날이 다시 하루짜리로 남지 않게: 앞이나 뒤가 A의 근무일이어야 함 */
            if (!kindOn(A, dates[j - 1] || null) && !kindOn(A, dates[j + 1] || null)) continue;
            for (var bj = 0; bj < employees.length; bj++) {
              var B = employees[bj];
              if (B.id === A.id) continue;
              if (!!B.barista !== !!A.barista) continue;      /* 같은 직군 · 바리스타 조건 */
              if (!kindOn(B, d2) || !free(B, d)) continue;
              if (isPinned(B, d2) || isPinned(B, d)) continue;
              var kb = kindOn(B, d2);
              if (!kb) continue;
              var ca = out[A.id][d], cb = out[B.id][d2];
              unassign(A, d); unassign(B, d2);
              assign(A, d2, slotCode(kb, d2));
              assign(B, d, slotCode(ka, d));
              var iso = isolatedWorks(employees, out, dates, s).length;
              var ok = iso < base.length && (!best || iso < best.iso) &&
                ruleMissCount() <= ruleBase && clopenCount() <= clopenBase &&
                gapMin(d) <= gapBase[d] && gapMin(d2) <= gapBase[d2] &&
                hoursSpread() <= spreadBase && weekMaxHours() <= Math.max(weekBase, maxH);
              unassign(A, d2); unassign(B, d);
              assign(A, d, ca); assign(B, d2, cb);
              if (ok) best = { A: A, B: B, d: d, d2: d2, ka: ka, kb: kb, iso: iso };
            }
          }
        }
        if (!best) break;
        unassign(best.A, best.d); unassign(best.B, best.d2);
        assign(best.A, best.d2, slotCode(best.kb, best.d2));
        assign(best.B, best.d, slotCode(best.ka, best.d));
      }
    }

    fillCoverage();
    fixClopen();
    if (avoidIso) settleIsolated();               /* 스위치 OFF면 징검다리 보정을 건너뜀 */
    if (keepStreak) settleContinuity();           /* 스위치 OFF면 연속성 보정을 건너뜀 */
    fixClopen();                                  /* 보정 뒤 남은 클로픈 정리 */

    /* 7) 최종 검증 */
    var warn = [];
    var clopen = [];
    if (noClopen) {
      for (var cf = 0; cf < dates.length - 1; cf++) {
        (function (d, nd) {
          employees.forEach(function (e) {
            if (kindOn(e, d) === 'close' && kindOn(e, nd) === 'open') clopen.push({ date: nd, empId: e.id, name: e.name });
          });
        })(dates[cf], dates[cf + 1]);
      }
    }
    dates.forEach(function (d) {
      var cov2 = coverage(employees, out, d, openAt(d), closeEndOf(s, d));
      cov2.gaps.forEach(function (g2) {
        warn.push({ date: d, type: 'barista', from: g2.from, to: g2.to, msg: dowName(d) + ' ' + monthDay(d) + ' ' + fmtHM(g2.from) + '~' + fmtHM(g2.to) + ' 바리스타 없음' });
      });
      if (!dayStaff(employees, out, d)) warn.push({ date: d, type: 'empty', msg: dowName(d) + ' ' + monthDay(d) + ' 근무자 없음' });
    });
    clopen.forEach(function (c) {
      warn.push({ date: c.date, type: 'clopen', msg: dowName(c.date) + ' ' + monthDay(c.date) + ' ' + c.name + ' 클로픈(마감 다음 날 오픈)' });
    });
    /* 우선 규칙을 지키지 못한 경우 (휴무·휴가·52시간·클로픈 등으로 밀린 날) */
    dates.forEach(function (d) {
      rules.forEach(function (rl) {
        if (rl.strength === 'require') return;
        employees.forEach(function (e) {
          if (!ruleEmpMatch(rl, e) || !ruleDaysMatch(rl, d, s)) return;
          var sh = parseShift(out[e.id][d]);
          if (!sh || sh.type !== 'work') return;
          if (shiftKind(sh, closeEndOf(s, d), openAt(d)) === rl.slot) return;
          warn.push({ date: d, type: 'rule', msg: dowName(d) + ' ' + monthDay(d) + ' ' + ruleName(e) + ' — ' + (RULE_SLOTS[rl.slot] || '') + ' 우선 규칙을 지키지 못했어요' });
        });
      });
    });
    ruleNotes.forEach(function (n) { warn.push(n); });

    return { sched: out, warnings: warn, ruleCount: rules.length,
      keepShiftStreak: keepStreak, avoidSingleWorkDay: avoidIso,
      zigzags: keepStreak ? zigzagList() : [],
      isolated: avoidIso ? isolatedWorks(employees, out, dates, s) : [] };
  }

  /* ---------------- 엑셀 ---------------- */
  function wbSetCell(ws, XLSX, r, c, cell) {
    ws[XLSX.utils.encode_cell({ r: r, c: c })] = cell;
  }
  function timeCell(min) { return { t: 'n', v: min / 1440, z: 'hh:mm' }; }
  function fcell(f, v) { return v === undefined ? { t: 'n', f: f } : { t: 'n', f: f, v: v }; }
  function ncell(v) { return { t: 'n', v: v }; }
  function dayHeader(s, settings) {
    var hol = holidayName(s) && isHoliday(s, settings) ? '·' + holidayName(s) : '';
    return monthDay(s) + ' (' + dowName(s) + ')' + hol;
  }

  /* 52시간 시트 — 근무표 + 종합장 */
  function build52(XLSX, o) {
    var employees = o.employees, sched = o.sched, settings = o.settings;
    var start = o.period.start, end = o.period.end;
    var dates = datesBetween(start, end);
    var weeks = weeksOf(start, end);
    var n = dates.length;
    var stat = {};
    employees.forEach(function (e) { stat[e.id] = statsFor([e], sched, dates, settings)[0]; });

    var rows = [];
    rows.push(['커피앳웍스 이마빌딩점 근무표']);
    rows.push(['급여기간 ' + start + ' ~ ' + end + ' (' + n + '일) · 작성일 ' + (o.today || '')]);
    rows.push(['숫자 = 출근 시각 (9시간 체류 · 휴게 1시간 · 실근로 8시간 / 마감은 정리 30분 포함 8시간 30분) / "출근~퇴근" · 휴무 · 휴가']);

    var head = ['NO', '성명', '닉네임', '직책', '인분', '구분'];
    for (var i = 0; i < n; i++) head.push(dayHeader(dates[i], settings));
    head.push('근로일수', '총근로(h)', '휴무일수', '휴가일수');
    rows.push(head);

    var blocks = [];
    employees.forEach(function (e, ei) {
      var br = rows.length;
      var base = [ei + 1, e.name, e.nick || '', e.role || '', e.portion || 1, '근무'];
      var blankIn = [null, null, null, null, null, '출근'];
      var blankOut = [null, null, null, null, null, '퇴근'];
      var blankH = [null, null, null, null, null, '실근로(h)'];
      var k;
      for (k = 0; k < n; k++) { base.push(null); blankIn.push(null); blankOut.push(null); blankH.push(null); }
      for (k = 0; k < 4; k++) { base.push(null); blankIn.push(null); blankOut.push(null); blankH.push(null); }
      rows.push(base); rows.push(blankIn); rows.push(blankOut); rows.push(blankH);
      blocks.push({ emp: e, row: br, stat: stat[e.id] });
    });

    var ws = XLSX.utils.aoa_to_sheet(rows);

    blocks.forEach(function (b) {
      var rowWork = b.row, rowIn = b.row + 1, rowOut = b.row + 2, rowHour = b.row + 3;
      dates.forEach(function (d, di) {
        var col = 6 + di;
        var sh = parseShift((sched[b.emp.id] || {})[d]);
        var addr = XLSX.utils.encode_cell({ r: rowWork, c: col });
        if (sh && (sh.type === 'off' || sh.type === 'vac')) {
          ws[addr] = { t: 's', v: sh.type === 'off' ? '휴무' : '휴가' };
          return;
        }
        if (sh && sh.type === 'etc') { ws[addr] = { t: 's', v: sh.raw }; return; }
        if (sh && sh.type === 'work') {
          ws[addr] = { t: 's', v: sh.raw };
          wbSetCell(ws, XLSX, rowIn, col, timeCell(sh.start));
          wbSetCell(ws, XLSX, rowOut, col, timeCell(sh.end % 1440));
        }
        var a = XLSX.utils.encode_cell({ r: rowIn, c: col });
        var b2 = XLSX.utils.encode_cell({ r: rowOut, c: col });
        var f = 'IF(' + a + '="","",ROUND((' + b2 + '-' + a + ')*24-IF((' + b2 + '-' + a + ')*24>=9,1,IF((' + b2 + '-' + a + ')*24>=4,0.5,0)),2))';
        wbSetCell(ws, XLSX, rowHour, col, sh && sh.type === 'work' ? fcell(f, sh.hours) : fcell(f));
      });

      var c1 = XLSX.utils.encode_cell({ r: rowIn, c: 6 });
      var c2 = XLSX.utils.encode_cell({ r: rowIn, c: 6 + n - 1 });
      var w1 = XLSX.utils.encode_cell({ r: rowWork, c: 6 });
      var w2 = XLSX.utils.encode_cell({ r: rowWork, c: 6 + n - 1 });
      var h1 = XLSX.utils.encode_cell({ r: rowHour, c: 6 });
      var h2 = XLSX.utils.encode_cell({ r: rowHour, c: 6 + n - 1 });
      wbSetCell(ws, XLSX, rowWork, 6 + n, fcell('COUNT(' + c1 + ':' + c2 + ')', b.stat.days));
      wbSetCell(ws, XLSX, rowWork, 7 + n, fcell('ROUND(SUM(' + h1 + ':' + h2 + '),1)', b.stat.hours));
      wbSetCell(ws, XLSX, rowWork, 8 + n, fcell('COUNTIF(' + w1 + ':' + w2 + ',"휴무")', b.stat.off));
      wbSetCell(ws, XLSX, rowWork, 9 + n, fcell('COUNTIF(' + w1 + ':' + w2 + ',"휴가")', b.stat.vac));
    });

    var cols = [{ wch: 4 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 6 }, { wch: 11 }];
    for (var ci = 0; ci < n; ci++) cols.push({ wch: 11 });
    cols.push({ wch: 9 }, { wch: 10 }, { wch: 10 }, { wch: 10 });
    ws['!cols'] = cols;
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];

    /* ---- 종합장 ---- */
    var sum = [];
    sum.push(['종합장 · 커피앳웍스 이마빌딩점']);
    sum.push(['급여기간 ' + start + ' ~ ' + end + ' (' + n + '일) · 주간 근로시간으로 52시간 초과 여부를 확인']);
    var h2r = ['NO', '성명', '닉네임', '직책', '근무일수', '총근로(h)'];
    weeks.forEach(function (w, wi) { h2r.push((wi + 1) + '주차(' + monthDay(w.start) + '~' + monthDay(w.end) + ')'); });
    h2r.push('최대주간(h)', '52시간', '휴무', '휴가', '오픈', '미들', '마감', '주말·공휴일', '일평균(h)');
    sum.push(h2r);

    var weekStartCol = 6;
    var sumBlocks = [];
    employees.forEach(function (e, ei) {
      var br = sum.length;
      var rowArr = [ei + 1, e.name, e.nick || '', e.role || '', null, null];
      weeks.forEach(function () { rowArr.push(null); });
      for (var q = 0; q < 9; q++) rowArr.push(null);
      sum.push(rowArr);
      sumBlocks.push({ emp: e, row: br, stat: stat[e.id], block: blocks[ei] });
    });

    var ws2 = XLSX.utils.aoa_to_sheet(sum);
    sumBlocks.forEach(function (b) {
      var src = b.block;
      var rowWork = src.row, rowHour = src.row + 3;
      var in1 = XLSX.utils.encode_cell({ r: rowWork + 1, c: 6 });
      var in2 = XLSX.utils.encode_cell({ r: rowWork + 1, c: 6 + n - 1 });
      var hr1 = XLSX.utils.encode_cell({ r: rowHour, c: 6 });
      var hr2 = XLSX.utils.encode_cell({ r: rowHour, c: 6 + n - 1 });
      wbSetCell(ws2, XLSX, b.row, 4, fcell("COUNT('근무표'!" + in1 + ":" + in2 + ")", b.stat.days));
      wbSetCell(ws2, XLSX, b.row, 5, fcell("ROUND(SUM('근무표'!" + hr1 + ":" + hr2 + "),1)", b.stat.hours));

      var perWeek = [];
      weeks.forEach(function (w, wi) {
        var from = dates.indexOf(w.dates[0]), to = dates.indexOf(w.dates[w.dates.length - 1]);
        var a = XLSX.utils.encode_cell({ r: rowHour, c: 6 + from });
        var z = XLSX.utils.encode_cell({ r: rowHour, c: 6 + to });
        var hv = 0;
        w.dates.forEach(function (d) { var sh = parseShift((sched[b.emp.id] || {})[d]); if (sh && sh.type === 'work') hv += sh.hours; });
        hv = Math.round(hv * 10) / 10;
        perWeek.push(hv);
        wbSetCell(ws2, XLSX, b.row, weekStartCol + wi, fcell("ROUND(SUM('근무표'!" + a + ":" + z + "),1)", hv));
      });
      var mx = Math.max.apply(null, perWeek.concat([0]));
      var wFirst = XLSX.utils.encode_cell({ r: b.row, c: weekStartCol });
      var wLast = XLSX.utils.encode_cell({ r: b.row, c: weekStartCol + weeks.length - 1 });
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length, fcell('MAX(' + wFirst + ':' + wLast + ')', mx));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 1,
        { t: 's', f: 'IF(' + XLSX.utils.encode_cell({ r: b.row, c: weekStartCol + weeks.length }) + '>52,"초과","OK")', v: mx > 52 ? '초과' : 'OK' });
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 2,
        fcell("COUNTIF('근무표'!" + XLSX.utils.encode_cell({ r: rowWork, c: 6 }) + ":" + XLSX.utils.encode_cell({ r: rowWork, c: 6 + n - 1 }) + ',"휴무")', b.stat.off));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 3,
        fcell("COUNTIF('근무표'!" + XLSX.utils.encode_cell({ r: rowWork, c: 6 }) + ":" + XLSX.utils.encode_cell({ r: rowWork, c: 6 + n - 1 }) + ',"휴가")', b.stat.vac));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 4, ncell(b.stat.open));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 5, ncell(b.stat.mid));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 6, ncell(b.stat.close));
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 7, ncell(b.stat.weekend + (b.stat.holiday || 0)));
      var daysC = XLSX.utils.encode_cell({ r: b.row, c: 4 });
      var totC = XLSX.utils.encode_cell({ r: b.row, c: 5 });
      var avg = b.stat.days ? Math.round((b.stat.hours / b.stat.days) * 10) / 10 : 0;
      wbSetCell(ws2, XLSX, b.row, weekStartCol + weeks.length + 8, fcell('IF(' + daysC + '=0,0,ROUND(' + totC + '/' + daysC + ',1))', avg));
    });
    var cols2 = [{ wch: 4 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 9 }, { wch: 10 }];
    weeks.forEach(function () { cols2.push({ wch: 16 }); });
    for (var q2 = 0; q2 < 9; q2++) cols2.push({ wch: 9 });
    ws2['!cols'] = cols2;
    ws2['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 6 } }];

    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '근무표');
    XLSX.utils.book_append_sheet(wb, ws2, '종합장');
    return wb;
  }

  /* SPC IN 2.0 — 직원별 3줄(근무/출근/퇴근) + 주별 합계 */
  function buildSPC(XLSX, o) {
    var employees = o.employees, sched = o.sched, settings = o.settings;
    var start = o.period.start, end = o.period.end;
    var dates = datesBetween(start, end);
    var weeks = weeksOf(start, end);
    var n = dates.length;

    var rows = [];
    rows.push(['SPC IN 2.0']);
    rows.push(['점포명', '커피앳웍스 이마빌딩점', null, '급여기간', start + ' ~ ' + end + ' (' + n + '일)']);
    rows.push(['작성일', o.today || '', null, '기준', '9시간 체류 · 휴게 1시간 · 실근로 8시간 (마감은 8시간 30분)']);

    var head = ['구분', '성명', '닉네임'];
    dates.forEach(function (d) { head.push(dayHeader(d, settings)); });
    weeks.forEach(function (w, wi) { head.push((wi + 1) + '주 합계'); });
    head.push('총근무(일)', '총휴무(일)', '총근로(h)');
    rows.push(head);

    var blocks = [];
    employees.forEach(function (e) {
      var br = rows.length;
      var a = [null, e.name, e.nick || ''];
      var b = ['출근', null, null];
      var c = ['퇴근', null, null];
      for (var k = 0; k < n; k++) { a.push(null); b.push(null); c.push(null); }
      for (var k2 = 0; k2 < weeks.length; k2++) { a.push(null); b.push(null); c.push(null); }
      for (var k3 = 0; k3 < 3; k3++) { a.push(null); b.push(null); c.push(null); }
      rows.push(a); rows.push(b); rows.push(c);
      blocks.push({ emp: e, row: br, stat: statsFor([e], sched, dates, settings)[0] });
    });

    var ws = XLSX.utils.aoa_to_sheet(rows);

    blocks.forEach(function (b) {
      var rWork = b.row, rIn = b.row + 1, rOut = b.row + 2;
      ws[XLSX.utils.encode_cell({ r: rWork, c: 0 })] = { t: 's', v: '근무' };
      dates.forEach(function (d, di) {
        var col = 3 + di;
        var sh = parseShift((sched[b.emp.id] || {})[d]);
        if (sh && sh.type === 'work') {
          ws[XLSX.utils.encode_cell({ r: rWork, c: col })] = { t: 's', v: sh.raw };
          wbSetCell(ws, XLSX, rIn, col, timeCell(sh.start));
          wbSetCell(ws, XLSX, rOut, col, timeCell(sh.end % 1440));
        } else if (sh && (sh.type === 'off' || sh.type === 'vac')) {
          ws[XLSX.utils.encode_cell({ r: rWork, c: col })] = { t: 's', v: sh.type === 'off' ? '휴무' : '휴가' };
        } else if (sh && sh.type === 'etc') {
          ws[XLSX.utils.encode_cell({ r: rWork, c: col })] = { t: 's', v: sh.raw };
        }
      });

      weeks.forEach(function (w, wi) {
        var c1 = 3 + dates.indexOf(w.dates[0]);
        var c2 = 3 + dates.indexOf(w.dates[w.dates.length - 1]);
        var A = XLSX.utils.encode_cell({ r: rIn, c: c1 }) + ':' + XLSX.utils.encode_cell({ r: rIn, c: c2 });
        var B = XLSX.utils.encode_cell({ r: rOut, c: c1 }) + ':' + XLSX.utils.encode_cell({ r: rOut, c: c2 });
        var dur = '((' + B + '-' + A + ')*24)';
        var f = 'ROUND(SUMPRODUCT((' + A + '<>"")*' + dur + ')-1*SUMPRODUCT((' + A + '<>"")*(' + dur + '>=9))-0.5*SUMPRODUCT((' + A + '<>"")*(' + dur + '>=4)*(' + dur + '<9)),1)';
        var hv = 0;
        w.dates.forEach(function (d) { var sh = parseShift((sched[b.emp.id] || {})[d]); if (sh && sh.type === 'work') hv += sh.hours; });
        wbSetCell(ws, XLSX, rWork, 3 + n + wi, fcell(f, Math.round(hv * 10) / 10));
      });

      var allIn = XLSX.utils.encode_cell({ r: rIn, c: 3 }) + ':' + XLSX.utils.encode_cell({ r: rIn, c: 3 + n - 1 });
      var allWork = XLSX.utils.encode_cell({ r: rWork, c: 3 }) + ':' + XLSX.utils.encode_cell({ r: rWork, c: 3 + n - 1 });
      var wkFrom = 3 + n, wkTo = 3 + n + weeks.length - 1;
      var wkRange = XLSX.utils.encode_cell({ r: rWork, c: wkFrom }) + ':' + XLSX.utils.encode_cell({ r: rWork, c: wkTo });
      wbSetCell(ws, XLSX, rWork, 3 + n + weeks.length, fcell('COUNT(' + allIn + ')', b.stat.days));
      wbSetCell(ws, XLSX, rWork, 4 + n + weeks.length, fcell('COUNTIF(' + allWork + ',"휴무")', b.stat.off));
      wbSetCell(ws, XLSX, rWork, 5 + n + weeks.length, fcell('ROUND(SUM(' + wkRange + '),1)', b.stat.hours));
    });

    var cols = [{ wch: 8 }, { wch: 10 }, { wch: 8 }];
    for (var i = 0; i < n; i++) cols.push({ wch: 11 });
    weeks.forEach(function () { cols.push({ wch: 11 }); });
    cols.push({ wch: 11 }, { wch: 11 }, { wch: 11 });
    ws['!cols'] = cols;
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];

    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'SPC IN 2.0');
    return wb;
  }

  /* ---------------- 기본 데이터 ---------------- */
  function defaultEmployees() {
    return [
      { id: 'e1', name: '이원영', nick: '로웰', role: '점장', portion: 1, barista: true, fixed: null, memo: '' },
      { id: 'e2', name: '김희진', nick: '진', role: '헤드바리스타', portion: 1, barista: true, fixed: null, memo: '11/27~12/3 휴가' },
      { id: 'e3', name: '한아름', nick: '로미', role: '바리스타', portion: 1, barista: true, fixed: null, memo: '12/4~12/10 휴가' },
      { id: 'e4', name: '김규완', nick: '하디', role: '파트너', portion: 1, barista: false, fixed: null, memo: '평일 마감교육 · 주말 샌드교육' },
      { id: 'e5', name: '조윤채', nick: '유니', role: 'AR', portion: 0.5, barista: false, fixed: { days: [1, 2, 3, 4, 5], start: '07:00', end: '14:00' }, memo: '' },
      { id: 'e6', name: '고경빈', nick: '빈', role: 'AR', portion: 0.5, barista: false, fixed: { days: [1, 2, 3, 4, 5], start: '07:30', end: '13:30' }, memo: '' },
      { id: 'e7', name: '양찬희', nick: '희', role: 'AR', portion: 0.25, barista: false, fixed: { days: [1, 2, 3, 4, 5], start: '17:00', end: '21:00' }, memo: '' }
    ];
  }

  function defaultSettings() {
    return {
      openTime: '07:00', weekendOpenTime: 8,
      holidayOpenTime: 10, holidayCloserEnd: '17:30',
      holidays: {}, holidayOverrides: {},
      openerStart: 7, midStart: 10, closerStart: '12:00', closerEnd: '21:30',
      weekendCloserEnd: '17:30',
      weekdayStaff: 3, weekendStaff: 3,
      maxWeekly: 52, enforce52: true, noClopen: true, baristaCover: true, fixedReflect: true,
      cellColors: {},
      keepShiftStreak: true, avoidSingleWorkDay: true,
      payStartDay: 16,
      mode: 'week', anchor: '2026-12-07'
    };
  }

  /* 사진(12/7~12/13) 기준 예시 데이터 */
  function defaultSchedule() {
    return {
      e1: { '2026-12-07': '7', '2026-12-08': '7', '2026-12-09': '7', '2026-12-10': '7', '2026-12-11': '7', '2026-12-12': '휴무', '2026-12-13': '샌드교육' },
      e2: { '2026-12-07': '10', '2026-12-08': '8', '2026-12-09': '10', '2026-12-10': '10', '2026-12-11': '6', '2026-12-12': '8~17:30', '2026-12-13': '8~17:30' },
      e3: { '2026-12-07': '휴가', '2026-12-08': '휴가', '2026-12-09': '5', '2026-12-10': '6', '2026-12-11': '12~21:30', '2026-12-12': '8~17:30', '2026-12-13': '8~17:30' },
      e4: { '2026-12-07': '12~21:30', '2026-12-08': '12~21:30', '2026-12-09': '12~21:30', '2026-12-10': '12~21:30', '2026-12-11': '8', '2026-12-12': '6', '2026-12-13': '7' },
      e5: { '2026-12-07': '7~14', '2026-12-08': '7~14', '2026-12-09': '7~14', '2026-12-10': '7~14', '2026-12-11': '7~14' },
      e6: { '2026-12-07': '7:30~13:30', '2026-12-08': '7:30~13:30', '2026-12-09': '7:30~13:30', '2026-12-10': '7:30~13:30', '2026-12-11': '7:30~13:30' },
      e7: { '2026-12-07': '17~21', '2026-12-08': '17~21', '2026-12-09': '17~21', '2026-12-10': '17~21', '2026-12-11': '17~21' }
    };
  }

  function defaultSales() {
    return {
      '2026-12-07': 2103, '2026-12-08': 2231, '2026-12-09': 2537, '2026-12-10': 2414,
      '2026-12-11': 1863, '2026-12-12': 990, '2026-12-13': 555
    };
  }

  return {
    DOW: DOW, pad: pad, ymd: ymd, parseYmd: parseYmd, addDays: addDays, dowOf: dowOf, dowName: dowName,
    isWeekend: isWeekend, weekStartOf: weekStartOf, weekDates: weekDates, monthDay: monthDay,
    holidayName: holidayName, isHoliday: isHoliday, holidayLabel: holidayLabel,
    isOffDaySchedule: isOffDaySchedule, isHolidayOrWeekend: isHolidayOrWeekend, HOLIDAYS: HOLIDAYS,
    monthDayLong: monthDayLong, fullLabel: fullLabel, payPeriodFor: payPeriodFor, datesBetween: datesBetween, weeksOf: weeksOf,
    toMin: toMin, fmtHM: fmtHM, hmShort: hmShort, codeFromTimes: codeFromTimes, parseShift: parseShift,
    shiftKind: shiftKind, closeEndOf: closeEndOf, closeAtOf: closeAtOf, openAtOf: openAtOf, PRESETS: PRESETS, normalizeCode: normalizeCode,
    dayStaff: dayStaff, dayHours: dayHours, coverage: coverage, statsFor: statsFor, weeklyHours: weeklyHours,
    autoAssign: autoAssign, mix: mix, zigzags: zigzags, isolatedWorks: isolatedWorks,
    defaultRules: defaultRules, ruleOn: ruleOn, ruleDaysMatch: ruleDaysMatch, ruleEmpMatch: ruleEmpMatch,
    ruleMatches: ruleMatches, ruleTargetLabel: ruleTargetLabel, ruleLabel: ruleLabel,
    RULE_DAYS: RULE_DAYS, RULE_SLOTS: RULE_SLOTS, RULE_STRENGTH: RULE_STRENGTH,
    build52: build52, buildSPC: buildSPC,
    COLOR_PRESETS: COLOR_PRESETS, COLOR_KINDS: COLOR_KINDS,
    hexOf: hexOf, autoFg: autoFg, mixHex: mixHex, cellColorsOf: cellColorsOf, cellColorStyle: cellColorStyle,
    staffTargets: staffTargets, staffNeedFor: staffNeedFor, staffCheck: staffCheck,
    defaultEmployees: defaultEmployees, defaultSettings: defaultSettings,
    defaultSchedule: defaultSchedule, defaultSales: defaultSales
  };
});
