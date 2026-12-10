/* State, answer checking, mastery, readiness, recommendations and question-set builders. */
(function (CS) {
  'use strict';
  const KEY = 'cs2505prep.v1';
  const LEVEL_W = { 1: 0.5, 2: 1, 3: 1.6 };

  // ------------------------------------------------------------------ state
  function fresh() {
    return { v: 1, created: Date.now(), lessons: {}, testedOut: {}, qstats: {}, topic: {}, concept: {}, mis: {}, mistakes: {}, attempts: [], recent: {}, mates: {}, seen: {} };
  }
  let S = fresh();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); if (d && d.v === 1) S = Object.assign(fresh(), d); }
    } catch (e) { S = fresh(); }
    CS.S = S;
    return S;
  }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 60);
  }
  function saveNow() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ }
  }
  function reset() { S = fresh(); CS.S = S; saveNow(); }
  function exportData() { return JSON.stringify(S, null, 1); }
  function importData(text) {
    const d = JSON.parse(text);
    if (!d || d.v !== 1) throw new Error('This file is not a CS 2505 Prep progress export.');
    S = Object.assign(fresh(), d); CS.S = S; saveNow();
  }

  // ------------------------------------------------------------------ questions
  let BYID = null;
  function index() {
    BYID = {};
    CS.BANK.forEach((q) => { BYID[q.id] = q; });
    (CS.ORIGINAL_ITEMS || []).forEach((q) => { BYID[q.id] = q; });
  }
  function getQ(id) {
    if (!BYID) index();
    if (BYID[id]) return BYID[id];
    const m = /^gen:([A-Za-z0-9]+):(\d+)$/.exec(id || '');
    if (m && CS.GEN.byId[m[1]]) { try { return CS.GEN.make(m[1], +m[2]); } catch (e) { return null; } }
    return null;
  }
  function instantiate(ref, seed) {
    if (ref.startsWith('gen:') && ref.split(':').length === 2) return CS.GEN.make(ref.slice(4), seed == null ? CS.newSeed() : seed);
    return getQ(ref);
  }

  // ------------------------------------------------------------------ checking
  const squash = (s) => String(s || '').trim().replace(/\s+/g, ' ');
  function parseIn(s, base) {
    let t = String(s == null ? '' : s).trim().toLowerCase().replace(/[\s_,]/g, '');
    if (!t) return NaN;
    let neg = false;
    if (t[0] === '-' || t[0] === '−') { neg = true; t = t.slice(1); }
    let v;
    if (/^0x[0-9a-f]+$/.test(t)) v = parseInt(t.slice(2), 16);
    else if (/^0b[01]+$/.test(t)) v = parseInt(t.slice(2), 2);
    else if (base === 2 && /^[01]+$/.test(t)) v = parseInt(t, 2);
    else if (base === 16 && /^[0-9a-f]+$/.test(t)) v = parseInt(t, 16);
    else if (/^\d+$/.test(t)) v = parseInt(t, 10);
    else return NaN;
    return neg ? -v : v;
  }
  function textOk(q, input) {
    const s = squash(input);
    if (!s) return false;
    if (q.acceptRe && q.acceptRe.some((r) => new RegExp(r, 'i').test(s) || (q.norm === 'tight' && new RegExp(r, 'i').test(CS.normTight(s))))) return true;
    if (q.accept) {
      const n = q.norm === 'tight' ? CS.normTight : CS.normLoose;
      const v = n(s);
      return q.accept.some((a) => n(a) === v);
    }
    return false;
  }
  function gccCheck(spec, input) {
    const toks = squash(input).replace(/^\$\s*/, '').split(' ').filter(Boolean);
    const notes = [];
    if (toks[0] !== 'gcc') return { ok: false, notes: ['Start with gcc.'] };
    const oi = toks.indexOf('-o');
    if (oi < 0) notes.push('Name the executable with -o ' + spec.out + '.');
    else if (toks[oi + 1] !== spec.out) notes.push('The word right after -o must be ' + spec.out + '.');
    const rest = toks.slice(1).filter((t, i) => !(oi >= 0 && (i + 1 === oi || i + 1 === oi + 1)));
    const cs = rest.filter((t) => /\.c$/.test(t));
    if (rest.some((t) => /\.h$/.test(t))) notes.push('Do not list header (.h) files: #include brings them in.');
    const want = spec.files.slice().sort().join(' ');
    if (cs.slice().sort().join(' ') !== want) notes.push('List exactly these .c files: ' + spec.files.join(', ') + '.');
    const others = rest.filter((t) => !/\.[ch]$/.test(t));
    if (others.some((t) => !t.startsWith('-'))) notes.push('Every other word should be an option starting with -.');
    if (!spec.flagsOptional) (spec.flags || []).forEach((f) => { if (!toks.includes(f)) notes.push('Include ' + f + '.'); });
    return { ok: notes.length === 0, notes };
  }
  // Returns {ok, partial (0..1), notes[], mis[] , pick}
  function check(q, ans) {
    const r = { ok: false, partial: 0, notes: [], mis: [], hit: [], miss: [] };
    if (ans == null || ans === '' || (Array.isArray(ans) && !ans.length)) { r.empty = true; return r; }
    switch (q.type) {
      case 'mcq': {
        const op = q.options[ans];
        r.ok = !!(op && op.ok);
        if (op && !op.ok) { if (op.why) r.notes.push(op.why); if (op.mis) r.mis.push(op.mis); }
        break;
      }
      case 'multi': {
        const pick = new Set(ans.map(Number));
        let good = 0, bad = 0; const need = q.options.filter((o) => o.ok).length;
        q.options.forEach((o, i) => {
          if (pick.has(i) && o.ok) good++;
          if (pick.has(i) && !o.ok) { bad++; if (o.why) r.notes.push(o.why); if (o.mis) r.mis.push(o.mis); }
          if (!pick.has(i) && o.ok) r.notes.push('You missed a true statement: ' + o.t.replace(/«|»/g, ''));
        });
        r.ok = good === need && bad === 0;
        r.partial = Math.max(0, (good - bad) / need);
        break;
      }
      case 'text': r.ok = textOk(q, ans); break;
      case 'num': {
        const v = parseIn(ans, q.base);
        r.ok = v === q.value || (q.base !== 10 && q.bits && v === q.value - Math.pow(2, q.bits));
        if (isNaN(v)) r.notes.push(q.base === 2 ? 'Type the bits, for example 1011 0110.' : q.base === 16 ? 'Type a hex number such as 0x3F.' : 'Type a whole number.');
        break;
      }
      case 'cmd': r.ok = q.cmd.some((spec) => CS.cmdMatch(ans, spec)); break;
      case 'gcc': { const g = gccCheck(q.gcc, ans); r.ok = g.ok; r.notes = g.notes; break; }
      case 'fill': {
        const vals = Array.isArray(ans) ? ans : [];
        let good = 0;
        q.blanks.forEach((b, i) => {
          const v = vals[i];
          let ok = false;
          if (b.num != null) ok = parseIn(v, b.base || 10) === b.num || (b.base === 16 || b.base === 2) && parseIn(v, b.base) === (b.num & 0xFF) && b.num < 0;
          else ok = (b.accept || []).some((a) => CS.normTight(a) === CS.normTight(v));
          if (ok) { good++; r.hit.push(b.label); } else r.miss.push(b.label);
        });
        r.ok = good === q.blanks.length;
        r.partial = good / q.blanks.length;
        break;
      }
      case 'code': {
        const s = CS.rubricScore(ans, q.rubric);
        r.hit = s.hit; r.miss = s.miss; r.partial = s.score; r.ok = s.score >= 1;
        break;
      }
      case 'explain': {
        const s = CS.keywordScore(ans, q.keywords);
        r.hit = s.hit; r.miss = s.miss; r.partial = s.score; r.ok = s.score >= 1;
        break;
      }
      default: r.notes.push('Unknown question type.');
    }
    if (r.ok) r.partial = 1;
    return r;
  }
  function answerText(q, ans) {
    if (ans == null || ans === '') return '(no answer)';
    if (q.type === 'mcq') return q.options[ans] ? q.options[ans].t : '(no answer)';
    if (q.type === 'multi') return ans.length ? ans.map((i) => q.options[i].t).join('  |  ') : '(no answer)';
    if (q.type === 'fill') return q.blanks.map((b, i) => b.label + ': ' + ((ans || [])[i] || '—')).join('   ');
    return String(ans);
  }
  function fmtNum(v, base) {
    if (base === 2) return CS.bin(v < 0 ? v & 0xFF : v, v > 255 ? 16 : 8);
    if (base === 16) return CS.hex(v < 0 ? v & 0xFF : v, 2);
    return String(v);
  }
  function correctText(q) {
    if (q.answerText) return q.answerText;
    if (q.type === 'mcq') return q.options.find((o) => o.ok).t;
    if (q.type === 'multi') return q.options.filter((o) => o.ok).map((o) => o.t).join('  |  ');
    if (q.type === 'num') return fmtNum(q.value, q.base);
    if (q.type === 'fill') return q.blanks.map((b) => b.label + ': ' + (b.num != null ? fmtNum(b.num, b.base || 10) : b.accept[0])).join('   ');
    if (q.type === 'text') return (q.accept && q.accept[0]) || '';
    if (q.type === 'code' || q.type === 'explain') return q.model || '';
    return '';
  }

  // ------------------------------------------------------------------ recording
  const bump = (o, k, ok) => { o[k] = o[k] || { r: 0, w: 0 }; o[k][ok ? 'r' : 'w']++; return o[k]; };
  function record(q, ans, res, ctx) {
    ctx = ctx || {};
    const now = Date.now();
    const lvl = ctx.level || q.level || 2;
    const qs = S.qstats[q.id] = S.qstats[q.id] || { r: 0, w: 0 };
    qs[res.ok ? 'r' : 'w']++; qs.last = now; qs.lastOk = res.ok;
    const tp = S.topic[q.topic] = S.topic[q.topic] || { l1: { r: 0, w: 0 }, l2: { r: 0, w: 0 }, l3: { r: 0, w: 0 } };
    tp['l' + Math.min(3, Math.max(1, lvl))][res.ok ? 'r' : 'w']++; tp.last = now;
    const c = bump(S.concept, q.concept, res.ok); c.last = now; if (!res.ok) c.lastWrong = now;
    let repeatMis = null;
    (res.mis || []).forEach((m) => { const e = S.mis[m] = S.mis[m] || { n: 0 }; e.n++; e.last = now; e.topic = q.topic; if (e.n >= 2) repeatMis = m; });
    // mistake tracker: one entry per question, never dropped after one right answer
    const mk = S.mistakes[q.id];
    if (!res.ok) {
      const m = mk || (S.mistakes[q.id] = { qid: q.id, topic: q.topic, concept: q.concept, first: now, wrong: 0, attempts: 0, rightAfter: 0, streak: 0, history: [], src: q.src || '', mis: [] });
      m.wrong++; m.attempts++; m.streak = 0; m.last = now; m.status = 'open';
      m.given = answerText(q, ans); m.correct = correctText(q); m.mode = ctx.mode || '';
      (res.mis || []).forEach((x) => { if (!m.mis.includes(x)) m.mis.push(x); });
      m.history.push({ ts: now, ok: false, given: m.given.slice(0, 300), mode: ctx.mode || '' });
      if (m.history.length > 20) m.history.shift();
    } else if (mk) {
      mk.attempts++; mk.rightAfter++; mk.streak++; mk.last = now;
      mk.history.push({ ts: now, ok: true, mode: ctx.mode || '' });
      if (mk.history.length > 20) mk.history.shift();
      mk.status = mk.streak >= 3 ? 'mastered' : 'improving';
    }
    if (ctx.scope) remember(ctx.scope, q);
    save();
    return { repeatMis };
  }
  function remember(scope, q) {
    const list = S.recent[scope] = S.recent[scope] || [];
    const key = q.gen ? 'gen:' + q.gen : q.id;
    list.push(key);
    if (list.length > 80) list.splice(0, list.length - 80);
  }
  function lessonDone(cid, done) {
    const l = S.lessons[cid] = S.lessons[cid] || { r: 0, w: 0 };
    if (done) { l.done = true; l.ts = Date.now(); }
    save();
    return l;
  }
  function lessonCheck(cid, ok) { const l = S.lessons[cid] = S.lessons[cid] || { r: 0, w: 0 }; l[ok ? 'r' : 'w']++; save(); return l; }
  function addAttempt(a) {
    S.attempts.push(a);
    if (S.attempts.length > 80) S.attempts.splice(0, S.attempts.length - 80);
    saveNow();
  }

  // ------------------------------------------------------------------ mastery & readiness
  function topicEvidence(t) {
    const tp = S.topic[t];
    if (!tp) return { n: 0, r: 0, w: 0, wn: 0, wr: 0, high: 0 };
    let n = 0, r = 0, wn = 0, wr = 0, high = 0;
    [1, 2, 3].forEach((L) => {
      const e = tp['l' + L]; const k = e.r + e.w;
      n += k; r += e.r; wn += k * LEVEL_W[L]; wr += e.r * LEVEL_W[L];
      if (L >= 2) high += k;
    });
    return { n, r, w: n - r, wn, wr, high };
  }
  // 0..1. Accuracy weighted by difficulty, shrunk toward 0 until there is enough evidence.
  function mastery(t) {
    const e = topicEvidence(t);
    if (!e.n) return 0;
    const acc = e.wr / e.wn;
    const conf = e.wn / (e.wn + 6);
    let m = acc * conf;
    if (e.high < 3) m = Math.min(m, 0.4); // learning checks alone cannot make a topic strong
    return Math.max(0, Math.min(1, m));
  }
  function lessonProgress(t) {
    const cs = CS.TOPICS[t].concepts;
    const done = cs.filter((c) => (S.lessons[c.id] || {}).done).length;
    return { done, total: cs.length, frac: done / cs.length, testedOut: !!S.testedOut[t] };
  }
  function topicStatus(t) {
    const m = mastery(t), e = topicEvidence(t), lp = lessonProgress(t);
    if (!e.n && !lp.done) return { key: 'new', label: 'Not started' };
    if (e.n >= 4 && m < 0.5) return { key: 'review', label: 'Needs review' };
    if (m >= 0.75) return { key: 'strong', label: 'Strong' };
    if (lp.done < lp.total && !lp.testedOut) return { key: 'learning', label: 'Learning' };
    return { key: 'practising', label: 'Practising' };
  }
  function timedExams() { return S.attempts.filter((a) => a.timed && (a.kind === 'pre' || a.kind === 'exam' || a.kind === 'original')); }
  function readiness(subject) {
    const topics = subject ? CS.SUBJECTS.find((s) => s.id === subject).topics : CS.TOPIC_ORDER;
    let tw = 0, sum = 0;
    topics.forEach((t) => { const w = CS.TOPICS[t].weight || 1; tw += w; sum += w * mastery(t); });
    const topicPart = tw ? sum / tw : 0;
    let ex = timedExams();
    if (subject) ex = ex.filter((a) => a.byTopic && Object.keys(a.byTopic).some((t) => topics.includes(t)));
    const last = ex.slice(-3);
    let examPart = 0;
    if (last.length) {
      if (subject) {
        let r = 0, n = 0;
        last.forEach((a) => topics.forEach((t) => { const b = a.byTopic[t]; if (b) { r += b.r; n += b.n; } }));
        examPart = n ? r / n : 0;
      } else examPart = last.reduce((s, a) => s + a.score, 0) / last.length;
    }
    return { value: 0.75 * topicPart + 0.25 * examPart, topicPart, examPart, exams: last.length };
  }
  function weakConcepts(limit) {
    const out = [];
    Object.keys(S.concept).forEach((cid) => {
      const c = S.concept[cid]; const n = c.r + c.w;
      if (n >= 2 && c.w / n >= 0.34) out.push({ cid, acc: c.r / n, n, w: c.w });
    });
    out.sort((a, b) => a.acc - b.acc || b.w - a.w);
    return out.slice(0, limit || 8);
  }
  function conceptTitle(cid) {
    const t = CS.TOPICS[String(cid).split('.')[0]];
    const c = t && t.concepts.find((x) => x.id === cid);
    return c ? c.title : cid;
  }
  function topMis(limit, topic) {
    return Object.keys(S.mis).filter((k) => CS.MIS[k] && (!topic || S.mis[k].topic === topic))
      .map((k) => ({ id: k, n: S.mis[k].n, last: S.mis[k].last, info: CS.MIS[k] }))
      .sort((a, b) => b.n - a.n || b.last - a.last).slice(0, limit || 6);
  }
  function mistakeList() {
    return Object.values(S.mistakes).sort((a, b) => (b.status !== 'mastered') - (a.status !== 'mastered') || b.wrong - a.wrong || b.last - a.last);
  }
  function reviewQueue() {
    const now = Date.now();
    return Object.values(S.mistakes).filter((m) => m.status !== 'mastered').map((m) => {
      const ageDays = (now - (m.last || now)) / 864e5;
      return { m, pri: m.wrong * 2 + (m.wrong >= 2 ? 3 : 0) - m.streak * 1.5 + Math.min(ageDays, 5) * 0.4 };
    }).sort((a, b) => b.pri - a.pri).map((x) => x.m);
  }
  function nextConcept(t) {
    return CS.TOPICS[t].concepts.find((c) => !(S.lessons[c.id] || {}).done) || null;
  }
  function recommendations() {
    const recs = [];
    const started = CS.TOPIC_ORDER.filter((t) => topicEvidence(t).n || lessonProgress(t).done);
    const repeated = Object.values(S.mistakes).filter((m) => m.status !== 'mastered' && m.wrong >= 2).length;
    const open = Object.values(S.mistakes).filter((m) => m.status !== 'mastered').length;
    if (!started.length) recs.push({ title: 'Start with the command line', why: 'Nothing is recorded yet. The first lesson takes about ten minutes.', href: '#/learn/b1', cta: 'Open lesson' });
    if (!started.length) recs.push({ title: 'Find your weak spots with a short quiz', why: 'Ten mixed questions show where to start. Nothing counts against you.', href: '#/quiz?topics=b1,b2,c5,c7,c11,c12,a2,a4', cta: 'Start quiz' });
    if (!started.length) recs.push({ title: 'Try Exam Set 2', why: 'See the exam format before you practise. Worked answers are included.', href: '#/exams/o/t2', cta: 'Open exam' });
    if (repeated) recs.push({ title: 'Work through ' + repeated + ' repeated mistake' + (repeated > 1 ? 's' : ''), why: 'You missed these more than once. Review mode puts them first.', href: '#/exams/review', cta: 'Start review' });
    const review = CS.TOPIC_ORDER.filter((t) => topicStatus(t).key === 'review').sort((a, b) => mastery(a) - mastery(b));
    review.slice(0, 2).forEach((t) => recs.push({ title: 'Quiz: ' + CS.TOPICS[t].title, why: 'Mastery ' + CS.pct(mastery(t)) + ' after ' + topicEvidence(t).n + ' answers.', href: '#/quiz?topics=' + t, cta: 'Start quiz' }));
    const w = weakConcepts(1)[0];
    if (w) recs.push({ title: 'Re-read: ' + conceptTitle(w.cid), why: Math.round(w.acc * 100) + '% right over ' + w.n + ' answers.', href: '#/learn/' + w.cid.split('.')[0] + '?c=' + w.cid, cta: 'Open concept' });
    const learning = CS.TOPIC_ORDER.find((t) => { const lp = lessonProgress(t); return lp.done > 0 && lp.done < lp.total && !lp.testedOut; });
    if (learning) recs.push({ title: 'Finish ' + CS.TOPICS[learning].title, why: lessonProgress(learning).done + ' of ' + lessonProgress(learning).total + ' concepts done.', href: '#/learn/' + learning, cta: 'Continue' });
    const fresh = CS.TOPIC_ORDER.find((t) => topicStatus(t).key === 'new');
    if (started.length && fresh) recs.push({ title: 'Next topic: ' + CS.TOPICS[fresh].title, why: 'Not started yet. It is on the final.', href: '#/learn/' + fresh, cta: 'Open lesson' });
    const ex = timedExams();
    const lastEx = ex[ex.length - 1];
    if (started.length >= 4 && (!lastEx || Date.now() - lastEx.ts > 3 * 864e5)) recs.push({ title: 'Take a timed pre-exam', why: lastEx ? 'Your last timed exam was ' + CS.ago(lastEx.ts) + '.' : 'Readiness counts timed exams for a quarter of the score.', href: '#/pre', cta: 'Choose pre-exam' });
    if (open && !repeated) recs.push({ title: 'Retry ' + open + ' open mistake' + (open > 1 ? 's' : ''), why: 'A mistake is cleared only after three right answers in a row.', href: '#/exams/review', cta: 'Start review' });
    return recs.slice(0, 5);
  }

  // ------------------------------------------------------------------ builders
  const SA_TYPES = ['code', 'explain', 'fill', 'gcc'];
  function weakness(cid) { const c = S.concept[cid]; if (!c) return 0.3; const n = c.r + c.w; return n ? c.w / n : 0.3; }
  // opts: {topics, n, levels, scope, seed, kinds:'any'|'mc'|'sa', genShare}
  function pool(opts, rng) {
    const recent = new Set(S.recent[opts.scope] || []);
    const levels = opts.levels || [1, 2, 3];
    const want = (type) => opts.kinds === 'sa' ? SA_TYPES.includes(type) : opts.kinds === 'mc' ? !SA_TYPES.includes(type) : true;
    const per = {};
    opts.topics.forEach((t) => { per[t] = []; });
    CS.BANK.forEach((q) => {
      if (!per[q.topic] || !levels.includes(q.level) || !want(q.type)) return;
      const seen = S.qstats[q.id];
      const score = rng() + (recent.has(q.id) ? -2 : 0) + weakness(q.concept) * 0.8 + (seen ? 0 : 0.3) + (q.level === 3 && opts.preferHard ? 0.5 : 0);
      per[q.topic].push({ ref: q.id, score });
    });
    CS.GEN.list.forEach((g) => {
      if (!per[g.topic] || !levels.includes(g.level)) return;
      let probe;
      try { probe = CS.GEN.make(g.id, 1); } catch (e) { return; }
      if (!want(probe.type)) return;
      const rc = (S.recent[opts.scope] || []).filter((x) => x === 'gen:' + g.id).length;
      for (let k = 0; k < 2; k++) per[g.topic].push({ ref: 'gen:' + g.id, score: rng() + (opts.genShare || 0.4) - rc * 0.5 - k * 0.6 + weakness(g.concept || probe.concept) * 0.8 + (g.level === 3 && opts.preferHard ? 0.5 : 0) });
    });
    Object.values(per).forEach((l) => l.sort((a, b) => b.score - a.score));
    return per;
  }
  function buildSet(opts) {
    const seed = opts.seed == null ? CS.newSeed() : opts.seed;
    const rng = CS.rng(seed);
    const per = pool(opts, rng);
    const order = rng.shuffle(opts.topics.slice());
    const out = [], used = new Set();
    let guard = 0;
    while (out.length < opts.n && guard++ < 500) {
      let added = false;
      for (const t of order) {
        if (out.length >= opts.n) break;
        const list = per[t];
        while (list && list.length) {
          const c = list.shift();
          const q = instantiate(c.ref, (seed + out.length * 7919 + guard) >>> 0);
          if (!q || used.has(q.id)) continue;
          used.add(q.id); out.push(q); added = true; break;
        }
      }
      if (!added) break;
    }
    return opts.keepOrder ? out : rng.shuffle(out);
  }
  function buildExam(bp, seed) {
    seed = seed == null ? CS.newSeed() : seed;
    const scope = bp.scope || bp.id;
    const mc = buildSet({ topics: bp.topics, n: bp.mc, levels: bp.levels, scope, seed, kinds: 'mc', preferHard: bp.preferHard });
    let sa = buildSet({ topics: bp.saTopics || bp.topics, n: bp.sa, levels: bp.saLevels || [2, 3], scope, seed: seed + 1, kinds: 'sa', preferHard: bp.preferHard });
    if (sa.length < bp.sa) {
      const extra = buildSet({ topics: bp.topics, n: bp.sa - sa.length + 3, levels: [2, 3], scope, seed: seed + 2, kinds: 'mc' }).filter((q) => !mc.some((x) => x.id === q.id));
      sa = sa.concat(extra.slice(0, bp.sa - sa.length));
    }
    return { seed, items: mc.concat(sa) };
  }

  const ALL_TOPICS = () => CS.TOPIC_ORDER.slice();
  CS.BLUEPRINTS = {
    'pre-t1': { id: 'pre-t1', kind: 'pre', title: 'Pre-exam: set 1 style', minutes: 75, mc: 18, sa: 4, levels: [2, 3], preferHard: true, topics: ['b1', 'b2', 'b3', 'b4', 'b5', 'c1', 'c2', 'c3', 'c4', 'c5', 'c8'], model: 'Exam Set 1: 22 multiple choice and 5 short answers in 75 minutes.' },
    'pre-t2': { id: 'pre-t2', kind: 'pre', title: 'Pre-exam: set 2 style', minutes: 75, mc: 20, sa: 4, levels: [2, 3], preferHard: true, topics: ['c5', 'c6', 'c7', 'c10', 'c11', 'c12', 'c13', 'c14'], model: 'Exam Set 2: 25 multiple choice and 5 short answers in 75 minutes.' },
    'pre-final': { id: 'pre-final', kind: 'pre', title: 'Pre-exam: final style', minutes: 120, mc: 16, sa: 5, levels: [2, 3], preferHard: true, topics: ALL_TOPICS(), saTopics: ['a4', 'a5', 'a6', 'c7', 'c11', 'c12', 'c5', 'c13'], model: 'Full Exam Set: 12 multiple choice and 4 short answers; the real final runs 2 hours.' },
    'exam-final': { id: 'exam-final', kind: 'exam', title: 'Practice exam: full final', minutes: 120, mc: 20, sa: 5, levels: [1, 2, 3], topics: ALL_TOPICS(), saTopics: ['a4', 'a5', 'a6', 'c5', 'c7', 'c11', 'c12', 'c2'], model: 'All of Bash, C and assembly, weighted across all topics.' },
    'exam-half': { id: 'exam-half', kind: 'exam', title: 'Practice exam: one hour', minutes: 60, mc: 10, sa: 3, levels: [1, 2, 3], topics: ALL_TOPICS(), model: 'A shorter mixed exam when you have an hour.' },
    'exam-asm': { id: 'exam-asm', kind: 'exam', title: 'Practice exam: assembly focus', minutes: 50, mc: 10, sa: 3, levels: [1, 2, 3], topics: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'], model: 'Assembly only: the newest material, and the part the full exam set leans on.' }
  };

  Object.assign(CS, { load, save, saveNow, reset, exportData, importData, getQ, instantiate, check, parseIn, answerText, correctText, record, remember, lessonDone, lessonCheck, addAttempt, mastery, topicEvidence, lessonProgress, topicStatus, readiness, weakConcepts, conceptTitle, topMis, mistakeList, reviewQueue, nextConcept, recommendations, buildSet, buildExam, timedExams, SA_TYPES });
})(window.CS = window.CS || {});
