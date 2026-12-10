/* CS 2505 Prep: views, router and interaction. */
(function (CS) {
  'use strict';
  const esc = CS.esc, md = CS.md, inl = CS.inline;
  const view = () => document.getElementById('view');
  const LEVEL = { 1: 'Learn', 2: 'Quiz', 3: 'Exam' };
  const TYPE_HINT = { mcq: 'Choose one', multi: 'Choose all that apply', text: 'Type your answer', num: 'Type a number', cmd: 'Type the command', gcc: 'Type the gcc command', fill: 'Fill in each blank', code: 'Write the code', explain: 'Explain in your own words' };
  let uid = 0;
  let RUN = null, LS = null, MP = null, PF = null, REVIEW = null, TICK = null;

  // ================================================================ small helpers
  const subjOf = (t) => CS.SUBJECTS.find((s) => s.topics.includes(t));
  const tTitle = (t) => (CS.TOPICS[t] ? CS.TOPICS[t].title : t);
  const bar = (v, label) => `<span class="bar" role="img" aria-label="${esc(label || CS.pct(v))}"><span style="transform:scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})"></span></span>`;
  const chip = (text, kind) => `<span class="chip${kind ? ' chip-' + kind : ''}">${esc(text)}</span>`;
  function toast(who, text, ms) {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="avatar avatar-${esc(String(who).toLowerCase())}" aria-hidden="true">${esc(String(who)[0])}</span><div><strong>${esc(who)}</strong><p>${inl(text)}</p></div><button class="icon-btn" data-act="toast-close" aria-label="Dismiss">×</button>`;
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => closeToast(el), ms || 6500);
  }
  function closeToast(el) { if (!el || !el.parentNode) return; el.classList.remove('in'); setTimeout(() => el.remove(), 220); }
  function daysToFinal() { const f = new Date(CS.FINAL.when), n = new Date(); return Math.round((new Date(f.getFullYear(), f.getMonth(), f.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); }
  const isBlank = (a) => a == null || a === '' || (Array.isArray(a) && !a.some((x) => x !== '' && x != null));

  // ================================================================ question card
  function qcard(q, o) {
    o = o || {};
    const id = 'q' + (++uid);
    const val = o.value;
    const dis = o.locked ? ' disabled' : '';
    let input = '';
    if (q.type === 'mcq' || q.type === 'multi') {
      const kind = q.type === 'mcq' ? 'radio' : 'checkbox';
      input = `<fieldset class="opts"><legend class="sr">${TYPE_HINT[q.type]}</legend>` + q.options.map((op, i) => {
        const on = q.type === 'mcq' ? val === i : Array.isArray(val) && val.includes(i);
        const body = (q.code || op.code) ? `<pre class="opt-code"><code>${CS.highlight(op.t, langOf(q))}</code></pre>` : `<span>${inl(op.t)}</span>`;
        return `<label class="opt"><input type="${kind}" name="${id}" value="${i}"${on ? ' checked' : ''}${dis}><span class="opt-mark" aria-hidden="true">${String.fromCharCode(65 + i)}</span>${body}</label>`;
      }).join('') + '</fieldset>';
    } else if (q.type === 'fill') {
      input = `<div class="blanks">` + q.blanks.map((b, i) => `<label class="blank"><span>${esc(b.label)}</span><input class="ans mono" data-b="${i}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc((val || [])[i] || '')}"${dis}></label>`).join('') + '</div>';
    } else if (q.type === 'code' || q.type === 'explain') {
      const start = val != null ? val : (q.type === 'code' ? q.starter || '' : '');
      input = `<label class="sr" for="${id}">${TYPE_HINT[q.type]}</label><textarea id="${id}" class="ans ${q.type === 'code' ? 'mono code-in' : ''}" rows="${q.type === 'code' ? 12 : 5}" spellcheck="${q.type === 'explain'}" autocapitalize="off"${dis}>${esc(start)}</textarea>`;
    } else {
      const ph = q.type === 'num' ? (q.base === 2 ? 'e.g. 1011 0110' : q.base === 16 ? 'e.g. 0x3F' : 'e.g. 42') : q.type === 'cmd' || q.type === 'gcc' ? 'type the command' : '';
      input = `<label class="sr" for="${id}">${TYPE_HINT[q.type]}</label><input id="${id}" class="ans mono" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" value="${esc(val || '')}"${dis}>`;
    }
    const meta = o.noMeta ? '' : `<div class="qmeta">${o.num != null ? `<span class="qnum">${esc(o.num)}</span>` : ''}${q.original ? chip('Exam set', 'orig') : ''}${chip(tTitle(q.topic).split(':')[0])}${chip(LEVEL[q.level] || 'Quiz', 'lvl' + q.level)}<span class="qhint">${TYPE_HINT[q.type] || ''}</span></div>`;
    return `<div class="qcard" data-qid="${esc(q.id)}">${meta}<div class="qtext prose">${md(q.q)}</div><div class="qinput">${input}</div>${q.type === 'code' ? '<p class="note">Graded by a pattern check, not by compiling. Compare with the model answer afterwards.</p>' : q.type === 'explain' ? '<p class="note">Graded by looking for the key ideas. Read the model answer afterwards.</p>' : ''}<div class="fb" aria-live="polite">${o.fb || ''}</div></div>`;
  }
  function langOf(q) { return /asm|^a/.test(q.topic) ? 'asm' : /^b/.test(q.topic) ? 'bash' : 'c'; }
  function readAns(card, q) {
    if (!card) return null;
    if (q.type === 'mcq') { const c = card.querySelector('input:checked'); return c ? +c.value : null; }
    if (q.type === 'multi') return [...card.querySelectorAll('input:checked')].map((x) => +x.value);
    if (q.type === 'fill') return [...card.querySelectorAll('input[data-b]')].map((x) => x.value);
    const el = card.querySelector('.ans');
    return el ? el.value : null;
  }
  function lockCard(card, q, res, ans) {
    card.querySelectorAll('input,textarea').forEach((x) => { x.disabled = true; });
    if (q.type === 'mcq' || q.type === 'multi') {
      card.querySelectorAll('.opt').forEach((lab, i) => {
        if (q.options[i].ok) lab.classList.add('is-right');
        else if (q.type === 'mcq' ? ans === i : (ans || []).includes(i)) lab.classList.add('is-wrong');
      });
    }
    card.classList.add(res.ok ? 'was-right' : 'was-wrong');
  }
  function feedback(q, res, ans, o) {
    o = o || {};
    const verdict = res.ok ? '<p class="verdict ok">Correct.</p>' : res.partial > 0 ? `<p class="verdict part">Partly right: ${Math.round(res.partial * 100)}%.</p>` : `<p class="verdict no">${res.empty ? 'No answer given.' : 'Not quite.'}</p>`;
    let html = verdict;
    const showRight = !res.ok && !['code', 'explain'].includes(q.type);
    if (showRight && !['mcq', 'multi'].includes(q.type)) html += `<p class="kv"><span>Your answer</span><code>${esc(CS.answerText(q, ans))}</code></p>`;
    if (showRight) html += `<p class="kv"><span>Correct answer</span>${['mcq', 'multi'].includes(q.type) && (q.code) ? `<pre><code>${esc(CS.correctText(q))}</code></pre>` : `<code>${esc(CS.correctText(q))}</code>`}</p>`;
    if (res.notes && res.notes.length) html += '<ul class="notes">' + res.notes.map((n) => `<li>${inl(n)}</li>`).join('') + '</ul>';
    if (res.hit && (res.hit.length || res.miss.length) && q.type !== 'fill') html += '<ul class="rubric">' + res.hit.map((h) => `<li class="hit">${inl(h)}</li>`).join('') + res.miss.map((h) => `<li class="miss">${inl(h)}</li>`).join('') + '</ul>';
    if (q.type === 'fill' && res.miss.length) html += `<p class="note">Check blank${res.miss.length > 1 ? 's' : ''}: ${res.miss.map(esc).join(', ')}.</p>`;
    const m = (res.mis || [])[0];
    if (m && CS.MIS[m]) {
      const n = (CS.S.mis[m] || {}).n || 1;
      html += `<div class="callout warn"><strong>Mistake pattern: ${esc(CS.MIS[m].t)}</strong><p>${inl(CS.MIS[m].fix)}</p>${n >= 2 ? `<p><strong>Another way to see it (${n} times now):</strong> ${inl(CS.MIS[m].alt)}</p>` : ''}</div>`;
    }
    if (q.explain) html += `<div class="explain prose"><h4>Why</h4>${md(q.explain)}</div>`;
    if (q.steps && q.steps.length) html += '<ol class="steps">' + q.steps.map((s) => `<li>${inl(s)}</li>`).join('') + '</ol>';
    if ((q.type === 'code' || q.type === 'explain') && q.model) html += `<div class="model"><h4>Model answer</h4><pre><code>${q.type === 'code' ? CS.highlight(q.model, 'c') : esc(q.model)}</code></pre></div>`;
    if (!o.noConcept) html += `<p class="concept-link">Concept: <a href="#/learn/${esc(q.topic)}?c=${esc(q.concept)}">${esc(CS.conceptTitle(q.concept))}</a> · ${esc(tTitle(q.topic))}</p>`;
    return html;
  }
  // Check a card in place. ctx goes to CS.record. Returns res.
  function checkCard(card, q, ctx, o) {
    const ans = readAns(card, q);
    const res = CS.check(q, ans);
    if (res.empty) { card.querySelector('.fb').innerHTML = '<p class="verdict no">Answer first, then check.</p>'; return null; }
    const rec = CS.record(q, ans, res, ctx);
    lockCard(card, q, res, ans);
    card.querySelector('.fb').innerHTML = feedback(q, res, ans, o);
    if (rec.repeatMis) { const t = CS.repeatTip(rec.repeatMis); if (t) toast(t.who, t.text); }
    return res;
  }

  // ================================================================ dashboard
  function readinessWord(v) { return v >= 0.85 ? 'Ready' : v >= 0.7 ? 'Nearly ready' : v >= 0.4 ? 'Getting there' : 'Not ready yet'; }
  function vDashboard() {
    const R = CS.readiness();
    const d = daysToFinal();
    const recs = CS.recommendations();
    const weak = CS.weakConcepts(6);
    const mis = CS.topMis(4);
    const mistakes = CS.mistakeList().filter((m) => m.status !== 'mastered').slice(0, 5);
    const attempts = CS.S.attempts.slice(-5).reverse();
    const subj = CS.SUBJECTS.map((s) => { const r = CS.readiness(s.id); return `<div class="subj-row"><span>${esc(s.title)}</span>${bar(r.value, s.title + ' readiness ' + CS.pct(r.value))}<b>${CS.pct(r.value)}</b></div>`; }).join('');
    const table = CS.SUBJECTS.map((s) => `<tbody><tr class="group"><th colspan="6" scope="colgroup">${esc(s.title)}</th></tr>` + s.topics.map((t) => {
      const lp = CS.lessonProgress(t), e = CS.topicEvidence(t), m = CS.mastery(t), st = CS.topicStatus(t);
      return `<tr><th scope="row"><a href="#/learn/${t}">${esc(tTitle(t))}</a></th><td>${lp.testedOut ? 'Tested out' : lp.done + ' / ' + lp.total}</td><td class="num">${e.r}</td><td class="num">${e.w}</td><td>${bar(m, 'Mastery ' + CS.pct(m))} <span class="num">${CS.pct(m)}</span></td><td>${chip(st.label, st.key)}</td></tr>`;
    }).join('') + '</tbody>').join('');
    return `
<section class="page dash">
  <header class="page-head">
    <p class="eyebrow">CS 2505 · Intro to Computer Organization</p>
    <h1>Final exam prep for C, Bash and x86-64 assembly</h1>
    <p class="lede">${d > 0 ? `The final is in <strong>${d} day${d === 1 ? '' : 's'}</strong>: ${esc(CS.FINAL.label)}.` : d === 0 ? 'The final is today: ' + esc(CS.FINAL.label) + '.' : 'The final date has passed.'} Everything here is built for CS 2505.</p>
  </header>
  <div class="dash-top">
    <div class="card ready">
      <h2>Exam readiness</h2>
      <p class="big num">${CS.pct(R.value)}</p>
      <p class="ready-word">${readinessWord(R.value)}</p>
      ${bar(R.value, 'Readiness ' + CS.pct(R.value))}
      <dl class="split">
        <div><dt>Topic mastery (75%)</dt><dd class="num">${CS.pct(R.topicPart)}</dd></div>
        <div><dt>Timed exams (25%)</dt><dd class="num">${R.exams ? CS.pct(R.examPart) : 'none yet'}</dd></div>
      </dl>
      <p class="note">Mastery comes from answers, weighted by difficulty. Finishing lessons alone keeps a topic at 40% or below; you need quiz and exam answers to go higher.</p>
      <div class="subjects">${subj}</div>
    </div>
    <div class="card next">
      <h2>Next steps</h2>
      <ol class="recs">${recs.map((r) => `<li><div><strong>${esc(r.title)}</strong><p>${esc(r.why)}</p></div><a class="btn btn-sm" href="${r.href}">${esc(r.cta)}</a></li>`).join('') || '<li><div><strong>Nothing urgent.</strong><p>Take a practice exam to keep your timing sharp.</p></div><a class="btn btn-sm" href="#/exams/practice">Practice exam</a></li>'}</ol>
    </div>
  </div>
  <div class="grid-2">
    <div class="card">
      <h2>Weak concepts</h2>
      ${weak.length ? '<ul class="list">' + weak.map((w) => `<li><a href="#/learn/${w.cid.split('.')[0]}?c=${w.cid}">${esc(CS.conceptTitle(w.cid))}</a><span class="muted num">${Math.round(w.acc * 100)}% of ${w.n}</span></li>`).join('') + '</ul>' : '<p class="muted">No weak concepts yet. They show up after two or more answers on a concept.</p>'}
      ${mis.length ? '<h3>Mistakes you repeat</h3><ul class="list">' + mis.map((m) => `<li><span>${esc(m.info.t)}</span><span class="muted num">${m.n}×</span></li>`).join('') + '</ul>' : ''}
    </div>
    <div class="card">
      <h2>Recently missed questions</h2>
      ${mistakes.length ? '<ul class="list">' + mistakes.map((m) => `<li><a href="#/exams/partner/${encodeURIComponent(m.qid)}">${esc(CS.conceptTitle(m.concept))}</a><span class="muted">${m.wrong}× wrong · ${CS.ago(m.last)}</span></li>`).join('') + '</ul><a class="btn btn-ghost btn-sm" href="#/exams/mistakes">Open mistake tracker</a>' : '<p class="muted">No mistakes recorded yet.</p>'}
      ${attempts.length ? '<h3>Recent attempts</h3><ul class="list">' + attempts.map((a) => `<li><span>${esc(a.title)}</span><span class="muted num">${CS.pct(a.score)} · ${CS.ago(a.ts)}</span></li>`).join('') + '</ul>' : ''}
    </div>
  </div>
  <div class="card">
    <h2>Progress by topic</h2>
    <div class="table-wrap"><table class="progress-table">
      <thead><tr><th scope="col">Topic</th><th scope="col">Concepts</th><th scope="col" class="num">Right</th><th scope="col" class="num">Wrong</th><th scope="col">Mastery</th><th scope="col">Status</th></tr></thead>
      ${table}
    </table></div>
  </div>
      <div class="card" id="data"><h2>Your progress data</h2><p>Progress is saved in this browser (localStorage) and survives reloads. Export it to move to another browser.</p><div class="row"><button class="btn" data-act="export">Export progress</button><label class="btn btn-ghost file-btn">Import progress<input type="file" accept="application/json,.json" data-act="import"></label><button class="btn btn-danger" data-act="reset">Reset all progress</button></div></div>
</section>`;
  }

  // ================================================================ learn
  function vLearn() {
    return `<section class="page"><header class="page-head"><p class="eyebrow">Section 1 · Learning</p><h1>Lessons from zero, one concept at a time</h1><p class="lede">Each topic is a short run of concepts. A concept opens after you pass the knowledge check of the one before it. Already know a topic? Test out with 5 questions.</p></header>` +
      CS.SUBJECTS.map((s) => `<h2 class="subj-title">${esc(s.title)}</h2><div class="topic-grid">` + s.topics.map((t) => {
        const T = CS.TOPICS[t], lp = CS.lessonProgress(t), st = CS.topicStatus(t), m = CS.mastery(t);
        return `<a class="topic-card" href="#/learn/${t}"><span class="topic-id mono">${t.toUpperCase()}</span><strong>${esc(T.title)}</strong><span class="topic-meta">${lp.testedOut ? 'Tested out' : lp.done + ' of ' + lp.total + ' concepts'} · mastery ${CS.pct(m)}</span>${bar(lp.frac, lp.done + ' of ' + lp.total + ' concepts done')}${chip(st.label, st.key)}</a>`;
      }).join('') + '</div>').join('') + '</section>';
  }
  function unlocked(t, idx) {
    if (idx === 0 || CS.S.testedOut[t]) return true;
    const prev = CS.TOPICS[t].concepts[idx - 1];
    return !!(CS.S.lessons[prev.id] || {}).done;
  }
  function vTopic(t, params) {
    const T = CS.TOPICS[t];
    if (!T) return notFound();
    const cs = T.concepts;
    let cid = params.get('c');
    if (!cid || !cs.some((c) => c.id === cid)) cid = (CS.nextConcept(t) || cs[0]).id;
    const idx = cs.findIndex((c) => c.id === cid);
    const c = cs[idx];
    if (!LS || LS.cid !== cid) LS = { t, cid, k: 0, wrong: 0, q: null, passed: false };
    const open = unlocked(t, idx);
    const done = !!(CS.S.lessons[cid] || {}).done;
    const subj = subjOf(t);
    const list = cs.map((x, i) => {
      const dn = !!(CS.S.lessons[x.id] || {}).done, un = unlocked(t, i);
      return `<li><a class="clink${x.id === cid ? ' is-cur' : ''}${un ? '' : ' is-locked'}" href="#/learn/${t}?c=${x.id}"${x.id === cid ? ' aria-current="page"' : ''}><span class="cstate ${dn ? 'done' : un ? 'open' : 'locked'}" aria-hidden="true">${dn ? '✓' : i + 1}</span><span>${esc(x.title)}${un ? '' : '<span class="sr"> (locked)</span>'}${dn ? '<span class="sr"> (done)</span>' : ''}</span></a></li>`;
    }).join('');
    let main;
    if (!open) {
      main = `<div class="card locked-card"><h2>${esc(c.title)}</h2><p>This concept opens after you pass the knowledge check for <strong>${esc(cs[idx - 1].title)}</strong>.</p><div class="row"><a class="btn" href="#/learn/${t}?c=${cs[idx - 1].id}">Go to ${esc(cs[idx - 1].title)}</a><button class="btn btn-ghost" data-act="testout" data-t="${t}">Test out of this topic</button></div></div>`;
    } else {
      const showAlt = c.alt && (LS.wrong >= 2 || ((CS.S.lessons[cid] || {}).w || 0) >= 2);
      main = `<article class="lesson prose"><p class="eyebrow">Concept ${idx + 1} of ${cs.length}</p><h2>${esc(c.title)}</h2>${md(c.body)}</article>
        ${showAlt ? `<div class="callout key alt-callout"><strong>Explained another way</strong>${md(c.alt)}</div>` : ''}
        <div class="card check" id="check">${checkBlock(t, c, done)}</div>`;
    }
    return `<section class="page lesson-page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#/learn">Learn</a> › <span>${esc(subj.title)}</span> › <span>${esc(T.title)}</span></nav>
  <header class="topic-head"><div><h1>${esc(T.title)}</h1></div><div class="row">${CS.S.testedOut[t] ? chip('Tested out', 'strong') : `<button class="btn btn-ghost btn-sm" data-act="testout" data-t="${t}">Test out (5 questions, pass 4)</button>`}<a class="btn btn-ghost btn-sm" href="#/quiz?topics=${t}">Quiz this topic</a></div></header>
  <div class="lesson-grid">
    <aside class="concepts"><h2 class="sr">Concepts</h2><ol>${list}</ol>
      ${T.pitfalls && T.pitfalls.length ? `<div class="pitfalls"><h3>Common mistakes</h3><ul>${T.pitfalls.map((p) => `<li>${inl(p)}</li>`).join('')}</ul></div>` : ''}
    </aside>
    <div class="lesson-main">${main}</div>
    <aside class="mates" id="mates">${matesPanel(t)}</aside>
  </div>
</section>`;
  }
  function checkBlock(t, c, done) {
    const checks = c.checks || [];
    if (!checks.length) return `<p>No knowledge check for this concept.</p>${nextBtn(t, c)}`;
    if (LS.passed || (done && LS.k === 0 && !LS.q && !LS.retry)) {
      return `<h3>Knowledge check passed</h3><p class="muted">You answered every check for this concept correctly.</p><div class="row">${nextBtn(t, c)}<button class="btn btn-ghost" data-act="check-again">Practise these again</button></div>`;
    }
    if (!LS.q) LS.q = CS.instantiate(checks[LS.k]);
    const q = LS.q;
    return `<h3>Knowledge check ${LS.k + 1} of ${checks.length}</h3><p class="muted">Answer correctly to move on. Wrong answers give you a fresh version to try.</p>${qcard(q, { noMeta: true })}<div class="row"><button class="btn" data-act="lesson-check">Check answer</button></div>`;
  }
  function nextBtn(t, c) {
    const cs = CS.TOPICS[t].concepts; const i = cs.indexOf(c);
    if (i < cs.length - 1) return `<a class="btn" href="#/learn/${t}?c=${cs[i + 1].id}">Next concept: ${esc(cs[i + 1].title)}</a>`;
    const order = CS.TOPIC_ORDER; const nt = order[order.indexOf(t) + 1];
    return nt ? `<a class="btn" href="#/learn/${nt}">Next topic: ${esc(tTitle(nt))}</a>` : `<a class="btn" href="#/pre">You finished the lessons. Take a pre-exam</a>`;
  }
  function lessonCheck() {
    const card = document.querySelector('#check .qcard'); if (!card || !LS || !LS.q) return;
    const q = LS.q;
    const res = checkCard(card, q, { mode: 'learn', level: 1, scope: 'learn:' + LS.t });
    if (!res) return;
    CS.lessonCheck(LS.cid, res.ok);
    const box = document.getElementById('check');
    const row = box.querySelector('.row');
    const c = CS.TOPICS[LS.t].concepts.find((x) => x.id === LS.cid);
    if (res.ok) {
      if (LS.k + 1 >= c.checks.length) {
        CS.lessonDone(LS.cid, true); LS.passed = true;
        row.innerHTML = `<p class="verdict ok">Concept complete.</p>${nextBtn(LS.t, c)}`;
        refreshSide();
      } else row.innerHTML = '<button class="btn" data-act="lesson-next">Next check</button>';
    } else {
      LS.wrong++;
      row.innerHTML = `<button class="btn" data-act="lesson-retry">Try a new version</button>${LS.wrong >= 2 && c.alt ? '<span class="muted">Another explanation is now shown above this check.</span>' : ''}`;
      if (LS.wrong >= 2 && c.alt && !document.querySelector('.alt-callout')) box.insertAdjacentHTML('beforebegin', `<div class="callout key alt-callout"><strong>Explained another way</strong>${md(c.alt)}</div>`);
    }
  }
  function refreshSide() {
    const t = LS.t, cs = CS.TOPICS[t].concepts;
    document.querySelectorAll('.concepts .clink').forEach((a, i) => {
      const dn = !!(CS.S.lessons[cs[i].id] || {}).done, un = unlocked(t, i);
      a.classList.toggle('is-locked', !un);
      const s = a.querySelector('.cstate'); s.className = 'cstate ' + (dn ? 'done' : un ? 'open' : 'locked'); s.textContent = dn ? '✓' : i + 1;
    });
  }

  // ---------------------------------------------------------------- classmates panel
  function matesPanel(t) {
    if (!MP || MP.t !== t) MP = { t, mate: (MP && MP.mate) || 'bea', q: null };
    const m = CS.mate(MP.mate);
    const tabs = CS.MATES.map((x) => `<button class="mate-tab${x.id === MP.mate ? ' is-on' : ''}" data-act="mate" data-m="${x.id}" aria-pressed="${x.id === MP.mate}"><span class="avatar avatar-${x.id}" aria-hidden="true">${x.name[0]}</span><span><strong>${x.name}</strong><small>${esc(x.role)}</small></span></button>`).join('');
    let body = `<p class="mate-blurb">${esc(m.blurb)}</p><p class="mate-level">${esc(CS.mateLevel(m.id))}</p>`;
    if (!MP.q) body += `<button class="btn btn-block" data-act="mate-ask">Ask ${m.name} for a question</button>`;
    else {
      body += `<div class="bubble"><span class="avatar avatar-${m.id}" aria-hidden="true">${m.name[0]}</span><p>${inl(MP.intro)}</p></div>`;
      if (MP.plan && !MP.plan.chosen) {
        body += `<div class="qtext prose small">${md(MP.q.q)}</div><fieldset class="opts plan"><legend>Which method fits?</legend>` + MP.plan.choices.map((c, i) => `<label class="opt"><input type="radio" name="plan" value="${i}"><span class="opt-mark" aria-hidden="true">${i + 1}</span><span>${inl(c.text)}</span></label>`).join('') + `</fieldset><button class="btn btn-block" data-act="mate-plan">Lock in my plan</button>`;
      } else {
        if (MP.plan) body += `<div class="callout ${MP.plan.ok ? 'tip' : 'warn'}"><p>${MP.plan.ok ? 'Good plan. Now carry it out.' : 'A better method for this one: ' + inl(CS.STRATEGIES[MP.q.strategy] || '')}</p></div>`;
        body += qcard(MP.q, { noMeta: true }) + (MP.done ? `<div class="bubble reply"><span class="avatar avatar-${m.id}" aria-hidden="true">${m.name[0]}</span><p>${inl(MP.reply)}</p></div><button class="btn btn-block" data-act="mate-ask">Another one</button>` : `<button class="btn btn-block" data-act="mate-check">Check answer</button>`);
      }
    }
    return `<h2 class="mates-title">Study classmates</h2><div class="mate-tabs">${tabs}</div><div class="mate-body">${body}</div>`;
  }
  function mateAsk() {
    const r = CS.mateAsk(MP.mate, MP.t);
    MP.q = r.q; MP.intro = r.intro; MP.done = false; MP.reply = '';
    MP.plan = r.plan && r.q ? { choices: CS.strategyChoices(r.q), chosen: false } : null;
    if (!r.q) MP.intro = 'I could not find a question for this topic.';
    redrawMates();
  }
  function redrawMates() { const el = document.getElementById('mates'); if (el) el.innerHTML = matesPanel(MP.t); }

  // ================================================================ runner (quiz, pre-exam, exam, original)
  function startRun(cfg) {
    stopTick();
    RUN = Object.assign({ answers: new Array(cfg.items.length).fill(null), results: [], i: 0, start: Date.now(), done: false }, cfg);
    if (location.hash === '#/run') render(); else location.hash = '#/run';
  }
  function stopTick() { if (TICK) { clearInterval(TICK); TICK = null; } }
  function leftSecs() { return RUN.minutes ? Math.max(0, RUN.minutes * 60 - (Date.now() - RUN.start) / 1000) : null; }
  function vRun() {
    if (!RUN) return `<section class="page"><p>No quiz or exam is running.</p><a class="btn" href="#/quiz">Build a quiz</a></section>`;
    if (RUN.done) return vResults();
    const q = RUN.items[RUN.i], n = RUN.items.length;
    const res = RUN.results[RUN.i];
    const nav = RUN.items.map((x, i) => { const r = RUN.results[i]; const cls = i === RUN.i ? 'is-cur' : r ? (r.ok ? 'is-right' : 'is-wrong') : !isBlank(RUN.answers[i]) ? 'is-ans' : ''; return `<button class="qdot ${cls}" data-act="goto" data-i="${i}" aria-label="Question ${i + 1}${cls === 'is-ans' ? ', answered' : ''}"${i === RUN.i ? ' aria-current="step"' : ''}>${i + 1}</button>`; }).join('');
    const left = leftSecs();
    const card = qcard(q, { num: (RUN.nums ? RUN.nums[RUN.i] : RUN.i + 1), value: RUN.answers[RUN.i], locked: !!res, fb: res ? feedback(q, res, RUN.answers[RUN.i]) : '' });
    return `<section class="page run">
  <header class="run-bar"><div><p class="eyebrow">${esc(RUN.label || '')}</p><h1>${esc(RUN.title)}</h1></div>
    <div class="run-stats">${left != null ? `<span class="timer${left < 300 ? ' low' : ''}" id="timer" aria-label="Time left">${CS.fmtTime(left)}</span>` : ''}<span class="muted">Question ${RUN.i + 1} of ${n}</span><button class="btn btn-sm" data-act="finish">${RUN.instant ? 'Finish' : 'Submit'}</button></div></header>
  <div class="run-grid"><nav class="qnav" aria-label="Questions">${nav}</nav>
    <div class="run-main" id="run-card">${card}
      <div class="row run-actions"><button class="btn btn-ghost" data-act="prev"${RUN.i === 0 ? ' disabled' : ''}>Previous</button>${RUN.instant && !res ? '<button class="btn" data-act="run-check">Check answer</button>' : ''}${RUN.i < n - 1 ? `<button class="btn${RUN.instant && !res ? ' btn-ghost' : ''}" data-act="next">Next</button>` : `<button class="btn" data-act="finish">${RUN.instant ? 'See results' : 'Submit'}</button>`}</div>
    </div></div>
</section>`;
  }
  function saveCur() {
    if (!RUN || RUN.done) return;
    const card = document.querySelector('#run-card .qcard');
    if (card && !RUN.results[RUN.i]) RUN.answers[RUN.i] = readAns(card, RUN.items[RUN.i]);
  }
  function runCheck() {
    saveCur();
    const q = RUN.items[RUN.i], ans = RUN.answers[RUN.i];
    const res = CS.check(q, ans);
    if (res.empty) { const fb = document.querySelector('#run-card .fb'); fb.innerHTML = '<p class="verdict no">Answer first, then check.</p>'; return; }
    RUN.results[RUN.i] = res;
    const rec = CS.record(q, ans, res, { mode: RUN.kind, scope: RUN.scope, level: RUN.level || q.level });
    render();
    if (rec.repeatMis) { const t = CS.repeatTip(rec.repeatMis); if (t) toast(t.who, t.text); }
  }
  function finishRun(auto) {
    saveCur();
    if (!auto && !RUN.instant) {
      const blank = RUN.answers.filter(isBlank).length;
      if (blank && !confirm(blank + ' question' + (blank > 1 ? 's are' : ' is') + ' unanswered. Submit anyway?')) return;
    }
    stopTick();
    const byTopic = {};
    let score = 0;
    RUN.items.forEach((q, i) => {
      let res = RUN.results[i];
      if (!res) {
        res = CS.check(q, RUN.answers[i]);
        RUN.results[i] = res;
        if (!res.empty || !RUN.instant) CS.record(q, RUN.answers[i], res, { mode: RUN.kind, scope: RUN.scope, level: RUN.level || q.level });
      }
      score += res.partial || 0;
      const b = byTopic[q.topic] = byTopic[q.topic] || { r: 0, n: 0 };
      b.n++; if (res.ok) b.r++;
    });
    const secs = Math.round((Date.now() - RUN.start) / 1000);
    RUN.score = score / RUN.items.length; RUN.secs = secs; RUN.done = true; RUN.byTopic = byTopic;
    CS.addAttempt({ kind: RUN.kind, id: RUN.bp || RUN.scope, title: RUN.title, ts: Date.now(), secs, limit: RUN.minutes ? RUN.minutes * 60 : null, timed: !!RUN.minutes, score: RUN.score, n: RUN.items.length, byTopic, items: RUN.items.map((q, i) => ({ id: q.id, ok: RUN.results[i].ok, partial: RUN.results[i].partial })) });
    if (RUN.kind === 'testout') {
      const right = RUN.results.filter((r) => r.ok).length;
      RUN.passed = right >= 4;
      if (RUN.passed) { CS.S.testedOut[RUN.topic] = Date.now(); CS.TOPICS[RUN.topic].concepts.forEach((c) => CS.lessonDone(c.id, true)); }
      CS.saveNow();
    }
    render();
    window.scrollTo(0, 0);
  }
  function vResults() {
    const n = RUN.items.length, right = RUN.results.filter((r) => r.ok).length;
    const wrong = RUN.items.map((q, i) => ({ q, i, r: RUN.results[i] })).filter((x) => !x.r.ok);
    const weakC = {};
    wrong.forEach((x) => { weakC[x.q.concept] = (weakC[x.q.concept] || 0) + 1; });
    const misC = {};
    wrong.forEach((x) => (x.r.mis || []).forEach((m) => { misC[m] = (misC[m] || 0) + 1; }));
    const topics = Object.keys(RUN.byTopic).sort((a, b) => RUN.byTopic[a].r / RUN.byTopic[a].n - RUN.byTopic[b].r / RUN.byTopic[b].n);
    const weakTopics = topics.filter((t) => RUN.byTopic[t].r / RUN.byTopic[t].n < 0.7);
    const recs = weakTopics.slice(0, 3).map((t) => `<li><strong>${esc(tTitle(t))}</strong>: ${RUN.byTopic[t].r} of ${RUN.byTopic[t].n} right. <a href="#/learn/${t}">Re-read the lesson</a> or <a href="#/quiz?topics=${t}">quiz this topic</a>.</li>`);
    if (wrong.length) recs.push(`<li>Work through the ${wrong.length} missed question${wrong.length > 1 ? 's' : ''} with the study partner in <a href="#/exams/review">review mode</a>.</li>`);
    if (!recs.length) recs.push('<li>Strong result. Try a harder set: a <a href="#/pre">pre-exam</a> or a <a href="#/exams/practice">full practice exam</a>.</li>');
    const testout = RUN.kind === 'testout' ? `<div class="callout ${RUN.passed ? 'tip' : 'warn'}"><p>${RUN.passed ? 'You tested out. Every concept in ' + esc(tTitle(RUN.topic)) + ' is now open and marked done.' : 'You needed 4 of 5. The lessons are still open to you, one concept at a time.'}</p><a class="btn btn-sm" href="#/learn/${RUN.topic}">Back to the topic</a></div>` : '';
    return `<section class="page results">
  <header class="page-head"><p class="eyebrow">${esc(RUN.label || 'Results')}</p><h1>${esc(RUN.title)}: results</h1></header>
  ${testout}
  <div class="tiles">
    <div class="tile"><span>Score</span><b class="num">${CS.pct(RUN.score)}</b></div>
    <div class="tile"><span>Fully right</span><b class="num">${right} / ${n}</b></div>
    <div class="tile"><span>Time</span><b class="num">${CS.fmtTime(RUN.secs)}${RUN.minutes ? ' <small>of ' + RUN.minutes + ':00</small>' : ''}</b></div>
  </div>
  <div class="row">${RUN.rebuild ? '<button class="btn" data-act="rebuild">Rebuild with new questions</button>' : ''}${RUN.retake ? '<button class="btn" data-act="retake">Take it again</button>' : ''}${wrong.length ? '<a class="btn btn-ghost" href="#/exams/review">Review my mistakes</a>' : ''}<a class="btn btn-ghost" href="#/">Dashboard</a></div>
  <div class="grid-2">
    <div class="card"><h2>By topic</h2><ul class="list">${topics.map((t) => { const b = RUN.byTopic[t]; return `<li><span>${esc(tTitle(t))}</span><span class="row-end">${bar(b.r / b.n, b.r + ' of ' + b.n)}<span class="num">${b.r}/${b.n}</span></span></li>`; }).join('')}</ul></div>
    <div class="card"><h2>Weak concepts in this attempt</h2>${Object.keys(weakC).length ? '<ul class="list">' + Object.keys(weakC).map((c) => `<li><a href="#/learn/${c.split('.')[0]}?c=${c}">${esc(CS.conceptTitle(c))}</a><span class="muted num">${weakC[c]} missed</span></li>`).join('') + '</ul>' : '<p class="muted">None.</p>'}
      ${Object.keys(misC).length ? '<h3>Mistake patterns</h3><ul class="list">' + Object.keys(misC).filter((m) => CS.MIS[m]).map((m) => `<li><span>${esc(CS.MIS[m].t)}</span><span class="muted num">${misC[m]}×</span></li>`).join('') + '</ul>' : ''}
    </div>
  </div>
  <div class="card"><h2>What to do next</h2><ul class="recs-plain">${recs.join('')}</ul></div>
  <h2>Every question</h2>
  <div class="review-list">${RUN.items.map((q, i) => `<details class="rq ${RUN.results[i].ok ? 'ok' : 'no'}"${RUN.results[i].ok ? '' : ' open'}><summary><span class="qnum">${esc(RUN.nums ? RUN.nums[i] : i + 1)}</span><span class="rq-state">${RUN.results[i].ok ? 'Right' : RUN.results[i].partial > 0 ? 'Partly right' : 'Wrong'}</span><span class="rq-concept">${esc(CS.conceptTitle(q.concept))}</span></summary>${qcard(q, { value: RUN.answers[i], locked: true, noMeta: true, fb: feedback(q, RUN.results[i], RUN.answers[i]) })}</details>`).join('')}</div>
</section>`;
  }
  function markRunCards() {
    if (!RUN) return;
    document.querySelectorAll('.qcard').forEach((card) => {
      const i = RUN.items.findIndex((q) => q.id === card.dataset.qid);
      if (i >= 0 && RUN.results[i]) lockCard(card, RUN.items[i], RUN.results[i], RUN.answers[i]);
    });
  }

  // ================================================================ quizzes
  function vQuiz(params) {
    const pre = (params.get('topics') || '').split(',').filter((t) => CS.TOPICS[t]);
    const subjects = CS.SUBJECTS.map((s) => `<fieldset class="topic-pick"><legend><label><input type="checkbox" data-subj="${s.id}"${s.topics.every((t) => pre.includes(t)) && pre.length ? ' checked' : ''}> ${esc(s.title)}</label></legend>` + s.topics.map((t) => `<label class="tp"><input type="checkbox" name="topic" value="${t}"${pre.includes(t) ? ' checked' : ''}><span>${esc(tTitle(t))}</span></label>`).join('') + '</fieldset>').join('');
    const cw = CS.CLASSWORK.map((c) => `<li><div><strong>${esc(c.title)}</strong><p>${esc(c.about)}</p><p class="muted small">${c.topics.map(tTitle).map(esc).join(' · ')}</p></div><button class="btn btn-sm" data-act="cw-quiz" data-topics="${c.topics.join(',')}" data-title="${esc(c.title)}">Quiz</button></li>`).join('');
    return `<section class="page">
  <header class="page-head"><p class="eyebrow">Section 2 · Quizzes</p><h1>Quizzes by subject and topic</h1><p class="lede">Questions on every topic. Every quiz is new: Rebuild draws fresh questions and skips the ones you saw recently.</p></header>
  <form class="card quiz-form" data-form="quiz">
    <h2>Build a quiz</h2>
    <div class="topic-picks">${subjects}</div>
    <div class="form-row">
      <label>Questions <select name="n"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></label>
      <label>Difficulty <select name="lvl"><option value="1,2" selected>Mixed (learn + quiz)</option><option value="1">Warm-up</option><option value="2">Quiz level</option><option value="2,3">Hard (quiz + exam)</option></select></label>
      <label>Timer <select name="timer"><option value="0" selected>Off</option><option value="1">1 minute a question</option><option value="2">2 minutes a question</option></select></label>
      <label class="check-label"><input type="checkbox" name="instant" checked> Show the answer after each question</label>
    </div>
    <p class="form-err" role="alert"></p>
    <button class="btn" type="submit">Start quiz</button>
  </form>
  <div class="card"><h2>Quizzes by topic set</h2><p class="muted">Each quiz covers the topics of one set.</p><ul class="cw-list">${cw}</ul></div>
</section>`;
  }
  function quizFromForm(form) {
    const topics = [...form.querySelectorAll('input[name=topic]:checked')].map((x) => x.value);
    if (!topics.length) { form.querySelector('.form-err').textContent = 'Pick at least one topic.'; return; }
    const n = +form.n.value, levels = form.lvl.value.split(',').map(Number), per = +form.timer.value;
    const title = topics.length === 1 ? 'Quiz: ' + tTitle(topics[0]) : 'Quiz: ' + topics.length + ' topics';
    launchQuiz({ topics, n, levels, minutes: per ? per * n : 0, instant: form.instant.checked, title });
  }
  function launchQuiz(o) {
    const scope = 'quiz:' + o.topics.slice().sort().join(',');
    const items = CS.buildSet({ topics: o.topics, n: o.n, levels: o.levels, scope });
    if (!items.length) { toast('Bea', 'No questions match that choice. Try a wider difficulty.'); return; }
    startRun({ kind: 'quiz', label: 'Quiz', title: o.title, items, minutes: o.minutes || null, instant: o.instant, scope, rebuild: o });
  }

  // ================================================================ pre-exams
  function bestOf(id) { const a = CS.S.attempts.filter((x) => x.id === id); return a.length ? { best: Math.max(...a.map((x) => x.score)), last: a[a.length - 1], n: a.length } : null; }
  function bpCard(bp) {
    const h = bestOf(bp.id);
    return `<div class="card bp"><h2>${esc(bp.title)}</h2><p>${esc(bp.model)}</p><dl class="split"><div><dt>Time</dt><dd>${bp.minutes} min</dd></div><div><dt>Questions</dt><dd>${bp.mc} + ${bp.sa} written</dd></div><div><dt>Best</dt><dd class="num">${h ? CS.pct(h.best) : '—'}</dd></div></dl><p class="muted small">Topics: ${bp.topics.length > 12 ? 'all of Bash, C and assembly' : bp.topics.map(tTitle).map((x) => x.split(':')[0]).map(esc).join(' · ')}</p><button class="btn" data-act="bp" data-id="${bp.id}">Start ${bp.minutes}-minute exam</button></div>`;
  }
  function vPre() {
    const B = CS.BLUEPRINTS;
    return `<section class="page"><header class="page-head"><p class="eyebrow">Section 3 · Pre-exams</p><h1>Pre-exams one level harder than the real thing</h1><p class="lede">Three timed sets, with more exam-level and multi-step questions. The timer is real: answers are graded when you submit or when time runs out.</p></header><div class="grid-3">${['pre-t1', 'pre-t2', 'pre-final'].map((k) => bpCard(B[k])).join('')}</div>${historyTable('pre')}</section>`;
  }
  function historyTable(kind) {
    const a = CS.S.attempts.filter((x) => (kind === 'exam' ? x.kind === 'exam' || x.kind === 'original' : x.kind === kind)).slice(-10).reverse();
    if (!a.length) return '';
    return `<div class="card"><h2>Your attempts</h2><div class="table-wrap"><table><thead><tr><th scope="col">Exam</th><th scope="col" class="num">Score</th><th scope="col">Time</th><th scope="col">When</th><th scope="col">Weakest topic</th></tr></thead><tbody>${a.map((x) => { const w = Object.keys(x.byTopic || {}).sort((p, q) => x.byTopic[p].r / x.byTopic[p].n - x.byTopic[q].r / x.byTopic[q].n)[0]; return `<tr><td>${esc(x.title)}</td><td class="num">${CS.pct(x.score)}</td><td class="num">${CS.fmtTime(x.secs)}</td><td>${CS.ago(x.ts)}</td><td>${w ? esc(tTitle(w)) : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  function launchBp(id) {
    const bp = CS.BLUEPRINTS[id];
    const ex = CS.buildExam(bp);
    startRun({ kind: bp.kind, bp: bp.id, label: bp.kind === 'pre' ? 'Pre-exam' : 'Practice exam', title: bp.title, items: ex.items, minutes: bp.minutes, instant: false, scope: bp.id, rebuild: { bp: id } });
  }

  // ================================================================ exams hub
  function examTabs(cur) {
    const tabs = [['', 'A · Exam sets'], ['practice', 'B · Practice exams'], ['mistakes', 'C · Mistake tracker'], ['review', 'D · Review with a partner']];
    return `<nav class="tabs" aria-label="Exam sections">${tabs.map(([k, l]) => `<a href="#/exams${k ? '/' + k : ''}"${k === cur ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
  }
  function examHead(cur, h1, lede) { return `<header class="page-head"><p class="eyebrow">Section 4 · Exams</p><h1>${h1}</h1><p class="lede">${lede}</p></header>${examTabs(cur)}`; }
  function vExamSets() {
    const cards = CS.ORIGINALS.map((e) => { const n = e.sections.reduce((s, x) => s + x.items.length, 0); const h = bestOf('orig:' + e.id); return `<div class="card orig-card"><p class="badge-orig">Exam set</p><h2>${esc(e.title)}</h2><dl class="split"><div><dt>Questions</dt><dd>${n}</dd></div><div><dt>Time</dt><dd>${e.minutes} min</dd></div><div><dt>Best timed</dt><dd class="num">${h ? CS.pct(h.best) : '—'}</dd></div></dl><div class="row"><a class="btn" href="#/exams/o/${e.id}">Open and practise</a><button class="btn btn-ghost" data-act="orig-timed" data-id="${e.id}">Take it timed</button></div></div>`; }).join('');
    return `<section class="page">${examHead('', 'Exam sets, practice exams and your mistakes', 'Part A holds full exam sets. Every answer is a worked answer with its reasoning.')}<div class="grid-2">${cards}</div></section>`;
  }
  function vExamSet(id) {
    const e = CS.ORIGINALS.find((x) => x.id === id);
    if (!e) return notFound();
    const secs = e.sections.map((s) => `<h2 class="orig-sec">${esc(s.title)}</h2>${s.note ? `<p>${esc(s.note)}</p>` : ''}` + s.items.map((q) => `<div class="orig-item">${qcard(q, { num: q.num, noMeta: true })}<div class="row"><button class="btn btn-sm" data-act="orig-check" data-qid="${esc(q.id)}">Check answer</button><button class="btn btn-ghost btn-sm" data-act="orig-reveal" data-qid="${esc(q.id)}">Show worked answer</button>${q.note ? `<span class="muted small">${esc(q.note)}</span>` : ''}</div></div>`).join('')).join('');
    return `<section class="page orig">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#/exams">Exams</a> › <span>${esc(e.title)}</span></nav>
  <div class="orig-banner"><p class="badge-orig">Exam set</p><p>Wording, option order and code are kept as printed. <strong>Answers are worked answers prepared for this site.</strong></p></div>
  <div class="paper">
    <header class="paper-head"><p class="mono">CS 2505</p><h1>${esc(e.title)}</h1><p><strong>Directions:</strong> ${esc(e.directions)}</p><p>${esc(e.rules)}</p></header>
    ${secs}
  </div>
  <div class="row"><button class="btn" data-act="orig-timed" data-id="${e.id}">Take the whole exam timed (${e.minutes} min)</button><a class="btn btn-ghost" href="#/exams">All exams</a></div>
</section>`;
  }
  function vPractice() {
    const B = CS.BLUEPRINTS;
    return `<section class="page">${examHead('practice', 'Unlimited practice exams', 'Each start builds a new exam from the question bank and the generators, avoiding what you saw in your last attempts. Scores feed the readiness number on the dashboard.')}<div class="grid-3">${['exam-final', 'exam-half', 'exam-asm'].map((k) => bpCard(B[k])).join('')}</div>${historyTable('exam')}</section>`;
  }
  function vMistakes(params) {
    const filter = params.get('f') || 'active';
    const subj = params.get('s') || '';
    let list = CS.mistakeList();
    if (filter === 'active') list = list.filter((m) => m.status !== 'mastered');
    else if (filter !== 'all') list = list.filter((m) => m.status === filter);
    if (subj) list = list.filter((m) => (subjOf(m.topic) || {}).id === subj);
    const counts = { all: CS.mistakeList().length };
    ['open', 'improving', 'mastered'].forEach((k) => { counts[k] = CS.mistakeList().filter((m) => m.status === k).length; });
    counts.active = counts.open + counts.improving;
    const fl = [['active', 'Still to fix'], ['open', 'Open'], ['improving', 'Improving'], ['mastered', 'Mastered'], ['all', 'All']].map(([k, l]) => `<a class="pill${k === filter ? ' is-on' : ''}" href="#/exams/mistakes?f=${k}${subj ? '&s=' + subj : ''}">${l} <span class="num">${counts[k]}</span></a>`).join('');
    const sl = [['', 'All subjects']].concat(CS.SUBJECTS.map((s) => [s.id, s.short])).map(([k, l]) => `<a class="pill${k === subj ? ' is-on' : ''}" href="#/exams/mistakes?f=${filter}${k ? '&s=' + k : ''}">${esc(l)}</a>`).join('');
    const rows = list.map((m) => {
      const q = CS.getQ(m.qid);
      const snippet = q ? String(q.q).replace(/~~~[\s\S]*?~~~/g, ' [code] ').replace(/[«»*]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) : '(question no longer available)';
      return `<details class="mk mk-${m.status}"><summary><span class="mk-q">${esc(snippet)}</span><span class="mk-meta">${chip(m.status === 'open' ? 'Open' : m.status === 'improving' ? 'Improving' : 'Mastered', m.status)} <span class="num">${m.wrong}× wrong</span><span class="streak" aria-label="${m.streak} of 3 right in a row">${[0, 1, 2].map((i) => `<i class="${i < m.streak ? 'on' : ''}"></i>`).join('')}</span></span></summary>
        <div class="mk-body"><dl class="mk-grid"><div><dt>Topic / concept</dt><dd>${esc(tTitle(m.topic))} · ${esc(CS.conceptTitle(m.concept))}</dd></div><div><dt>Your last wrong answer</dt><dd><code>${esc(m.given)}</code></dd></div><div><dt>Correct answer</dt><dd><code>${esc(m.correct)}</code></dd></div><div><dt>Times wrong</dt><dd class="num">${m.wrong}</dd></div><div><dt>Attempts to correct</dt><dd class="num">${m.attempts - 1 < 0 ? 0 : m.attempts - 1}</dd></div><div><dt>Right since first miss</dt><dd class="num">${m.rightAfter}</dd></div><div><dt>Improvement</dt><dd>${m.status === 'mastered' ? 'Three right in a row: mastered (kept for your record)' : m.streak + ' of 3 right in a row needed'}</dd></div><div><dt>Source</dt><dd>${esc(m.src === 'original' ? 'Exam set question' : m.src === 'generated' ? 'Generated question' : 'Question bank')} · first missed ${CS.ago(m.first)}</dd></div></dl>
        ${q ? `<div class="prose small">${md(q.q)}</div>${q.explain ? `<div class="explain prose"><h4>Explanation</h4>${md(q.explain)}</div>` : ''}` : ''}
        ${(m.mis || []).filter((x) => CS.MIS[x]).map((x) => `<p class="callout warn small"><strong>${esc(CS.MIS[x].t)}:</strong> ${inl(CS.MIS[x].fix)}</p>`).join('')}
        <div class="row"><a class="btn btn-sm" href="#/exams/partner/${encodeURIComponent(m.qid)}">Study it with a partner</a></div></div></details>`;
    }).join('');
    return `<section class="page">${examHead('mistakes', 'Mistake tracker', 'Every question you miss lands here and stays. One right answer is not enough: a mistake moves to improving after a right answer and to mastered after three right in a row. It is never deleted.')}
      <div class="filters"><div class="pills" aria-label="Status filter">${fl}</div><div class="pills" aria-label="Subject filter">${sl}</div></div>
      ${rows || '<div class="card"><p class="muted">Nothing here. Mistakes from lessons, quizzes, pre-exams, exams and classmates appear automatically.</p></div>'}
    </section>`;
  }
  function vReview() {
    const q = CS.reviewQueue();
    const rep = q.filter((m) => m.wrong >= 2).length;
    return `<section class="page">${examHead('review', 'Review mode with a study partner', 'The partner re-shows a missed question, asks how you would approach it, checks your plan, gives hints, asks a similar question, lets you retry, then walks through the solution. Repeated mistakes come first.')}
      <div class="card"><h2>${q.length} mistake${q.length === 1 ? '' : 's'} to review</h2><p class="muted">${rep} repeated (missed twice or more) are at the front of the queue.</p>${q.length ? `<ol class="queue">${q.slice(0, 8).map((m) => `<li><span>${esc(CS.conceptTitle(m.concept))}</span><span class="muted num">${m.wrong}× wrong</span></li>`).join('')}</ol><button class="btn" data-act="review-start">Start review</button>` : '<a class="btn" href="#/quiz">Take a quiz first</a>'}</div>
    </section>`;
  }

  // ---------------------------------------------------------------- study partner flow
  const STEPS = ['Question', 'Your approach', 'Feedback', 'Hints', 'Similar question', 'Retry', 'Solution'];
  function similarTo(q) {
    if (q.gen) return CS.GEN.make(q.gen, CS.newSeed());
    const r = CS.rng(CS.newSeed());
    const bank = CS.BANK.filter((x) => x.concept === q.concept && x.id !== q.id && !CS.SA_TYPES.includes(x.type));
    const gens = CS.GEN.list.filter((g) => g.concept === q.concept);
    if (gens.length && (!bank.length || r.chance(0.6))) return CS.GEN.make(r.pick(gens).id, CS.newSeed());
    if (bank.length) return r.pick(bank);
    const sameTopic = CS.GEN.list.filter((g) => g.topic === q.topic);
    if (sameTopic.length) return CS.GEN.make(r.pick(sameTopic).id, CS.newSeed());
    const bt = CS.BANK.filter((x) => x.topic === q.topic && x.id !== q.id);
    return bt.length ? r.pick(bt) : null;
  }
  function hintsFor(q) {
    if (q.hints && q.hints.length) return q.hints;
    const h = [];
    if (q.strategy && CS.STRATEGIES[q.strategy]) h.push(CS.STRATEGIES[q.strategy]);
    if (q.steps && q.steps.length) h.push('Start like this: ' + q.steps[0]);
    const pf = CS.TOPICS[q.topic].pitfalls || [];
    if (pf.length) h.push('Watch for: ' + pf[0]);
    return h.length ? h : ['Re-read the question and underline what it asks for.'];
  }
  function vPartner(qid, params) {
    const q = CS.getQ(qid);
    if (!q) return notFound();
    if (!PF || PF.qid !== qid) PF = { qid, step: 0, hints: 0, choices: CS.strategyChoices(q) };
    const m = CS.S.mistakes[qid];
    const inReview = params.get('review') === '1' && REVIEW;
    const stepper = `<ol class="stepper">${STEPS.map((s, i) => `<li class="${i < PF.step ? 'done' : i === PF.step ? 'cur' : ''}"${i === PF.step ? ' aria-current="step"' : ''}><span>${i + 1}</span>${s}</li>`).join('')}</ol>`;
    let body = '';
    const partner = (text) => `<div class="bubble"><span class="avatar avatar-theo" aria-hidden="true">T</span><p>${inl(text)}</p></div>`;
    if (PF.step === 0) {
      body = partner(m ? `You missed this ${m.wrong} time${m.wrong > 1 ? 's' : ''}. Your last answer was «${m.given.slice(0, 120)}». Read it again slowly; don't answer yet.` : 'Read this question slowly. Don\'t answer yet.') + `<div class="qtext prose">${md(q.q)}</div>` + (q.options ? `<ul class="opt-list">${q.options.map((o, i) => `<li><span class="opt-mark">${String.fromCharCode(65 + i)}</span>${q.code || o.code ? `<pre><code>${esc(o.t)}</code></pre>` : inl(o.t)}</li>`).join('')}</ul>` : '') + `<button class="btn" data-act="pf-next">I have read it</button>`;
    } else if (PF.step === 1) {
      body = partner('How would you approach this? Pick the method you would use, or explain your plan in your own words.') + `<fieldset class="opts plan"><legend>Pick a method</legend>${PF.choices.map((c, i) => `<label class="opt"><input type="radio" name="pfplan" value="${i}"><span class="opt-mark" aria-hidden="true">${i + 1}</span><span>${inl(c.text)}</span></label>`).join('')}</fieldset><label class="block-label" for="pf-text">Or explain your plan</label><textarea id="pf-text" class="ans" rows="3" placeholder="First I would…"></textarea><p class="form-err" role="alert"></p><button class="btn" data-act="pf-plan">Check my approach</button>`;
    } else if (PF.step === 2) {
      const good = PF.planOk;
      body = partner(good ? 'That approach works for this question.' : 'That approach will not get you there.') + `<div class="callout ${good ? 'tip' : 'warn'}">${PF.planText ? `<p>Your plan: “${esc(PF.planText)}”</p>` : ''}<p><strong>The method that fits:</strong> ${inl(CS.STRATEGIES[q.strategy] || 'Work from the definitions in the lesson.')}</p>${!good && PF.planPick && PF.planPick.key ? `<p>The method you picked (“${inl(PF.planPick.text)}”) is for a different kind of question.</p>` : ''}</div>` + ((m && m.mis && m.mis[0] && CS.MIS[m.mis[0]]) ? `<div class="callout warn"><p><strong>The trap you fell into: ${esc(CS.MIS[m.mis[0]].t)}.</strong> ${inl(m.wrong >= 2 ? CS.MIS[m.mis[0]].alt : CS.MIS[m.mis[0]].fix)}</p></div>` : '') + `<div class="row"><button class="btn" data-act="pf-next">Show me a hint</button><button class="btn btn-ghost" data-act="pf-skip" data-to="4">Skip hints</button></div>`;
    } else if (PF.step === 3) {
      const hs = hintsFor(q);
      body = partner('Here is a nudge. Ask for another if you need it.') + `<ol class="hints">${hs.slice(0, PF.hints + 1).map((h) => `<li>${inl(h)}</li>`).join('')}</ol><div class="row">${PF.hints + 1 < hs.length ? '<button class="btn btn-ghost" data-act="pf-hint">Another hint</button>' : '<span class="muted">No more hints.</span>'}<button class="btn" data-act="pf-next">Try a similar question</button></div>`;
    } else if (PF.step === 4) {
      if (!PF.follow) PF.follow = similarTo(q);
      body = PF.follow ? partner('First a similar question, so you practise the idea on fresh numbers.') + `<div id="pf-card">${qcard(PF.follow, { noMeta: true })}</div><div class="row" id="pf-row">${PF.followDone ? '<button class="btn" data-act="pf-next">Now retry the original</button>' : '<button class="btn" data-act="pf-check" data-which="follow">Check answer</button>'}</div>` : partner('There is no similar question for this one, so go straight to the retry.') + '<button class="btn" data-act="pf-next">Retry the original</button>';
    } else if (PF.step === 5) {
      body = partner('Now the original question again.') + `<div id="pf-card">${qcard(q, { noMeta: true })}</div><div class="row" id="pf-row">${PF.retryDone ? '<button class="btn" data-act="pf-next">See the full solution</button>' : '<button class="btn" data-act="pf-check" data-which="retry">Check answer</button>'}</div>`;
    } else {
      const mk = CS.S.mistakes[qid];
      body = partner(PF.retryOk ? 'You got it this time. The worked solution, so the method sticks:' : 'Here is the solution step by step. Read it, then this question comes back in your next review.') + `<div class="card solution"><h3>Step-by-step solution</h3>${q.steps && q.steps.length ? '<ol class="steps">' + q.steps.map((s) => `<li>${inl(s)}</li>`).join('') + '</ol>' : ''}<div class="prose">${md(q.explain || '')}</div><p class="kv"><span>Answer</span><code>${esc(CS.correctText(q))}</code></p></div>` + (mk ? `<p class="muted">This mistake: ${mk.wrong}× wrong, ${mk.rightAfter} right since. ${mk.status === 'mastered' ? 'Mastered.' : mk.streak + ' of 3 right in a row to master it.'}</p>` : '') + `<div class="row">${inReview ? '<button class="btn" data-act="review-next">Next mistake</button>' : ''}<a class="btn btn-ghost" href="#/exams/mistakes">Mistake tracker</a></div>`;
    }
    return `<section class="page partner"><nav class="crumbs" aria-label="Breadcrumb"><a href="#/exams/mistakes">Mistakes</a> › <span>Study partner</span>${inReview ? ` › <span>Review ${REVIEW.i + 1} of ${REVIEW.list.length}</span>` : ''}</nav><h1>Study partner: ${esc(CS.conceptTitle(q.concept))}</h1>${stepper}<div class="partner-body card">${body}</div></section>`;
  }
  function pfCheck(which) {
    const q = which === 'follow' ? PF.follow : CS.getQ(PF.qid);
    const card = document.querySelector('#pf-card .qcard');
    const res = checkCard(card, q, { mode: 'partner', scope: 'partner', level: q.level });
    if (!res) return;
    if (which === 'follow') { PF.followDone = true; document.getElementById('pf-row').innerHTML = '<button class="btn" data-act="pf-next">Now retry the original</button>'; }
    else { PF.retryDone = true; PF.retryOk = res.ok; document.getElementById('pf-row').innerHTML = '<button class="btn" data-act="pf-next">See the full solution</button>'; }
  }

  // ================================================================ data
  const notFound = () => `<section class="page"><h1>Page not found</h1><p><a href="#/">Back to the dashboard</a></p></section>`;

  // ================================================================ router
  function route() {
    const h = (location.hash || '#/').slice(1);
    const [path, qs] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    return { parts, params: new URLSearchParams(qs || '') };
  }
  function render() {
    const { parts, params } = route();
    const sec = parts[0] || '';
    if (sec !== 'run') stopTick();
    document.querySelectorAll('#toasts .toast').forEach(closeToast);
    let html;
    if (!sec) html = vDashboard();
    else if (sec === 'learn') html = parts[1] ? vTopic(parts[1], params) : vLearn();
    else if (sec === 'quiz') html = vQuiz(params);
    else if (sec === 'pre') html = vPre();
    else if (sec === 'run') html = vRun();
    else if (sec === 'exams') {
      if (!parts[1]) html = vExamSets();
      else if (parts[1] === 'o') html = vExamSet(parts[2]);
      else if (parts[1] === 'practice') html = vPractice();
      else if (parts[1] === 'mistakes') html = vMistakes(params);
      else if (parts[1] === 'review') html = vReview();
      else if (parts[1] === 'partner') html = vPartner(decodeURIComponent(parts[2] || ''), params);
      else html = notFound();
    } else html = notFound();
    view().innerHTML = html;
    document.querySelectorAll('.site-nav a').forEach((a) => {
      const k = a.getAttribute('href').slice(2).split('/')[0];
      const on = k === sec || (sec === 'run' && RUN && ((k === 'quiz' && RUN.kind === 'quiz') || (k === 'pre' && RUN.kind === 'pre') || (k === 'exams' && (RUN.kind === 'exam' || RUN.kind === 'original'))));
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (sec === 'run' && RUN && !RUN.done && RUN.minutes && !TICK) {
      TICK = setInterval(() => {
        const left = leftSecs();
        const el = document.getElementById('timer');
        if (el) { el.textContent = CS.fmtTime(left); el.classList.toggle('low', left < 300); }
        if (left <= 0) { finishRun(true); toast('Dev', 'Time is up. Your exam was submitted.'); }
      }, 1000);
    }
    if (sec === 'run' && RUN && RUN.done) markRunCards();
    const title = { '': 'Dashboard', learn: 'Learn', quiz: 'Quizzes', pre: 'Pre-exams', run: RUN ? RUN.title : 'Run', exams: 'Exams' }[sec] || 'CS 2505 Prep';
    document.title = title + ' · CS 2505 Prep';
    if (sec === 'learn' && parts[1] && CS.TOPICS[parts[1]]) { const t = CS.tipFor(parts[1]); if (t) setTimeout(() => toast(t.who, t.text), 600); }
  }
  function go() {
    render();
    const main = document.getElementById('main');
    window.scrollTo(0, 0);
    if (main) main.focus({ preventScroll: true });
  }

  // ================================================================ events
  const ACT = {
    'toast-close': (el) => closeToast(el.closest('.toast')),
    'lesson-check': () => lessonCheck(),
    'lesson-next': () => { LS.k++; LS.q = null; document.getElementById('check').innerHTML = checkBlock(LS.t, CS.TOPICS[LS.t].concepts.find((c) => c.id === LS.cid), false); },
    'lesson-retry': () => { LS.q = null; document.getElementById('check').innerHTML = checkBlock(LS.t, CS.TOPICS[LS.t].concepts.find((c) => c.id === LS.cid), false); document.querySelector('#check .ans, #check input')?.focus(); },
    'check-again': () => { LS.k = 0; LS.q = null; LS.passed = false; LS.retry = true; document.getElementById('check').innerHTML = checkBlock(LS.t, CS.TOPICS[LS.t].concepts.find((c) => c.id === LS.cid), false); },
    testout: (el) => {
      const t = el.dataset.t;
      let items = CS.buildSet({ topics: [t], n: 5, levels: [2], scope: 'testout:' + t, kinds: 'mc' });
      if (items.length < 5) items = CS.buildSet({ topics: [t], n: 5, levels: [1, 2, 3], scope: 'testout:' + t, kinds: 'mc' });
      startRun({ kind: 'testout', topic: t, label: 'Test out', title: 'Test out: ' + tTitle(t), items, minutes: null, instant: false, scope: 'testout:' + t, level: 2 });
    },
    mate: (el) => { MP.mate = el.dataset.m; MP.q = null; redrawMates(); },
    'mate-ask': () => mateAsk(),
    'mate-plan': () => {
      const c = document.querySelector('#mates input[name=plan]:checked');
      if (!c) return;
      const ch = MP.plan.choices[+c.value];
      MP.plan.chosen = true; MP.plan.ok = ch.ok || !MP.q.strategy;
      redrawMates();
    },
    'mate-check': () => {
      const card = document.querySelector('#mates .qcard');
      const res = checkCard(card, MP.q, { mode: 'classmate', scope: 'mate:' + MP.mate, level: MP.q.level }, { noConcept: true });
      if (!res) return;
      MP.done = true; MP.reply = CS.mateReact(MP.mate, MP.q, res);
      const m = CS.mate(MP.mate);
      const btn = document.querySelector('#mates [data-act=mate-check]');
      if (btn) btn.outerHTML = `<div class="bubble reply"><span class="avatar avatar-${m.id}" aria-hidden="true">${m.name[0]}</span><p>${inl(MP.reply)}</p></div><button class="btn btn-block" data-act="mate-ask">Another one</button>`;
      const lv = document.querySelector('#mates .mate-level'); if (lv) lv.textContent = CS.mateLevel(m.id);
    },
    goto: (el) => { saveCur(); RUN.i = +el.dataset.i; render(); },
    prev: () => { saveCur(); RUN.i = Math.max(0, RUN.i - 1); render(); },
    next: () => { saveCur(); RUN.i = Math.min(RUN.items.length - 1, RUN.i + 1); render(); },
    'run-check': () => runCheck(),
    finish: () => finishRun(false),
    rebuild: () => { const r = RUN.rebuild; if (r.bp) launchBp(r.bp); else launchQuiz(r); },
    retake: () => { const r = RUN.retake; const c = Object.assign({}, r); c.retake = r; startRun(c); },
    'cw-quiz': (el) => launchQuiz({ topics: el.dataset.topics.split(','), n: 10, levels: [1, 2], minutes: 0, instant: true, title: 'Quiz: ' + el.dataset.title }),
    bp: (el) => launchBp(el.dataset.id),
    'orig-timed': (el) => {
      const e = CS.ORIGINALS.find((x) => x.id === el.dataset.id);
      const items = e.sections.flatMap((s) => s.items);
      const cfg = { kind: 'original', label: 'Exam set, timed', title: e.title, items, nums: items.map((q) => q.num), minutes: e.minutes, instant: false, scope: 'orig:' + e.id, level: 3 };
      cfg.retake = Object.assign({}, cfg);
      startRun(cfg);
    },
    'orig-check': (el) => {
      const q = CS.getQ(el.dataset.qid);
      const card = el.closest('.orig-item').querySelector('.qcard');
      if (card.classList.contains('was-right') || card.classList.contains('was-wrong')) return;
      checkCard(card, q, { mode: 'original', scope: 'orig-read:' + q.exam, level: 3 });
    },
    'orig-reveal': (el) => {
      const q = CS.getQ(el.dataset.qid);
      const card = el.closest('.orig-item').querySelector('.qcard');
      const fb = card.querySelector('.fb');
      if (fb.dataset.revealed) { fb.innerHTML = ''; delete fb.dataset.revealed; el.textContent = 'Show worked answer'; return; }
      fb.dataset.revealed = '1'; el.textContent = 'Hide worked answer';
      fb.innerHTML = `<div class="worked"><p class="kv"><span>Worked answer</span>${q.code && q.options ? `<pre><code>${esc(CS.correctText(q))}</code></pre>` : `<code>${esc(CS.correctText(q))}</code>`}</p>${q.explain ? `<div class="prose">${md(q.explain)}</div>` : ''}${q.steps ? '<ol class="steps">' + q.steps.map((s) => `<li>${inl(s)}</li>`).join('') + '</ol>' : ''}${q.model && (q.type === 'code' || q.type === 'explain') ? `<pre><code>${esc(q.model)}</code></pre>` : ''}</div>`;
    },
    'review-start': () => { REVIEW = { list: CS.reviewQueue().map((m) => m.qid), i: 0 }; PF = null; if (!REVIEW.list.length) return; location.hash = '#/exams/partner/' + encodeURIComponent(REVIEW.list[0]) + '?review=1'; },
    'review-next': () => {
      REVIEW.i++; PF = null;
      if (REVIEW.i >= REVIEW.list.length) { REVIEW = null; toast('Theo', 'Review finished. Mistakes you have not mastered will come back next time.'); location.hash = '#/exams/mistakes'; return; }
      location.hash = '#/exams/partner/' + encodeURIComponent(REVIEW.list[REVIEW.i]) + '?review=1';
    },
    'pf-next': () => { PF.step = Math.min(6, PF.step + 1); render(); },
    'pf-skip': (el) => { PF.step = +el.dataset.to; render(); },
    'pf-hint': () => { PF.hints++; render(); },
    'pf-plan': () => {
      const q = CS.getQ(PF.qid);
      const c = document.querySelector('input[name=pfplan]:checked');
      const text = (document.getElementById('pf-text').value || '').trim();
      if (!c && !text) { document.querySelector('.partner .form-err').textContent = 'Pick a method or write your plan first.'; return; }
      PF.planPick = c ? PF.choices[+c.value] : null; PF.planText = text;
      const pickOk = PF.planPick ? PF.planPick.ok : false;
      const textOk = text ? CS.judgePlan(q, text).score >= 0.34 : false;
      PF.planOk = pickOk || textOk || (!q.strategy && (!!c || !!text));
      PF.step = 2; render();
    },
    'pf-check': (el) => pfCheck(el.dataset.which),
    export: () => {
      const blob = new Blob([CS.exportData()], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cs2505-prep-progress.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    reset: () => { if (confirm('Delete all saved progress, mistakes and exam history in this browser? This cannot be undone.')) { CS.reset(); RUN = null; LS = null; MP = null; PF = null; toast('Bea', 'Progress reset. Fresh start.'); location.hash = '#/'; render(); } }
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    const fn = ACT[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('input[type=file][data-act=import]')) {
      const f = t.files[0]; if (!f) return;
      f.text().then((txt) => { try { CS.importData(txt); toast('Bea', 'Progress imported.'); render(); } catch (err) { toast('Rosa', err.message || 'That file could not be read.'); } });
      return;
    }
    if (t.matches('input[data-subj]')) {
      const s = CS.SUBJECTS.find((x) => x.id === t.dataset.subj);
      s.topics.forEach((tp) => { const box = t.closest('form').querySelector(`input[name=topic][value="${tp}"]`); if (box) box.checked = t.checked; });
    }
    if (RUN && !RUN.done && t.closest('#run-card')) markAnswered();
  });
  document.addEventListener('input', (e) => { if (RUN && !RUN.done && e.target.closest('#run-card')) markAnswered(); });
  function markAnswered() {
    saveCur();
    const a = RUN.answers[RUN.i];
    const has = !isBlank(a);
    const dot = document.querySelector(`.qdot[data-i="${RUN.i}"]`);
    if (dot) dot.classList.toggle('is-ans', has);
  }
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.dataset.form === 'quiz') { e.preventDefault(); quizFromForm(f); }
  });
  document.addEventListener('keydown', (e) => {
    // Enter in a one-line answer box checks it (no animation; keyboard actions stay instant).
    if (e.key !== 'Enter' || !e.target.matches('input.ans')) return;
    e.preventDefault();
    if (e.target.closest('#check')) lessonCheck();
    else if (e.target.closest('#run-card') && RUN && RUN.instant && !RUN.results[RUN.i]) runCheck();
    else if (e.target.closest('#run-card') && RUN && RUN.i < RUN.items.length - 1) ACT.next();
    else if (e.target.closest('#pf-card')) { const b = document.querySelector('[data-act=pf-check]'); if (b) pfCheck(b.dataset.which); }
    else if (e.target.closest('#mates')) ACT['mate-check']();
  });
  window.addEventListener('hashchange', () => {
    const { parts } = route();
    if (parts[0] !== 'run' && RUN && !RUN.done && RUN.minutes) { /* leaving a timed exam keeps it running; the nav shows it */ }
    go();
  });
  window.addEventListener('beforeunload', () => CS.saveNow());

  CS.load();
  render();
  CS.app = { startRun, get RUN() { return RUN; } };
})(window.CS);
