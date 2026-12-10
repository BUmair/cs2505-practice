/* The four study classmates. Each picks questions in its own way and adapts to how you answer.
   They are rule-based helpers that run in your browser, not a live chat model. */
(function (CS) {
  'use strict';

  CS.MATES = [
    { id: 'bea', name: 'Bea', role: 'Beginner buddy', blurb: 'Starts with the easy version and explains in plain words. Moves up once you get three in a row.' },
    { id: 'dev', name: 'Dev', role: 'Challenger', blurb: 'Asks exam-level and multi-step questions. Gets harder after two right, eases off after two wrong.' },
    { id: 'rosa', name: 'Rosa', role: 'Mistake hunter', blurb: 'Tracks the mistakes you repeat and asks the question that tests that exact trap. Shows tips about common mistakes.' },
    { id: 'theo', name: 'Theo', role: 'Reasoning coach', blurb: 'Asks how you will solve it before you answer, then checks your plan against the method that works.' }
  ];
  const mate = (id) => CS.MATES.find((m) => m.id === id);
  function st(id) {
    const S = CS.S;
    S.mates[id] = S.mates[id] || { lvl: id === 'bea' ? 1 : 2, streak: 0, miss: 0, asked: 0, right: 0 };
    return S.mates[id];
  }

  function candidates(topic, levels, filter) {
    const out = [];
    CS.BANK.forEach((q) => { if (q.topic === topic && levels.includes(q.level) && (!filter || filter(q))) out.push(q.id); });
    CS.GEN.list.forEach((g) => { if (g.topic === topic && levels.includes(g.level) && (!filter || filter(null, g))) out.push('gen:' + g.id); });
    return out;
  }
  function pickFrom(list, scope) {
    if (!list.length) return null;
    const recent = new Set((CS.S.recent[scope] || []).slice(-12));
    const fresh = list.filter((r) => !recent.has(r));
    const r = CS.rng(CS.newSeed());
    return CS.instantiate(r.pick(fresh.length ? fresh : list));
  }

  // Returns {q, intro, plan:boolean}
  function ask(id, topic) {
    const s = st(id);
    const scope = 'mate:' + id;
    let q = null, intro = '';
    if (id === 'bea') {
      const levels = s.lvl >= 2 ? [1, 2] : [1];
      q = pickFrom(candidates(topic, levels, (b) => !b || !CS.SA_TYPES.includes(b.type)), scope) || pickFrom(candidates(topic, [1, 2, 3]), scope);
      intro = s.lvl >= 2 ? 'You have been getting these. Here is a slightly bigger one.' : 'Let\'s warm up with a small one. Read it slowly; there is no timer.';
    } else if (id === 'dev') {
      const levels = s.lvl >= 3 ? [3] : s.lvl === 2 ? [2, 3] : [1, 2];
      q = pickFrom(candidates(topic, levels), scope) || pickFrom(candidates(topic, [2, 3]), scope) || pickFrom(candidates(topic, [1, 2, 3]), scope);
      intro = s.lvl >= 3 ? 'Exam level. This is the kind of question that separates an A from a B.' : s.lvl === 1 ? 'Let\'s rebuild: a medium one first.' : 'Try this one. Show me it is not luck.';
    } else if (id === 'rosa') {
      const top = CS.topMis(3, topic)[0] || CS.topMis(3)[0];
      if (top) {
        const misId = top.id;
        const list = candidates(topic, [1, 2, 3], (b, g) => b ? (b.options || []).some((o) => o.mis === misId) : (g.mis || []).includes(misId));
        q = pickFrom(list, scope);
        intro = 'You have fallen for "' + top.info.t.toLowerCase() + '" ' + top.n + ' time' + (top.n > 1 ? 's' : '') + '. This one tests exactly that.';
      }
      if (!q) {
        q = pickFrom(candidates(topic, [1, 2]), scope);
        const pf = (CS.TOPICS[topic].pitfalls || [])[0];
        intro = pf ? 'No repeated mistakes here yet. Watch this trap: ' + pf : 'No repeated mistakes here yet. Here is a common trap.';
      }
    } else if (id === 'theo') {
      q = pickFrom(candidates(topic, [2, 3], (b) => !b || !!b.strategy), scope) || pickFrom(candidates(topic, [1, 2, 3]), scope);
      intro = 'Before you answer: how would you attack this? Pick a method first.';
    }
    if (q) { s.asked++; CS.remember(scope, q); CS.save(); }
    return { q, intro, plan: id === 'theo' };
  }

  // Adapt after an answer. Returns the classmate's reply.
  function react(id, q, res) {
    const s = st(id);
    if (res.ok) { s.streak++; s.miss = 0; s.right++; } else { s.miss++; s.streak = 0; }
    let msg = '';
    if (id === 'bea') {
      if (res.ok && s.streak >= 3 && s.lvl < 2) { s.lvl = 2; s.streak = 0; msg = 'Three in a row. I will give you bigger ones now.'; }
      else if (!res.ok && s.miss >= 2 && s.lvl > 1) { s.lvl = 1; msg = 'Let\'s go back to the small version for a bit. That is how it sticks.'; }
      else msg = res.ok ? 'Yes! ' + firstSentence(q.explain) : 'Close. The key idea: ' + firstSentence(q.explain);
    } else if (id === 'dev') {
      if (res.ok && s.streak >= 2 && s.lvl < 3) { s.lvl++; s.streak = 0; msg = 'Two straight. Turning it up.'; }
      else if (!res.ok && s.miss >= 2 && s.lvl > 1) { s.lvl--; s.miss = 0; msg = 'Two misses. I will ease off one level; get these solid first.'; }
      else msg = res.ok ? 'Clean. Next one will be no easier.' : 'Not this time. Read the worked answer, then ask me again.';
    } else if (id === 'rosa') {
      const m = (res.mis || [])[0];
      if (!res.ok && m && CS.MIS[m]) msg = 'That is the "' + CS.MIS[m].t.toLowerCase() + '" trap. ' + CS.MIS[m].fix;
      else msg = res.ok ? 'You avoided the trap. I will keep checking it until it stays fixed.' : 'Look at the worked answer and find the exact step that went wrong.';
    } else if (id === 'theo') {
      msg = res.ok ? 'Right answer. The method matters more: could you explain each step out loud?' : 'Go back to your plan. Did you follow it all the way, or skip a step?';
    }
    CS.save();
    return msg;
  }
  function firstSentence(t) {
    const s = String(t || '').replace(/~~~[\s\S]*?~~~/g, '').split(/(?<=[.!?])\s/)[0];
    return s.length > 220 ? s.slice(0, 217) + '…' : s;
  }
  function levelLabel(id) {
    const s = st(id);
    if (id === 'bea') return s.lvl >= 2 ? 'Warm-ups, level 2' : 'Warm-ups, level 1';
    if (id === 'dev') return ['', 'Medium', 'Quiz level', 'Exam level'][s.lvl];
    if (id === 'rosa') { const t = CS.topMis(1)[0]; return t ? 'Watching: ' + t.info.t.toLowerCase() : 'Watching for repeats'; }
    return 'Plan first, then answer';
  }

  // Strategy choices for the plan step: the right one plus three others.
  function strategyChoices(q, seed) {
    const keys = Object.keys(CS.STRATEGIES);
    const right = q.strategy && CS.STRATEGIES[q.strategy] ? q.strategy : null;
    const r = CS.rng(seed == null ? CS.newSeed() : seed);
    const others = r.shuffle(keys.filter((k) => k !== right)).slice(0, right ? 3 : 4);
    return r.shuffle((right ? [right] : []).concat(others)).map((k) => ({ key: k, text: CS.STRATEGIES[k], ok: k === right }));
  }
  // Evaluate a typed plan against the right strategy (shared words).
  function judgePlan(q, text) {
    const target = (CS.STRATEGIES[q.strategy] || '') + ' ' + (q.steps || []).join(' ');
    const stop = new Set('the a an and or of to in on is it be you your then with for each every as at by from that this into one first than when what are not do does'.split(' '));
    const words = (s) => (String(s).toLowerCase().match(/[a-z0-9%$]+/g) || []).filter((w) => w.length > 2 && !stop.has(w));
    const want = new Set(words(target));
    const got = new Set(words(text));
    let hit = 0; got.forEach((w) => { if (want.has(w)) hit++; });
    return { score: want.size ? Math.min(1, hit / Math.min(6, want.size)) : 0, hit };
  }

  // Pop-up tips (Rosa): one pitfall per topic per visit, and a repeat alert.
  const shown = {};
  function tipFor(topic) {
    if (shown[topic]) return null;
    shown[topic] = true;
    const pf = CS.TOPICS[topic].pitfalls || [];
    const top = CS.topMis(1, topic)[0];
    if (top && top.n >= 2) return { who: 'Rosa', text: 'You have made the "' + top.info.t.toLowerCase() + '" mistake ' + top.n + ' times. ' + top.info.fix };
    if (pf.length) return { who: 'Rosa', text: 'Common mistake in this topic: ' + pf[Math.floor(Math.random() * pf.length)] };
    return null;
  }
  function repeatTip(misId) {
    const m = CS.MIS[misId]; const e = CS.S.mis[misId];
    if (!m || !e) return null;
    return { who: 'Rosa', text: 'That is ' + e.n + ' times for "' + m.t.toLowerCase() + '". Try it this way: ' + m.alt };
  }

  Object.assign(CS, { mate, mateAsk: ask, mateReact: react, mateLevel: levelLabel, strategyChoices, judgePlan, tipFor, repeatTip });
})(window.CS = window.CS || {});
