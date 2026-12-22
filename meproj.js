/* Workspace(#me) 프로젝트 관리 탭 3개: 마일스톤(ms) · 회의(meet) · 리포트(report).
   데이터는 일정 관리 탭(mestudy.js)이 읽어 온 것을 'study:data'로 그대로 받는다. 따로 저장하는 일감은 없다 (일감은 노션 업무 DB 한 곳).
   전부 규칙으로 계산한다. AI 호출 없음, 비용 0. 닉네임 · 일감 제목 · 날짜 · 상태만 보여 준다 */
(function () {
  // 마일스톤: 2026-12-20 회의에서 정한 4주 순서. 일감은 마감일이 들어가는 단계에 자동으로 붙는다. 날짜를 바꾸려면 여기만 고친다
  const MILESTONES = [
    { name: '시장 조사', from: '2026-12-21', to: '2026-12-27' },
    { name: '기획 · 프로토타입', from: '2026-12-28', to: '2027-01-03' },
    { name: '디벨롭', from: '2027-01-04', to: '2027-01-10' },
    { name: '1차 완성', from: '2027-01-11', to: '2027-01-17' }
  ];
  const ROBOT = { luda: '#105BFF', mint: '#13DDB1', pudding: '#FFBC00', popo: '#974DFF', mochi: '#FF6B8B', coco: '#FF7A32' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const D = iso => new Date(iso + 'T00:00:00Z');
  const days = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  const addD = (iso, n) => new Date(D(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
  const monday = iso => addD(iso, -((D(iso).getUTCDay() + 6) % 7));
  const sd = iso => `${D(iso).getUTCMonth() + 1}/${D(iso).getUTCDate()}`;
  const isLate = (t, today) => t.status !== 'done' && okDate(t.due) && t.due < today;
  const none = t => `<p class="meempty">${t}</p>`;

  // 같은 일감(제목·마감)을 여러 명이 맡으면 한 줄로 묶고 사람만 나란히 보여 준다
  function group(T) {
    const m = new Map();
    T.forEach(t => { const k = t.title.trim() + '|' + t.due; if (!m.has(k)) m.set(k, { title: t.title, due: t.due, list: [] }); m.get(k).list.push(t); });
    return [...m.values()].sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  }
  const wait = S => S.tasks.filter(t => t.status !== 'done' && (!t.who || !okDate(t.due)));          // 담당이나 날짜가 비어 있는 일감
  const tally = T => { const G = group(T); return [G.filter(g => g.list.every(t => t.status === 'done')).length, G.length]; };   // 묶은 줄 기준 [끝난 수, 전체]
  const person = (S, t) => { const m = S.members.find(x => x.id === t.who); return m ? `<span class="mpwho${t.status === 'done' ? ' done' : ''}"><i style="background:${ROBOT[m.robot] || '#888'}"></i>${esc(m.nick)}</span>` : ''; };
  function rows(S, T, today) {
    return `<ul class="mplist">${group(T).map(g => {
      const done = g.list.every(t => t.status === 'done'), late = g.list.some(t => isLate(t, today));
      return `<li class="${done ? 'done' : late ? 'late' : ''}"><b>${esc(g.title)}</b><span class="mpwhos">${g.list.map(t => person(S, t)).join('')}</span><time>${okDate(g.due) ? sd(g.due) : ''}</time></li>`;
    }).join('')}</ul>`;
  }

  // ---------- 마일스톤
  let pick = -1;
  function drawMs(st) {
    const { S, today } = st, T = S.tasks.filter(t => okDate(t.due));
    let now = MILESTONES.findIndex(m => today <= m.to); if (now < 0) now = MILESTONES.length - 1;
    const sel = pick < 0 ? now : pick, inM = m => T.filter(t => t.due >= m.from && t.due <= m.to);
    const cur = MILESTONES[sel], list = inM(cur), W = wait(S);
    $('mpms').innerHTML = `
     <div class="mpsteps">${MILESTONES.map((m, i) => {
       const [d, n] = tally(inM(m)), p = n ? Math.round(d / n * 100) : 0;
       const tag = today > m.to ? '지남' : today >= m.from ? `D-${days(today, m.to) || 'day'}` : '';
       return `<button type="button" class="mecard mpstep${i === now ? ' now' : ''}" data-ms="${i}" aria-pressed="${i === sel}">
        <span class="mpno">${i + 1}${tag ? `<em>${tag}</em>` : ''}</span><b>${esc(m.name)}</b><time>${sd(m.from)} ~ ${sd(m.to)}</time>
        <span class="mpbar"><i style="width:${p}%"></i></span><span class="mpcnt">${n ? `${d} / ${n}` : '일감 없음'}</span></button>`; }).join('')}</div>
     <section class="mecard"><div class="mech"><h3>${esc(cur.name)} 일감</h3></div>${list.length ? rows(S, list, today) : none('이 기간에 마감인 일감이 없어요.')}</section>
     ${W.length ? `<section class="mecard"><div class="mech"><h3>담당 · 날짜 정할 일감</h3><small>${W.length}개</small></div><div class="mpchips">${W.map(t => `<span>${esc(t.title)}</span>`).join('')}</div></section>` : ''}`;
  }

  // ---------- 회의: 다음 회의 전에 볼 안건을 자동으로 뽑는다
  function drawMeet(st) {
    const { S, today, next } = st;
    if (!next) { $('mpmeet').innerHTML = `<section class="mecard"><div class="mech"><h3>다음 회의</h3></div>${none('예정된 회의가 없어요.')}</section>`; return; }
    const past = (S.events || []).filter(e => okDate(e.date) && e.date < today).map(e => e.date).sort().pop() || addD(next.date, -7);
    const open = S.tasks.filter(t => t.status !== 'done');
    const late = open.filter(t => isLate(t, today)), due = open.filter(t => okDate(t.due) && t.due >= today && t.due <= next.date);
    const done = S.tasks.filter(t => t.status === 'done' && okDate(t.done_at) && t.done_at >= past);
    const free = wait(S).length;
    const abs = S.absences.filter(a => a.date === next.date).map(a => S.members.find(m => m.id === a.who)?.nick).filter(Boolean);
    const sec = (h, L, empty) => `<section class="mecard"><div class="mech"><h3>${h}</h3><small>${group(L).length}개</small></div>${L.length ? rows(S, L, today) : none(empty)}</section>`;
    $('mpmeet').innerHTML = `
     <section class="mecard mpnext"><div><h3>${esc(next.title)}</h3><p>${st.md(next.date)}${next.time ? ' ' + esc(next.time) : ''}${next.where ? ' · ' + esc(next.where) : ''}</p>${abs.length ? `<p class="msabs">불참: ${abs.map(esc).join(', ')}</p>` : ''}</div><strong>${esc(st.left())}</strong></section>
     ${late.length ? sec('마감 지난 일감', late, '') : ''}
     <div class="megrid g2">${sec('회의 전까지 끝낼 일', due, '회의 전에 마감인 일감이 없어요.')}${sec('지난 회의 뒤 끝낸 일', done, '아직 없어요.')}</div>
     ${free ? `<section class="mecard mpfree"><h3>담당 · 날짜 정할 일감 ${free}개</h3><button type="button" class="msbtn" data-mpgo="ms">목록 보기</button></section>` : ''}`;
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

  function draw(st) { if (!$('mpms') || !st) return; drawMs(st); drawMeet(st); drawReport(st); }
  $('view-me')?.addEventListener('click', e => {
    const s = e.target.closest('[data-ms]'); if (s) { pick = +s.dataset.ms; drawMs(window.__study); document.querySelector(`[data-ms="${pick}"]`)?.focus(); return; }
    const g = e.target.closest('[data-mpgo]'); if (g) { window.dispatchEvent(new CustomEvent('me:open', { detail: { tab: g.dataset.mpgo } })); scrollTo(0, 0); }
  });
  window.addEventListener('study:data', e => draw(e.detail));
  window.addEventListener('me:tab', () => { if (window.__study === null) ['mpms', 'mpmeet', 'mpreport'].forEach(i => { const el = $(i); if (el) el.innerHTML = none('프로젝트 정보를 불러오지 못했어요.'); }); else draw(window.__study); });
  draw(window.__study);
})();
