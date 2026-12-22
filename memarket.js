/* Workspace(#me) 시장 조사 탭: Steam 타워 디펜스 게임을 찾고 정렬해 본다.
   데이터: data/defense_games.json (scripts/defense_games.py가 하루 한 번, 공개 Steam 수치만). AI 없음, 비용 0.
   고른 게임은 이 브라우저와 주소(?tab=market&g=번호,번호)에만 남는다. 서버로 보내는 것 없음 */
(function () {
  const RAW = 'https://raw.githubusercontent.com/darudari/pm-workspace/main/data/defense_games.json', LOCAL = 'data/defense_games.json';
  // 비교 박스(담기 · 나란히 비교 · 노션 표/링크 복사): 다른 곳에 쓰려고 이 탭에서만 뺐다 (2026-12-22 관리자 요청). 코드는 그대로 두고 true로 바꾸면 다시 보인다
  const COMPARE = false;
  const MAX = 5, PAGE = 30;
  const HIDE = new Set(['전략', '인디', '액션', '캐주얼', '싱글 플레이어', '2D', '3D', '탑다운', '시뮬레이션', '전술', '건설', '어드벤처']);   // 너무 넓은 태그는 버튼에서 뺀다
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => v == null ? '–' : v.toLocaleString('ko-KR');
  const won = v => v == null ? '–' : v ? '₩' + n(v) : '무료';
  const url = g => `https://store.steampowered.com/app/${g.id}/`;
  const q = new URLSearchParams(location.search);
  let D = null, asked = false, show = PAGE;
  const F = { q: '', tag: '', fresh: false, sort: 'reviews' };
  let PICK = (() => { try { return (q.get('g') ? q.get('g').split(',') : JSON.parse(localStorage.getItem('market.pick') || '[]')).filter(x => /^\d+$/.test(x)).slice(0, MAX); } catch { return []; } })();
  const keep = () => { try { localStorage.setItem('market.pick', JSON.stringify(PICK)); } catch {} };
  const picked = () => PICK.map(id => D.games.find(g => g.id === id)).filter(Boolean);

  const COLS = [['출시', g => g.date.slice(0, 7).replace('-', '.')], ['정가', g => won(g.price)], ['긍정률', g => g.pos + '%'], ['리뷰', g => n(g.reviews)], ['지금 동접', g => n(g.ccu)], ['특징', g => g.tags.slice(0, 4).join(', ')]];
  function list() {
    const s = F.q.trim().toLowerCase(), year = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
    const key = { reviews: g => -g.reviews, pos: g => -g.pos * 1e7 - g.reviews, ccu: g => -(g.ccu ?? -1), date: g => -Date.parse(g.date) }[F.sort];
    return D.games.filter(g => (!s || (g.name + ' ' + g.tags.join(' ')).toLowerCase().includes(s)) && (!F.tag || g.tags.includes(F.tag)) && (!F.fresh || g.date >= year)).sort((a, b) => key(a) - key(b));
  }
  function drawPick() {
    const P = picked(), el = $('mkpick'); if (!el) return;
    el.innerHTML = `<div class="mech"><h3>비교</h3><span class="mpn">${P.length} / ${MAX}</span>${P.length ? '<button type="button" class="mplink" data-mk="link">링크 복사</button><button type="button" class="msbtn" data-mk="table">노션 표로 복사</button>' : ''}</div>
     ${P.length ? `<div class="scroll mkcmp"><table><thead><tr><th></th>${P.map(g => `<th><a href="${url(g)}" target="_blank" rel="noopener">${esc(g.name)}</a><button type="button" data-pick="${g.id}" aria-label="${esc(g.name)} 빼기">×</button></th>`).join('')}<th class="mid">디펜스 중간값</th></tr></thead>
       <tbody>${COLS.map(([h, f]) => `<tr><th>${h}</th>${P.map(g => `<td>${esc(f(g))}</td>`).join('')}<td class="mid">${h === '정가' ? won(D.price_median) : h === '긍정률' ? D.pos_median + '%' : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="meempty">아래에서 게임을 골라 담아 주세요.</p>'}`;
  }
  function drawList() {
    const el = $('mklist'); if (!el) return; const L = list();
    el.innerHTML = `${L.length ? `<ul class="mklist${COMPARE ? '' : ' nopick'}">${L.slice(0, show).map(g => { const on = PICK.includes(g.id), full = !on && PICK.length >= MAX; return `<li>
       <div class="mkn"><a href="${url(g)}" target="_blank" rel="noopener">${esc(g.name)}</a><span>${esc(g.tags.slice(0, 4).join(' · '))}</span></div>
       ${COLS.slice(0, 5).map(([h, f]) => `<div class="mkc"><small>${h}</small>${esc(f(g))}</div>`).join('')}
       ${COMPARE ? `<button type="button" class="mplink${on ? ' on' : ''}" data-pick="${g.id}" aria-pressed="${on}"${full ? ' disabled' : ''}>${on ? '담음' : '담기'}</button>` : ''}</li>`; }).join('')}</ul>${L.length > show ? '<button type="button" class="mplink mkmore" data-mk="more">더 보기</button>' : ''}` : '<p class="meempty">맞는 게임이 없어요.</p>'}`;
  }
  function draw() {
    const el = $('mpmarket'); if (!el) return;
    const tags = D.combos.filter(c => !HIDE.has(c.tag)).slice(0, 14);
    el.innerHTML = `${COMPARE ? '<section class="mecard" id="mkpick"></section>' : ''}
     <section class="mecard"><div class="mkbar"><input type="search" id="mkq" placeholder="게임·특징 찾기" aria-label="게임·특징 찾기">
       <select id="mksort" aria-label="정렬"><option value="reviews">리뷰 많은 순</option><option value="pos">긍정률 높은 순</option><option value="ccu">지금 동접 순</option><option value="date">최근 출시 순</option></select></div>
      <div class="mpchips mktags"><button type="button" data-fresh aria-pressed="false">최근 1년 신작</button>${tags.map(c => `<button type="button" data-tag="${esc(c.tag)}" aria-pressed="false">${esc(c.tag)}</button>`).join('')}</div>
      <div id="mklist"></div></section>
     <p class="msupd">Steam 타워 디펜스 ${n(D.scanned)}개 중 ${D.games.length}개 · ${esc(D.built)} 기준</p>`;
    drawPick(); drawList();
  }
  // 노션은 붙여 넣은 HTML 표를 표 블록으로 바꿔 준다. 글자만 받는 곳에는 마크다운 표로 들어간다
  async function copyTable() {
    const P = picked(), head = ['게임', ...COLS.map(c => c[0])], body = P.map(g => [g.name, ...COLS.map(c => String(c[1](g)))]);
    const cell = s => String(s).replace(/\|/g, '/');
    const text = [head, head.map(() => '---'), ...body].map(r => `| ${r.map(cell).join(' | ')} |`).join('\n');
    const h = `<table><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${body.map((r, i) => `<tr>${r.map((x, j) => `<td>${j ? esc(x) : `<a href="${url(P[i])}">${esc(x)}</a>`}</td>`).join('')}</tr>`).join('')}</table>`;
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([h], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); return true; }
    catch { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
  }
  const linkUrl = () => `${location.origin}${location.pathname}?tab=market&g=${PICK.join(',')}#me`;
  const said = (b, ok) => { const t = b.textContent; b.textContent = ok ? '복사됨' : '복사 안 됨'; setTimeout(() => { b.textContent = t; }, 1600); };

  const pane = $('mpmarket'); if (!pane) return;
  pane.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || !D) return;
    if (b.dataset.pick) { const id = b.dataset.pick; PICK = PICK.includes(id) ? PICK.filter(x => x !== id) : PICK.length < MAX ? [...PICK, id] : PICK; keep(); drawPick(); drawList(); return; }
    if (b.dataset.tag != null) F.tag = F.tag === b.dataset.tag ? '' : b.dataset.tag;
    else if (b.dataset.fresh != null) F.fresh = !F.fresh;
    else if (b.dataset.mk === 'more') { show += PAGE; drawList(); return; }
    else if (b.dataset.mk === 'table') { said(b, await copyTable()); return; }
    else if (b.dataset.mk === 'link') { let ok = true; try { await navigator.clipboard.writeText(linkUrl()); } catch { ok = false; } said(b, ok); return; }
    else return;
    show = PAGE; pane.querySelectorAll('[data-tag]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tag === F.tag)); pane.querySelector('[data-fresh]').setAttribute('aria-pressed', F.fresh); drawList();
  });
  pane.addEventListener('input', e => { if (e.target.id === 'mkq') F.q = e.target.value; else if (e.target.id === 'mksort') F.sort = e.target.value; else return; show = PAGE; drawList(); });

  const get = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  async function load() {
    if (asked) return; asked = true;
    D = await get(RAW) || await get(LOCAL);
    if (!D) { asked = false; pane.innerHTML = '<p class="meempty">게임 정보를 불러오지 못했어요.</p>'; return; }
    PICK = PICK.filter(id => D.games.some(g => g.id === id));
    draw();
  }
  window.addEventListener('me:tab', e => { if (e.detail === 'market') load(); });
  if (!pane.hidden) load();
})();
