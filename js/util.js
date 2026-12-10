/* CS 2505 Prep: shared helpers. Classic script (works from file://). */
window.CS = window.CS || {};
(function (CS) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------- syntax colouring (very small, safe: works on raw text, escapes every piece) ----------
  const KW = {
    c: /\b(int|char|long|short|double|float|void|unsigned|signed|const|static|extern|struct|return|if|else|for|while|do|sizeof|NULL|typedef|break|continue|switch|case|default|int8_t|int16_t|int32_t|int64_t|uint8_t|uint16_t|uint32_t|uint64_t|size_t|FILE|include|define)\b/,
    bash: /\b(if|then|elif|else|fi|for|in|do|done|while|until|case|esac|function|return|exit|echo|local|read)\b/,
    asm: /\b(movq|movl|movw|movb|mov|leaq|leal|lea|addq|addl|add|subq|subl|sub|imulq|imull|imul|salq|sall|sarq|sarl|shrq|shrl|shlq|shll|andq|andl|orq|orl|xorq|xorl|notq|notl|negq|negl|incq|incl|decq|decl|cmpq|cmpl|cmp|testq|testl|jmp|je|jne|jg|jge|jl|jle|ja|jae|jb|jbe|js|jns|call|ret|leave|pushq|popq|push|pop|nop|cltq|cqto)\b/
  };
  function highlight(code, lang) {
    if (!lang || lang === 'text' || lang === 'out') return esc(code);
    const rules = [];
    if (lang === 'c') rules.push(['com', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y], ['str', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y], ['pre', /#\s*(?:include|define)[^\n]*/y]);
    if (lang === 'bash') rules.push(['com', /#(?!!)[^\n]*/y], ['str', /"(?:\\.|[^"\\])*"|'[^']*'/y], ['var', /\$\{[^}\n]*\}|\$[#@*?0-9]|\$[A-Za-z_][A-Za-z0-9_]*/y]);
    if (lang === 'asm') rules.push(['com', /#[^\n]*/y], ['reg', /%[a-z0-9]+/y], ['imm', /\$-?(?:0x[0-9a-fA-F]+|\d+)/y], ['lbl', /\.?[A-Za-z_][A-Za-z0-9_]*:/y]);
    rules.push(['num', /\b(?:0x[0-9a-fA-F]+|\d+)\b/y]);
    const kw = KW[lang];
    let out = '', i = 0, plain = '';
    const flush = () => { if (plain) { out += kw ? esc(plain).replace(new RegExp(kw.source, 'g'), '<span class="tk-kw">$1</span>') : esc(plain); plain = ''; } };
    outer: while (i < code.length) {
      for (const [cls, re] of rules) {
        re.lastIndex = i;
        const m = re.exec(code);
        if (m && m[0].length) {
          // numbers only at a word boundary that is not part of an identifier
          if (cls === 'num' && i > 0 && /[A-Za-z_%$.]/.test(code[i - 1])) break;
          flush();
          out += '<span class="tk-' + cls + '">' + esc(m[0]) + '</span>';
          i += m[0].length;
          continue outer;
        }
      }
      plain += code[i++];
    }
    flush();
    return out;
  }

  // ---------- tiny markup: paragraphs, ~~~lang fences, «inline code», **bold**, - lists, :::callouts ----------
  function inline(s) {
    let t = String(s == null ? '' : s).replace(/\$\\\{/g, '${');
    const parts = t.split(/(«[^»]*»)/g);
    return parts.map((p) => {
      if (p.startsWith('«') && p.endsWith('»')) return '<code>' + esc(p.slice(1, -1)) + '</code>';
      return esc(p).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<em>$1</em>');
    }).join('');
  }
  function md(src) {
    if (src == null) return '';
    const text = String(src).replace(/\$\\\{/g, '${').replace(/^\n+|\s+$/g, '');
    const lines = text.split('\n');
    let html = '', para = [], list = null;
    const endPara = () => { if (para.length) { html += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
    const endList = () => { if (list) { html += '<ul>' + list.map((li) => '<li>' + inline(li) + '</li>').join('') + '</ul>'; list = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^\s*~~~(\w*)\s*$/);
      if (fence) {
        endPara(); endList();
        const lang = fence[1] || 'text';
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*~~~\s*$/.test(lines[i])) buf.push(lines[i++]);
        if (lang === 'lines') {
          // line-by-line walkthrough: code ||| note
          html += '<div class="walk" role="table">' + buf.map((l) => {
            const [c, n] = l.split('|||');
            return '<div class="walk__row" role="row"><code class="walk__code" role="cell">' + highlight((c || '').replace(/\s+$/, ''), 'c') + '</code><span class="walk__note" role="cell">' + inline((n || '').trim()) + '</span></div>';
          }).join('') + '</div>';
        } else if (lang.startsWith('lines')) {
          const l2 = lang.slice(5) || 'c';
          html += '<div class="walk" role="table">' + buf.map((l) => {
            const [c, n] = l.split('|||');
            return '<div class="walk__row" role="row"><code class="walk__code" role="cell">' + highlight((c || '').replace(/\s+$/, ''), l2) + '</code><span class="walk__note" role="cell">' + inline((n || '').trim()) + '</span></div>';
          }).join('') + '</div>';
        } else {
          html += '<pre class="code" data-lang="' + esc(lang) + '"><code>' + highlight(buf.join('\n'), lang) + '</code></pre>';
        }
        continue;
      }
      const call = line.match(/^:::(\w+)\s*(.*)$/);
      if (call) {
        endPara(); endList();
        const kind = call[1];
        const titles = { term: 'New term', warn: 'Common mistake', tip: 'Tip', key: 'Key idea', exam: 'On the exam' };
        let body = call[2];
        while (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1])) body += ' ' + lines[++i].trim();
        html += '<aside class="callout callout--' + esc(kind) + '"><span class="callout__label">' + (titles[kind] || 'Note') + '</span><div>' + inline(body) + '</div></aside>';
        continue;
      }
      if (/^\s*-\s+/.test(line)) { endPara(); (list = list || []).push(line.replace(/^\s*-\s+/, '')); continue; }
      if (/^\s*$/.test(line)) { endPara(); endList(); continue; }
      if (list && /^\s{2,}\S/.test(line)) { list[list.length - 1] += ' ' + line.trim(); continue; }
      endList();
      const h = line.match(/^###\s+(.*)$/);
      if (h) { endPara(); html += '<h4>' + inline(h[1]) + '</h4>'; continue; }
      para.push(line.trim());
    }
    endPara(); endList();
    return html;
  }

  // ---------- seeded random ----------
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    const r = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.shuffle = (arr) => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    r.sample = (arr, n) => r.shuffle(arr).slice(0, n);
    r.chance = (p) => r() < p;
    return r;
  }
  const newSeed = () => (Math.floor(Math.random() * 2147483647) ^ Date.now()) >>> 0;

  // ---------- number helpers ----------
  const hex = (n, digits) => '0x' + (n >>> 0).toString(16).toUpperCase().padStart(digits || 1, '0');
  const bin = (n, bits) => { const s = (n >>> 0).toString(2).padStart(bits, '0').slice(-bits); return s.replace(/(.{4})(?=.)/g, '$1 '); };
  const toSigned = (n, bits) => { const m = 2 ** bits; n = ((n % m) + m) % m; return n >= m / 2 ? n - m : n; };
  const toUnsigned = (n, bits) => { const m = 2 ** bits; return ((n % m) + m) % m; };

  // ---------- answer normalisation ----------
  const normLoose = (s) => String(s || '').trim().toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').replace(/\s*([,;()\[\]{}=+*<>!&|^~-])\s*/g, '$1').replace(/;$/, '');
  const normTight = (s) => String(s || '').toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, '').replace(/;+$/, '');
  function parseNum(s) {
    const t = String(s || '').trim().toLowerCase().replace(/[\s_]/g, '');
    if (/^-?0x[0-9a-f]+$/.test(t)) return t.startsWith('-') ? -parseInt(t.slice(3), 16) : parseInt(t.slice(2), 16);
    if (/^-?0b[01]+$/.test(t)) return t.startsWith('-') ? -parseInt(t.slice(3), 2) : parseInt(t.slice(2), 2);
    if (/^-?\d+$/.test(t)) return parseInt(t, 10);
    return NaN;
  }

  // Command checker: compares a typed shell command with a spec.
  // spec: {name, need:'cf', allow:'cvfz', first:'archive.tar', args:[...], anyOrder:true, alt:[regex strings]}
  function cmdMatch(input, spec) {
    const raw = String(input || '').trim().replace(/^\$\s*/, '').replace(/;$/, '');
    if (spec.alt && spec.alt.some((r) => new RegExp(r, 'i').test(raw))) return true;
    const toks = raw.split(/\s+/).filter(Boolean);
    if (!toks.length || toks[0] !== spec.name) return false;
    let flags = '', args = [];
    toks.slice(1).forEach((t, idx) => {
      if (/^-[A-Za-z]+$/.test(t)) flags += t.slice(1);
      else if (idx === 0 && spec.bareFlags && /^[A-Za-z]+$/.test(t) && t.split('').every((ch) => (spec.allow || '').includes(ch))) flags += t;
      else args.push(t);
    });
    for (const ch of spec.need || '') if (!flags.includes(ch)) return false;
    for (const ch of flags) if (!(spec.allow || spec.need || '').includes(ch)) return false;
    const want = (spec.args || []).slice();
    if (spec.first) { if (args[0] !== spec.first) return false; args = args.slice(1); }
    if (args.length !== want.length) return false;
    if (spec.anyOrder === false) return args.every((a, i) => a === want[i]);
    return want.slice().sort().join('\u0000') === args.slice().sort().join('\u0000');
  }

  // Keyword rubric: groups of synonyms; returns {hit:[], miss:[], score}
  function keywordScore(text, groups) {
    const t = ' ' + String(text || '').toLowerCase() + ' ';
    const hit = [], miss = [];
    (groups || []).forEach((g) => {
      const words = Array.isArray(g.any) ? g.any : [g.any];
      (words.some((w) => t.includes(String(w).toLowerCase())) ? hit : miss).push(g.label);
    });
    return { hit, miss, score: groups && groups.length ? hit.length / groups.length : 0 };
  }

  // Code rubric: [{label, re, flags}] tested against code text
  function rubricScore(code, rubric) {
    const hit = [], miss = [];
    (rubric || []).forEach((r) => {
      const found = new RegExp(r.re, r.flags || 'i').test(code || '');
      ((r.neg ? !found : found) ? hit : miss).push(r.label);
    });
    return { hit, miss, score: rubric && rubric.length ? hit.length / rubric.length : 0 };
  }

  const fmtTime = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); };
  const pct = (x) => Math.round((x || 0) * 100) + '%';
  const ago = (ts) => {
    if (!ts) return 'never';
    const d = (Date.now() - ts) / 1000;
    if (d < 60) return 'just now';
    if (d < 3600) return Math.floor(d / 60) + ' min ago';
    if (d < 86400) return Math.floor(d / 3600) + ' h ago';
    return Math.floor(d / 86400) + ' d ago';
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  Object.assign(CS, { esc, md, inline, highlight, rng, newSeed, hex, bin, toSigned, toUnsigned, normLoose, normTight, parseNum, cmdMatch, keywordScore, rubricScore, fmtTime, pct, ago, clone });
})(window.CS);
