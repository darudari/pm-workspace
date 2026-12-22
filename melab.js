/* Workspace(#me) 게임 만들기 탭 2개: 밸런스(balance) · 플레이테스트(play). 전부 이 브라우저 안에서만 계산·저장한다. AI 없음, 서버로 보내는 것 없음.
   밸런스: 한 줄 길 위 디펜스를 0.1초 단위로 돌려 몇 웨이브에서 막히는지 본다. 상태는 주소(?tab=balance&b=…)로 공유한다
   플레이테스트: 의견을 적어 디스코드에 붙여 넣을 글로 복사한다 (공개 사이트라 의견을 모아서 띄우지 않는다) */
(function () {
  const PROTOTYPE_URL = '';            // 프로토타입이 나오면 여기에 https 주소만 넣는다. 비어 있으면 '준비 중'으로 보인다
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const num = v => Math.round(v * 100) / 100;
  async function copy(b, text, html) {
    const old = b.textContent; let ok = true;
    try { if (html) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); else await navigator.clipboard.writeText(text); }
    catch { try { await navigator.clipboard.writeText(text); } catch { ok = false; } }
    b.textContent = ok ? '복사됨' : '복사 안 됨'; setTimeout(() => { b.textContent = old; }, 1600);
  }

  // ---------- 밸런스
  const TF = [['name', '이름'], ['dmg', '공격력', .1, 1e6], ['rate', '초당 공격', .05, 10], ['range', '사거리', .5, 50], ['hit', '한 번에 맞는 수', 1, 50], ['cost', '가격', 1, 1e6]];
  const EF = [['hp', '첫 웨이브 체력', 1, 1e7], ['hpUp', '웨이브마다 체력 +%', 0, 200], ['n', '첫 웨이브 마리 수', 1, 50], ['nUp', '웨이브마다 마리 수 +', 0, 5], ['speed', '속도 (칸/초)', .5, 20], ['gap', '나오는 간격 (초)', .1, 10], ['reward', '한 마리 보상', 0, 1e5]];
  const MF = [['path', '길 길이 (칸)', 5, 100], ['gold', '시작 골드', 0, 1e6], ['life', '목숨', 1, 1000], ['waves', '웨이브 수', 1, 30]];
  const BASE = { t: [{ name: '화살', dmg: 10, rate: 1.5, range: 3, hit: 1, cost: 50 }, { name: '대포', dmg: 25, rate: .5, range: 2.5, hit: 3, cost: 90 }, { name: '저격', dmg: 60, rate: .4, range: 6, hit: 1, cost: 120 }],
    e: { hp: 40, hpUp: 18, n: 8, nUp: 1, speed: 1.5, gap: .8, reward: 6 }, m: { path: 24, gold: 200, life: 20, waves: 20 } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const lim = (v, f, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(f[3], Math.max(f[2], v)) : d; };
  // 주소·저장값은 믿지 않고 칸마다 범위를 맞춘다
  function clean(x) {
    const o = clone(BASE); if (!x || typeof x !== 'object') return o;
    if (Array.isArray(x.t) && x.t.length) o.t = x.t.slice(0, 6).map(t => { const r = { name: String(t?.name ?? '').slice(0, 12) || '타워' }; TF.slice(1).forEach(f => { r[f[0]] = lim(t?.[f[0]], f, BASE.t[0][f[0]]); }); r.hit = Math.round(r.hit); return r; });
    EF.forEach(f => { o.e[f[0]] = lim(x.e?.[f[0]], f, o.e[f[0]]); }); MF.forEach(f => { o.m[f[0]] = lim(x.m?.[f[0]], f, o.m[f[0]]); });
    o.e.n = Math.round(o.e.n); o.m.waves = Math.round(o.m.waves); o.m.life = Math.round(o.m.life); return o;
  }
  const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = s => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return null; } };

  // 규칙: 웨이브 전에 가진 골드로 살 수 있는 타워 중 가장 적게 지은 것부터 산다. 타워는 길을 따라 고르게 놓고, 사거리 안 맨 앞 적을 쏜다
  const SPOT = i => { let f = .5, r = 0; for (i += 1; i; i >>= 1, f /= 2) r += f * (i & 1); return r; };   // 0.5, 0.25, 0.75 … 고르게 퍼지는 자리
  function simulate(P) {
    const { t: T, e: E, m: M } = P, own = T.map(() => 0), towers = [], out = []; let gold = M.gold, life = M.life; const dt = .1;
    for (let w = 1; w <= M.waves && life > 0; w++) {
      for (;;) { let k = -1; T.forEach((t, i) => { if (t.cost <= gold && (k < 0 || own[i] < own[k])) k = i; }); if (k < 0 || towers.length >= 60) break; gold -= T[k].cost; own[k]++; towers.push({ t: T[k], x: SPOT(towers.length) * M.path, cd: 0 }); }
      const hp = E.hp * Math.pow(1 + E.hpUp / 100, w - 1), n = Math.round(E.n + E.nUp * (w - 1));
      let live = [], born = 0, clock = 0, leak = 0, kill = 0; towers.forEach(o => { o.cd = 0; });
      while (born < n || live.length) {
        while (born < n && clock >= born * E.gap - 1e-9) { live.push({ x: 0, hp }); born++; }
        for (const o of towers) {                                       // live는 늘 앞선 적부터 (모두 같은 속도)
          o.cd -= dt; if (o.cd > 0) continue; let hit = 0;
          for (const f of live) { if (f.x < o.x - o.t.range) break; if (f.hp <= 0 || f.x > o.x + o.t.range) continue; f.hp -= o.t.dmg; if (++hit >= o.t.hit) break; }
          o.cd = hit ? o.cd + 1 / o.t.rate : 0;
        }
        for (const f of live) f.x += E.speed * dt;
        live = live.filter(f => { if (f.hp <= 0) { kill++; return false; } if (f.x >= M.path) { leak++; return false; } return true; });
        clock += dt;
      }
      life = Math.max(0, life - leak); gold += kill * E.reward;
      out.push({ w, n, hp: Math.round(hp), kill, leak, life, own: own.slice() });
    }
    return { out, dead: life <= 0 ? out.length : 0 };
  }
  // 막히면: 체력 증가율을 얼마로 낮추면 끝까지 가는지 찾는다
  function advise(P) {
    let lo = 0, hi = P.e.hpUp; const ok = v => { const q = clone(P); q.e.hpUp = v; return !simulate(q).dead; };
    if (!ok(0)) return null; for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; ok(mid) ? lo = mid : hi = mid; } return Math.floor(lo * 10) / 10;
  }

  const q = new URLSearchParams(location.search); let B = clean(q.get('b') ? unpack(q.get('b')) : read('balance')), R = null, timer = 0;
  const field = (g, f, v) => `<label><span>${f[1]}</span><input type="number" inputmode="decimal" step="any" min="${f[2]}" max="${f[3]}" data-g="${g}" data-k="${f[0]}" value="${num(v)}"></label>`;
  function drawBalance() {
    $('mpbalance').innerHTML = `<section class="mecard mbres" id="mbres" aria-live="polite"></section>
     <section class="mecard"><div class="mech"><h3>타워</h3>${B.t.length < 6 ? '<button type="button" class="mplink" data-b="add">타워 추가</button>' : ''}</div><div class="scroll mbtw"><table><thead><tr>${TF.map(f => `<th>${f[1]}</th>`).join('')}<th>초당 피해</th><th>100골드당</th><th></th></tr></thead><tbody>${B.t.map((t, i) => `<tr>${TF.map((f, j) => `<td><input ${j ? `type="number" inputmode="decimal" step="any" min="${f[2]}" max="${f[3]}"` : 'maxlength="12"'} data-g="t" data-i="${i}" data-k="${f[0]}" aria-label="${f[1]}" value="${esc(j ? num(t[f[0]]) : t.name)}"></td>`).join('')}<td data-dps="${i}"></td><td data-eff="${i}"></td><td>${B.t.length > 1 ? `<button type="button" class="mbx" data-b="del" data-i="${i}" aria-label="${esc(t.name)} 지우기">×</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>
     <div class="megrid g2"><section class="mecard"><div class="mech"><h3>적</h3></div><div class="mbf">${EF.map(f => field('e', f, B.e[f[0]])).join('')}</div></section>
      <section class="mecard"><div class="mech"><h3>맵</h3><button type="button" class="mplink" data-b="reset">예시로 되돌리기</button></div><div class="mbf">${MF.map(f => field('m', f, B.m[f[0]])).join('')}</div></section></div>`;
    calc();
  }
  function calc() {
    R = simulate(B); const tip = R.dead ? advise(B) : null, el = $('mbres'); if (!el) return;
    B.t.forEach((t, i) => { const d = t.dmg * t.rate * t.hit; el.parentNode.querySelector(`[data-dps="${i}"]`).textContent = num(d); el.parentNode.querySelector(`[data-eff="${i}"]`).textContent = num(d / t.cost * 100); });
    const first = R.out.find(r => r.leak), last = R.out[R.out.length - 1];
    el.innerHTML = `<div class="mech"><h3>${R.dead ? `${R.dead}웨이브에서 막혀요` : `${B.m.waves}웨이브까지 다 막아요`}</h3><button type="button" class="mplink" data-b="link">링크 복사</button><button type="button" class="msbtn" data-b="table">노션 표로 복사</button></div>
     <div class="mbbars" role="img" aria-label="웨이브마다 막은 적 비율">${Array.from({ length: B.m.waves }, (_, i) => { const r = R.out[i], p = r ? r.kill / r.n * 100 : 0; return `<div class="${!r ? 'mboff' : r.leak ? 'mbad' : ''}" title="${r ? `${r.w}웨이브: ${r.n}마리 중 ${r.leak}마리 놓침, 남은 목숨 ${r.life}` : `${i + 1}웨이브`}"><span><i style="height:${p}%"></i></span><time>${i + 1}</time></div>`; }).join('')}</div>
     <p class="mbsum"><span>${first ? `첫 놓침 <b>${first.w}웨이브</b>` : '놓친 적 <b>없음</b>'}</span><span>남은 목숨 <b>${last.life}</b></span><span>지은 타워 <b>${B.t.map((t, i) => `${esc(t.name)} ${last.own[i]}`).join(' · ')}</b></span>${R.dead ? `<span>${tip == null ? '체력 증가를 없애도 막혀요. 타워나 골드를 올려 보세요.' : `체력 증가를 <b>${tip}%</b>로 낮추면 끝까지 막아요.`}</span>` : ''}</p>`;
  }
  $('mpbalance')?.addEventListener('input', e => {
    const x = e.target, g = x.dataset.g; if (!g) return; const o = g === 't' ? B.t[+x.dataset.i] : B[g], f = (g === 't' ? TF : g === 'e' ? EF : MF).find(f => f[0] === x.dataset.k);
    if (f[0] === 'name') o.name = x.value.trim() || '타워'; else { if (x.value === '') return; o[f[0]] = lim(x.value, f, o[f[0]]); if (['hit', 'n', 'waves', 'life'].includes(f[0])) o[f[0]] = Math.round(o[f[0]]); }
    save('balance', B); clearTimeout(timer); timer = setTimeout(calc, 250);
  });
  $('mpbalance')?.addEventListener('change', e => { const x = e.target, g = x.dataset.g; if (g && x.dataset.k !== 'name') x.value = num(g === 't' ? B.t[+x.dataset.i][x.dataset.k] : B[g][x.dataset.k]); });
  $('mpbalance')?.addEventListener('click', e => {
    let b = e.target.closest("[data-b]"); if (!b) return; const k = b.dataset.b;
    if (k === 'link') return copy(b, `${location.origin}${location.pathname}?tab=balance&b=${pack(B)}#me`);
    if (k === 'table') { clearTimeout(timer); calc(); b = $('mpbalance').querySelector('[data-b=table]');
      const H = ['웨이브', '적 수', '적 체력', '놓친 적', '남은 목숨', ...B.t.map(t => t.name)], L = R.out.map(r => [r.w, r.n, r.hp, r.leak, r.life, ...r.own]), c = s => String(s).replace(/\|/g, '/');
      return copy(b, [H, H.map(() => '---'), ...L].map(r => `| ${r.map(c).join(' | ')} |`).join('\n'), `<table>${[H, ...L].map((r, i) => `<tr>${r.map(x => `<t${i ? 'd' : 'h'}>${esc(x)}</t${i ? 'd' : 'h'}>`).join('')}</tr>`).join('')}</table>`); }
    if (k === 'add') B.t.push({ ...BASE.t[0], name: '새 타워' }); else if (k === 'del') B.t.splice(+b.dataset.i, 1); else if (k === 'reset') B = clone(BASE);
    save('balance', B); drawBalance();
  });

  // ---------- 플레이테스트
  const ASK = [['hard', '난이도', ['너무 쉬움', '쉬움', '딱 좋음', '어려움', '너무 어려움']], ['again', '한 판 더 하고 싶은지', ['네', '글쎄요', '아니요']], ['wave', '어디까지 깼는지', null, '예: 7웨이브'], ['good', '재미있던 점', null], ['bad', '답답하거나 헷갈린 점', null], ['bug', '버그', null]];
  let N = Object.assign({}, read('play.note'));
  function drawPlay() {
    const ready = /^https:\/\//.test(PROTOTYPE_URL);
    $('mpplay').innerHTML = `<section class="mecard mpgo"><div><h3>프로토타입</h3>${ready ? '' : '<p>아직 준비 중이에요. 나오면 여기서 바로 열 수 있어요.</p>'}</div>${ready ? `<a class="msbtn" href="${esc(PROTOTYPE_URL)}" target="_blank" rel="noopener">플레이하기</a>` : '<span class="msbtn off">준비 중</span>'}</section>
     <section class="mecard"><div class="mech"><h3>플레이 의견</h3><button type="button" class="mplink" data-n="clear">지우기</button></div><div class="mpask">${ASK.map(([k, h, opt, ph]) => opt
       ? `<fieldset><legend>${h}</legend><div class="mpchips mktags">${opt.map(o => `<button type="button" data-n="set" data-k="${k}" data-v="${o}" aria-pressed="${N[k] === o}">${o}</button>`).join('')}</div></fieldset>`
       : `<label><span>${h}</span>${k === 'wave' ? `<input data-k="${k}" maxlength="40" placeholder="${ph}" value="${esc(N[k])}">` : `<textarea data-k="${k}" rows="2" maxlength="500">${esc(N[k])}</textarea>`}</label>`).join('')}</div>
      <button type="button" class="msbtn mpsend" data-n="copy">디스코드에 붙일 글로 복사</button></section>`;
  }
  $('mpplay')?.addEventListener('input', e => { const k = e.target.dataset.k; if (k) { N[k] = e.target.value; save('play.note', N); } });
  $('mpplay')?.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    if (b.dataset.n === 'set') { const { k, v } = b.dataset; N[k] = N[k] === v ? '' : v; save('play.note', N); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === N[k])); }
    else if (b.dataset.n === 'clear') { N = {}; save('play.note', N); drawPlay(); }
    else { const L = ASK.filter(a => String(N[a[0]] || '').trim()).map(a => `- ${a[1]}: ${String(N[a[0]]).trim()}`);
      if (!L.length) { b.textContent = '먼저 의견을 적어 주세요'; setTimeout(() => { b.textContent = '디스코드에 붙일 글로 복사'; }, 1600); return; }
      copy(b, `플레이 의견\n${L.join('\n')}`); }
  });

  if ($('mpplay')) drawPlay();
  let drawn = false; const open = () => { if (!drawn && $('mpbalance')) { drawn = true; drawBalance(); } };
  window.addEventListener('me:tab', e => { if (e.detail === 'balance') open(); });
  if ($('mpbalance') && !$('mpbalance').hidden) open();
  window.__balance = { simulate, clean, BASE };      // 확인용
})();
