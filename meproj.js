/* Workspace(#me) 관리자용 탭 3개: 점검(check) · 공지(notice) · 리포트(report).
   일정 관리 탭 · 노션과 겹치지 않게: 점검 = 손봐야 할 것만 + 자동화 상태, 공지 = 디스코드에 붙여 넣을 글, 리포트 = 숫자.
   데이터는 mestudy.js가 읽어 온 것을 'study:data'로 그대로 받고, 자동화 상태만 GitHub 공개 실행 기록을 읽는다 (열쇠 없음).
   전부 규칙으로 계산한다. AI 호출 없음, 비용 0. 닉네임 · 일감 제목 · 날짜 · 상태만 보여 준다 */
(function () {
  const NOTION_TASKS = 'https://www.notion.so/43d44c9f3a20815395afc9cf1bf195ae';   // mestudy.js와 같은 노션 업무 DB
  const REPO = 'darudari/tfd-pm-workspace';                                          // 자동 수집이 도는 저장소 (읽기만)
  const ROBOT = { luda: '#105BFF', mint: '#13DDB1', pudding: '#FFBC00', popo: '#974DFF', mochi: '#FF6B8B', coco: '#FF7A32' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const D = iso => new Date(iso + 'T00:00:00Z');
  const addD = (iso, n) => new Date(D(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
  const monday = iso => addD(iso, -((D(iso).getUTCDay() + 6) % 7));
  const sd = iso => `${D(iso).getUTCMonth() + 1}/${D(iso).getUTCDate()}`;
  const isLate = (t, today) => t.status !== 'done' && okDate(t.due) && t.due < today;
  const md = iso => `${sd(iso)}(${'일월화수목금토'[D(iso).getUTCDay()]})`;
  const none = t => `<p class="meempty">${t}</p>`;

  // 같은 일감(제목·마감)을 여러 명이 맡으면 한 줄로 묶고 사람만 나란히 보여 준다
  function group(T) {
    const m = new Map();
    T.forEach(t => { const k = t.title.trim() + '|' + t.due; if (!m.has(k)) m.set(k, { title: t.title, due: t.due, list: [] }); m.get(k).list.push(t); });
    return [...m.values()].sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  }
  const tally = T => { const G = group(T); return [G.filter(g => g.list.every(t => t.status === 'done')).length, G.length]; };   // 묶은 줄 기준 [끝난 수, 전체]
  const person = (S, t) => { const m = S.members.find(x => x.id === t.who); return m ? `<span class="mpwho${t.status === 'done' ? ' done' : ''}"><i style="background:${ROBOT[m.robot] || '#888'}"></i>${esc(m.nick)}</span>` : ''; };
  function rows(S, T, today) {
    return `<ul class="mplist">${group(T).map(g => {
      const done = g.list.every(t => t.status === 'done'), late = g.list.some(t => isLate(t, today));
      return `<li class="${done ? 'done' : late ? 'late' : ''}"><b>${esc(g.title)}</b><span class="mpwhos">${g.list.map(t => person(S, t)).join('')}</span><time>${okDate(g.due) ? sd(g.due) : ''}</time></li>`;
    }).join('')}</ul>`;
  }

  const nick = (S, id) => S.members.find(m => m.id === id)?.nick || '';
  const names = (S, g) => [...new Set(g.list.map(t => nick(S, t.who)).filter(Boolean))].join(', ');
  const absent = (S, next) => next ? S.absences.filter(a => a.date === next.date).map(a => nick(S, a.who)).filter(Boolean) : [];

  // ---------- 점검: 관리자가 손봐야 할 것만. 문제가 없는 항목은 아래 한 줄로 접는다
  function checks(st) {
    const { S, today } = st, open = S.tasks.filter(t => t.status !== 'done'), late = open.filter(t => isLate(t, today));
    return [
      { h: '마감 지남', T: late, bad: 1 },
      { h: '시작일이 지났는데 시작 전', T: open.filter(t => t.who && t.status === 'todo' && okDate(t.start) && t.start < today && !late.includes(t)) },
      { h: '담당이나 날짜가 빈 일감', T: open.filter(t => !t.who || !okDate(t.due)), chips: 1 },
      { h: '일감 없는 멤버', M: S.members.filter(m => m.id !== 'admin' && !open.some(t => t.who === m.id)) }
    ].map(c => ({ ...c, n: c.M ? c.M.length : group(c.T).length }));
  }
  function drawCheck(st) {
    const { S, today } = st, C = checks(st), bad = C.filter(c => c.n), ok = C.filter(c => !c.n);
    $('mpcheck').innerHTML = `
     ${bad.map(c => `<section class="mecard"><div class="mech"><h3>${c.h}</h3><span class="mpn${c.bad ? ' bad' : ''}">${c.n}</span><a class="mplink" href="${NOTION_TASKS}" target="_blank" rel="noopener">노션에서 고치기</a></div>
       ${c.M ? `<div class="mpchips">${c.M.map(m => `<span>${esc(m.nick)}</span>`).join('')}</div>` : c.chips ? `<div class="mpchips">${group(c.T).map(g => `<span>${esc(g.title)}</span>`).join('')}</div>` : rows(S, c.T, today)}</section>`).join('')}
     ${ok.length ? `<section class="mecard"><div class="mech"><h3>문제 없음</h3></div><div class="mpchips mpfine">${ok.map(c => `<span>${c.h} 0</span>`).join('')}</div></section>` : ''}
     <section class="mecard"><div class="mech"><h3>자동화</h3></div><ul class="mplist" id="mpauto">${autoRows()}</ul></section>`;
  }
  // 자동화 상태: GitHub 공개 실행 기록 (로그인 없이 한 시간 60번까지라 점검 탭을 열 때만, 5분에 한 번)
  const AUTO = [{ f: 'meeting_notes.yml', h: '일정 · 일감 가져오기', max: 3 }, { f: 'dashboard.yml', h: '사이트에 올리기', max: 6 }];
  let runs = null, asked = 0;
  const ago = iso => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4)); return m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
  function autoRows() {
    return AUTO.map((a, i) => {
      const r = runs && runs[i], old = r && Date.now() - Date.parse(r.updated_at) > a.max * 36e5;
      const k = !runs ? ['', '확인 중'] : !r ? ['', '확인 못 함'] : r.conclusion !== 'success' ? ['late', '실패'] : old ? ['late', '늦음'] : ['good', '정상'];
      return `<li class="${k[0]}"><b>${a.h}</b><span class="mpst ${k[0]}">${k[1]}</span><time>${r ? ago(r.updated_at) : ''}</time><a class="mplink" href="https://github.com/${REPO}/actions/workflows/${a.f}" target="_blank" rel="noopener">직접 실행</a></li>`;
    }).join('');
  }
  async function loadAuto() {
    if (Date.now() - asked < 5 * 60e3) return; asked = Date.now();
    runs = await Promise.all(AUTO.map(a => fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${a.f}/runs?status=completed&per_page=1`).then(r => r.ok ? r.json() : null).then(j => j?.workflow_runs?.[0] || null).catch(() => null)));
    const el = $('mpauto'); if (el) el.innerHTML = autoRows();
  }

  // ---------- 공지: 디스코드에 그대로 붙여 넣는 글. 데이터가 바뀌면 글도 바뀐다
  function notices(st) {
    const { S, today, next } = st, open = S.tasks.filter(t => t.status !== 'done'), a = monday(today), b = addD(a, 6);
    const line = g => `- ${g.title}${names(S, g) ? ` (${names(S, g)})` : ''}${okDate(g.due) ? ` ~${md(g.due)}` : ''}`;
    const out = [], late = group(open.filter(t => isLate(t, today))), wk = group(open.filter(t => t.who && okDate(t.due) && t.due >= today && t.due <= b)), free = group(open.filter(t => !t.who));
    const did = group(S.tasks.filter(t => t.status === 'done' && okDate(t.done_at) && t.done_at >= a && t.done_at <= b)), abs = absent(S, next);
    if (late.length) out.push(['마감 확인', `마감이 지난 일감이에요. 끝냈으면 노션에서 완료로, 더 걸리면 마감일을 바꿔 주세요.\n${late.map(line).join('\n')}`]);
    if (next) out.push(['회의 안내', `${md(next.date)}${next.time ? ' ' + next.time : ''} ${next.title}${next.where ? `\n장소: ${next.where}` : ''}${abs.length ? `\n불참: ${abs.join(', ')}` : ''}\n못 오면 미리 불참 폼을 내 주세요.${st.form ? '\n' + st.form : ''}`]);
    if (wk.length) out.push(['이번 주 일감', `이번 주 마감인 일감이에요. 시작했으면 노션에서 진행으로 바꿔 주세요.\n${wk.map(line).join('\n')}`]);
    if (free.length) out.push(['담당 구하기', `담당이 없는 일감이에요. 맡고 싶은 걸 골라 주세요.\n${free.map(line).join('\n')}`]);
    out.push(['주간 정리', `이번 주 정리 (${sd(a)}~${sd(b)})\n끝낸 일감 ${did.length}개${did.length ? '\n' + did.map(line).join('\n') : ''}\n남은 일감 ${wk.length + late.length}개${wk.length + late.length ? '\n' + [...late, ...wk].map(line).join('\n') : ''}`]);
    return out;
  }
  let NOTE = [];
  function drawNotice(st) {
    NOTE = notices(st);
    $('mpnotice').innerHTML = `<div class="mpnotes">${NOTE.map(([h, t], i) => `<section class="mecard"><div class="mech"><h3>${h}</h3><button type="button" class="mplink" data-copy="${i}">복사</button></div><pre>${esc(t)}</pre></section>`).join('')}</div>`;
  }
  async function copy(b) {
    const t = NOTE[+b.dataset.copy][1]; let ok = true;
    try { await navigator.clipboard.writeText(t); } catch {
      const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); x.select(); ok = document.execCommand('copy'); x.remove(); }
    b.textContent = ok ? '복사됨' : '복사 안 됨'; setTimeout(() => { b.textContent = '복사'; }, 1600);
  }

  // ---------- 리포트: 이번 주(월~일) 숫자와 멤버별 진행
  function drawReport(st) {
    const { S, today } = st, a = monday(today), b = addD(a, 6), T = S.tasks;
    const wk = T.filter(t => t.who && okDate(t.due) && t.due >= a && t.due <= b), [wd, wn] = tally(wk);
    const tile = (k, v, bad) => `<div class="mecard mptile${bad ? ' bad' : ''}"><span>${k}</span><b>${v}</b></div>`;
    const late = T.filter(t => isLate(t, today)).length, free = T.filter(t => t.status !== 'done' && !t.who).length;
    const first = T.flatMap(t => [t.start, t.due, t.done_at]).filter(okDate).sort()[0] || a;     // 프로젝트 시작 전 주는 안 보여 준다
    const weeks = [3, 2, 1, 0].filter(n => addD(a, -7 * n + 6) >= first).map(n => { const s = addD(a, -7 * n), e = addD(s, 6); return { s, n: T.filter(t => t.status === 'done' && okDate(t.done_at) && t.done_at >= s && t.done_at <= e).length, now: !n }; });
    const mx = Math.max(1, ...weeks.map(w => w.n));
    $('mpreport').innerHTML = `
     <div class="mptiles">${tile('이번 주 완료', `${wd} / ${wn}`)}${tile('진행 중', T.filter(t => t.status === 'doing').length)}${tile('마감 지남', late, late)}${tile('담당 없음', free)}</div>
     <div class="megrid g2">
      <section class="mecard"><div class="mech"><h3>멤버별 진행</h3></div><div class="mpload">${S.members.map(m => { const L = T.filter(t => t.who === m.id), d = L.filter(t => t.status === 'done').length;
        return `<div><span class="mpwho"><i style="background:${ROBOT[m.robot] || '#888'}"></i>${esc(m.nick)}</span><span class="mpbar"><i style="width:${L.length ? d / L.length * 100 : 0}%"></i></span><b>${d} / ${L.length}</b></div>`; }).join('')}</div></section>
      <section class="mecard"><div class="mech"><h3>주마다 끝낸 일감</h3></div><div class="mpweeks">${weeks.map(w => `<div class="${w.now ? 'now' : ''}"><b>${w.n}</b><i style="height:${w.n / mx * 100}%"></i><time>${w.now ? '이번 주' : sd(w.s) + ' 주'}</time></div>`).join('')}</div></section>
     </div>`;
  }

  const PANES = ['mpcheck', 'mpnotice', 'mpreport'];
  function draw(st) { if (!$('mpcheck') || !st) return; drawCheck(st); drawNotice(st); drawReport(st); }
  $('view-me')?.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copy(b); });
  window.addEventListener('study:data', e => draw(e.detail));
  window.addEventListener('me:tab', e => {
    if (window.__study === null) PANES.forEach(i => { const el = $(i); if (el) el.innerHTML = none('프로젝트 정보를 불러오지 못했어요.'); });
    if (e.detail === 'check') loadAuto();
  });
  draw(window.__study);
  if ($('mpcheck') && !$('mpcheck').hidden) loadAuto();
})();
