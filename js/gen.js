/* Question generators: every call with a new seed gives a new question in exam style.
   Each generator: {id, topic, concept, level, mis:[], make(r) -> question}. */
(function (CS) {
  'use strict';
  const { hex, bin, toSigned, toUnsigned } = CS;
  const G = [];
  const def = (o) => G.push(o);
  const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
  const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');

  // Build 4 options: correct first, then distractors (deduplicated), shuffled.
  function opts(r, correct, wrongs, code) {
    const ct = String(typeof correct === 'object' ? correct.t : correct);
    const seen = new Set([ct]);
    const list = [{ t: ct, ok: true, code: !!code }];
    for (const w of wrongs) {
      const t = String(typeof w === 'object' ? w.t : w);
      if (seen.has(t)) continue;
      seen.add(t);
      list.push({ t, ok: false, why: (w && w.why) || '', mis: (w && w.mis) || '', code: !!code });
      if (list.length >= 4) break;
    }
    return r.shuffle(list);
  }
  const words = ['cat', 'dog', 'hokie', 'cs', 'byte', 'stack', 'heap', 'bash', 'tux', 'linux', 'gdb', 'kiwi', 'melon', 'torg'];
  const cwords = ['catdog', 'Senger', 'Cao', 'CS2505', 'hokie', 'pointer', 'stack', 'Blacksburg', 'memory', 'linker', 'kiwi', 'apple'];

  // ================= NUMERIC BASES (c10) =================
  def({ id: 'dec2bin', topic: 'c10', concept: 'c10.convert', level: 1, make(r) {
    const n = r.int(37, 250);
    const rows = []; let x = n;
    while (x > 0) { rows.push(x + ' ÷ 2 = ' + Math.floor(x / 2) + ' remainder ' + (x % 2)); x = Math.floor(x / 2); }
    return { type: 'num', base: 2, value: n, q: `Convert **${n}** (base 10) to binary. Write the bits, for example «1011 0110».`,
      explain: `${n} = «${bin(n, 8)}» in binary.`,
      hints: ['Find the largest power of 2 that fits (128, 64, 32 …) and subtract it, or divide by 2 and keep the remainders.', 'Read the remainders from the last one to the first.'],
      steps: ['Divide by 2 repeatedly and write each remainder:', ...rows.map((s) => '«' + s + '»'), `Read the remainders bottom-up: «${bin(n, 8)}».`],
      strategy: 'divide', answerText: bin(n, 8) };
  } });

  def({ id: 'bin2hex', topic: 'c10', concept: 'c10.hex', level: 1, mis: ['hex-reverse'], make(r) {
    const n = r.int(0x111, 0xFFF);
    const h = n.toString(16).toUpperCase().padStart(3, '0');
    const rev = h.split('').reverse().join('');
    const swap = h[0] + h[2] + h[1];
    const bump = h[0] + h[1] + ((parseInt(h[2], 16) + 2) % 16).toString(16).toUpperCase();
    return { type: 'mcq', q: `What is «${bin(n, 12)}» (base 2) converted to base 16?`,
      options: opts(r, '0x' + h, [{ t: '0x' + rev, why: 'The hex digits were written in reverse order. The leftmost group of 4 bits is the leftmost hex digit.', mis: 'hex-reverse' }, { t: '0x' + swap, why: 'Two groups were swapped. Convert each 4-bit group in place.', mis: 'hex-reverse' }, { t: '0x' + bump, why: 'The last group was decoded wrongly. Check the 4-bit table (8 4 2 1).', mis: 'hex-digit' }, '0x' + h.slice(1) + h[0]]),
      explain: `Split into groups of 4 from the right: ${bin(n, 12).split(' ').map((g) => '«' + g + '» = ' + parseInt(g.replace(/ /g, ''), 2).toString(16).toUpperCase()).join(', ')}. So the answer is «0x${h}».`,
      hints: ['Every hex digit is exactly 4 bits.', 'Use 8-4-2-1 weights inside each group of four.'],
      steps: ['Group the bits in fours starting from the right.', ...bin(n, 12).split(' ').map((g) => `«${g}» → 8·${g[0]} + 4·${g[1]} + 2·${g[2]} + 1·${g[3]} = ${parseInt(g, 2)} = «${parseInt(g, 2).toString(16).toUpperCase()}»`), `Write the digits in the same order: «0x${h}».`],
      strategy: 'group4' };
  } });

  def({ id: 'hex2dec', topic: 'c10', concept: 'c10.convert', level: 1, mis: ['place-value'], make(r) {
    const hi = r.int(8, 15), lo = r.int(1, 15), n = hi * 16 + lo;
    const H = n.toString(16).toUpperCase();
    return { type: 'mcq', q: `What is «0x${H}» (base 16) converted to base 10?`,
      options: opts(r, n, [{ t: hi * 10 + lo, why: 'That treats the hex digits as if they were in base 10. The left digit is worth 16, not 10.', mis: 'place-value' }, { t: lo * 16 + hi, why: 'The digits were swapped: the left digit is the sixteens place.', mis: 'place-value' }, { t: (hi + 1) * 16 + lo, why: 'A letter digit was mapped wrongly (A=10, B=11, C=12, D=13, E=14, F=15).', mis: 'hex-digit' }, n + 4]),
      explain: `«0x${H}» = ${hi}·16 + ${lo} = ${hi * 16} + ${lo} = **${n}**.`,
      hints: ['Write the place values: 16¹ and 16⁰.', 'Letters: A=10, B=11, C=12, D=13, E=14, F=15.'],
      steps: [`Left digit ${H[0]} = ${hi}, right digit ${H[1]} = ${lo}.`, `${hi} × 16 = ${hi * 16}.`, `${hi * 16} + ${lo} = ${n}.`], strategy: 'placevalue' };
  } });

  def({ id: 'dec2hex', topic: 'c10', concept: 'c10.hex', level: 2, make(r) {
    const n = r.int(260, 4000);
    const rows = []; let x = n;
    while (x > 0) { rows.push(x + ' ÷ 16 = ' + Math.floor(x / 16) + ' remainder ' + (x % 16) + ' (' + (x % 16).toString(16).toUpperCase() + ')'); x = Math.floor(x / 16); }
    return { type: 'num', base: 16, value: n, q: `What is the hexadecimal equivalent of **${n}**? Show it with the «0x» prefix.`,
      explain: `${n} = «0x${n.toString(16).toUpperCase()}».`,
      hints: ['Divide by 16 and keep remainders, or go to binary first and group by four.'],
      steps: [...rows.map((s) => '«' + s + '»'), `Read the remainders from bottom to top: «0x${n.toString(16).toUpperCase()}».`],
      strategy: 'divide', answerText: '0x' + n.toString(16).toUpperCase() };
  } });

  def({ id: 'powers', topic: 'c10', concept: 'c10.convert', level: 1, make(r) {
    const n = r.int(129, 254);
    const terms = []; for (let i = 7; i >= 0; i--) if (n & (1 << i)) terms.push(`2${sup(i)}`);
    const vals = []; for (let i = 7; i >= 0; i--) if (n & (1 << i)) vals.push(1 << i);
    return { type: 'num', base: 10, value: n, q: `What is the decimal equivalent of «${bin(n, 8)}»?`,
      explain: `«${bin(n, 8)}» = ${terms.join(' + ')} = ${vals.join(' + ')} = **${n}**.`,
      hints: ['Label the bits from the right: 1, 2, 4, 8, 16, 32, 64, 128.', 'Add the place values where the bit is 1.'],
      steps: ['Bit weights from left to right: 128 64 32 16 8 4 2 1.', `The 1 bits sit at ${vals.join(', ')}.`, `Sum: ${vals.join(' + ')} = ${n}.`], strategy: 'placevalue', answerText: String(n) };
  } });

  // ================= DATA REPRESENTATION (c11) =================
  def({ id: 'neg2hex', topic: 'c11', concept: 'c11.twos', level: 1, mis: ['sign-magnitude', 'ones-complement'], make(r) {
    const k = r.int(2, 120), v = 256 - k;
    return { type: 'mcq', q: `What is «-${k}» stored as an 8-bit two's complement hexadecimal integer?`,
      options: opts(r, hex(v, 2), [{ t: hex(0x80 | k, 2), why: 'That is sign-magnitude (just set the top bit). C uses two\'s complement: flip the bits and add 1.', mis: 'sign-magnitude' }, { t: hex(255 - k, 2), why: 'You flipped the bits but forgot to add 1 (that is one\'s complement).', mis: 'ones-complement' }, { t: hex(k, 2), why: 'That is +' + k + '. A negative number has its top bit set.', mis: 'sign-magnitude' }, hex(v - 1, 2)]),
      explain: `${k} = «${bin(k, 8)}». Flip: «${bin(255 - k, 8)}». Add 1: «${bin(v, 8)}» = «${hex(v, 2)}».`,
      hints: [`Start from +${k} in 8 bits.`, 'Invert every bit, then add 1.'],
      steps: [`+${k} in binary: «${bin(k, 8)}».`, `Flip every bit: «${bin(255 - k, 8)}».`, `Add 1: «${bin(v, 8)}».`, `Group into hex: «${hex(v, 2)}». Check: 256 − ${k} = ${v} = «${hex(v, 2)}».`], strategy: 'twos' };
  } });

  def({ id: 'hexSigned', topic: 'c11', concept: 'c11.twos', level: 2, make(r) {
    const v = r.int(0x81, 0xFE);
    return { type: 'fill', q: `What is the value of «${hex(v, 2)}» when you interpret it as an **unsigned** decimal and as a **signed** (8-bit two's complement) decimal?`,
      blanks: [{ label: 'unsigned', num: v }, { label: 'signed', num: v - 256 }],
      explain: `Unsigned: «${bin(v, 8)}» = ${v}. Signed: the top bit is 1, so it is negative: ${v} − 256 = **${v - 256}**.`,
      hints: ['Unsigned: add the place values.', 'Signed: if the top bit is 1, subtract 256 (or flip, add 1 and negate).'],
      steps: [`Binary: «${bin(v, 8)}».`, `Unsigned value: ${v}.`, `Top bit is 1 → negative. Flip: «${bin(255 - v, 8)}», add 1: «${bin(256 - v, 8)}» = ${256 - v}.`, `So the signed value is −${256 - v}.`], strategy: 'msb' };
  } });

  def({ id: 'int8gt', topic: 'c11', concept: 'c11.signed', level: 2, mis: ['signed-as-unsigned'], make(r) {
    const K = r.pick([50, 64, 90, 100, 110]);
    const c = r.int(K + 1, 127);
    const neg1 = r.int(0x80, 0xFF), neg2 = r.int(0x90, 0xFF), small = r.int(1, K);
    return { type: 'mcq', q: `Assume all answer choices below are of type «int8_t». Which option has a value greater than ${K} (decimal)?`,
      options: opts(r, hex(c, 2), [{ t: hex(neg1, 2), why: `«${hex(neg1, 2)}» has its top bit set, so as an «int8_t» it is ${neg1 - 256}, not ${neg1}.`, mis: 'signed-as-unsigned' }, { t: hex(neg2, 2), why: `As a signed byte «${hex(neg2, 2)}» is ${neg2 - 256}.`, mis: 'signed-as-unsigned' }, { t: hex(small, 2), why: `«${hex(small, 2)}» is ${small}, not more than ${K}.` }, hex(0x80, 2)]),
      explain: `«${hex(c, 2)}» = ${c}, which is greater than ${K}. Any byte from «0x80» to «0xFF» is negative for a signed 8-bit type.`,
      hints: ['An «int8_t» holds −128 to 127.', 'If the first hex digit is 8 or more, the value is negative.'],
      steps: ['Check the top bit of each choice (first hex digit ≥ 8 means negative).', `Only «${hex(c, 2)}» is positive and above ${K}: ${c}.`], strategy: 'msb' };
  } });

  def({ id: 'uintNeg', topic: 'c11', concept: 'c11.signed', level: 2, mis: ['unsigned-negative'], make(r) {
    const k = r.int(1, 60);
    const wide = r.chance(0.3);
    const T = wide ? 'uint16_t' : 'uint8_t', M = wide ? 65536 : 256;
    return { type: 'mcq', q: `What is printed from the following code?\n~~~c\n${T} c = -${k};\nprintf("%d\\n", c);\n~~~`,
      options: opts(r, M - k, [{ t: -k, why: `An unsigned type cannot hold a negative number. −${k} wraps around to ${M} − ${k}.`, mis: 'unsigned-negative' }, { t: k, why: 'The sign is not simply dropped: the bit pattern of −' + k + ' is reinterpreted.', mis: 'unsigned-negative' }, { t: M - k - 1, why: 'Off by one: two\'s complement of −k is M − k, not M − k − 1.' }, -128]),
      explain: `−${k} in ${wide ? 16 : 8} bits is «${hex(M - k, wide ? 4 : 2)}». Stored in an unsigned ${T}, that pattern means ${M - k}. «%d» prints ${M - k}.`,
      hints: ['What bit pattern does −' + k + ' have?', 'Read that same pattern as an unsigned number.'],
      steps: [`Two\'s complement of −${k}: ${M} − ${k} = ${M - k} = «${hex(M - k, wide ? 4 : 2)}».`, `${T} keeps the bits and reads them as unsigned: ${M - k}.`, `The value is promoted to int for printf, so «%d» prints ${M - k}.`], strategy: 'msb' };
  } });

  def({ id: 'whichNeg', topic: 'c11', concept: 'c11.signed', level: 1, mis: ['signed-as-unsigned'], make(r) {
    const neg = r.int(0x80, 0xFF);
    const pos = r.sample([0x01, 0x40, 0x7F, 0x7E, 0x3C, 0x55, 0x10, 0x6A], 3);
    return { type: 'mcq', q: 'Which of these 8-bit values represents a negative number when interpreted as signed two\'s complement?',
      options: opts(r, hex(neg, 2), pos.map((p) => ({ t: hex(p, 2), why: `«${hex(p, 2)}» = «${bin(p, 8)}»: the top bit is 0, so it is positive.`, mis: 'signed-as-unsigned' }))),
      explain: `«${hex(neg, 2)}» = «${bin(neg, 8)}»: the most significant bit is 1, so it is negative (${neg - 256}).`,
      hints: ['Look only at the most significant bit.', 'First hex digit 8–F means the top bit is 1.'], steps: ['Write each value in binary.', 'The one whose leftmost bit is 1 is negative.'], strategy: 'msb' };
  } });

  def({ id: 'ranges', topic: 'c11', concept: 'c11.signed', level: 2, mis: ['range-bits'], make(r) {
    const T = [
      { t: 'char', lo: '-2' + sup(7), hi: '2' + sup(7) + '-1' },
      { t: 'short', lo: '-2' + sup(15), hi: '2' + sup(15) + '-1' },
      { t: 'int', lo: '-2' + sup(31), hi: '2' + sup(31) + '-1' },
      { t: 'uint8_t', lo: '0', hi: '2' + sup(8) + '-1' },
      { t: 'unsigned short', lo: '0', hi: '2' + sup(16) + '-1' },
      { t: 'long', lo: '-2' + sup(63), hi: '2' + sup(63) + '-1' }
    ];
    const ok = r.pick(T);
    const bad = [
      { t: `-2${sup(32)} to 2${sup(32)}-1 → int`, why: 'An int has 32 bits, but one is the sign bit, so the limits are ±2³¹.', mis: 'range-bits' },
      { t: `-2${sup(7)} to 2${sup(7)}-1 → uint8_t`, why: 'uint8_t is unsigned: 0 to 2⁸−1 (255).', mis: 'range-bits' },
      { t: `-2${sup(32)} to 2${sup(32)}-1 → long`, why: 'long is 8 bytes on our machine: ±2⁶³.', mis: 'range-bits' },
      { t: `-2${sup(16)} to 2${sup(16)}-1 → short`, why: 'short is 16 bits including the sign bit: ±2¹⁵.', mis: 'range-bits' },
      { t: `0 to 2${sup(32)}-1 → char`, why: 'char is 1 byte.', mis: 'range-bits' }
    ];
    return { type: 'mcq', q: 'Which of the following ranges is correct for the given data type? (Assume the same sizes as our container: char 1, short 2, int 4, long 8 bytes.)',
      options: opts(r, `${ok.lo} to ${ok.hi} → ${ok.t}`, r.shuffle(bad)),
      explain: `${ok.t} is correct. An n-bit signed type covers −2ⁿ⁻¹ to 2ⁿ⁻¹−1; an unsigned one covers 0 to 2ⁿ−1.`,
      hints: ['Convert bytes to bits first (×8).', 'Signed types spend one bit on the sign.'], steps: ['char 8 bits, short 16, int 32, long 64.', 'Signed: −2ⁿ⁻¹ … 2ⁿ⁻¹−1. Unsigned: 0 … 2ⁿ−1.', `Only the ${ok.t} line follows the rule.`], strategy: 'sizeof' };
  } });

  def({ id: 'endianByte', topic: 'c11', concept: 'c11.endian', level: 2, mis: ['big-endian'], make(r) {
    const bytes = r.sample([0x12, 0x34, 0x56, 0x78, 0x9A, 0xBC, 0xDE, 0xF0, 0x2A, 0x4C, 0x6E, 0x81], 4);
    const x = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');
    const k = r.int(0, 3);
    const le = bytes[3 - k], be = bytes[k];
    const expr = k === 0 ? '*ptr' : r.pick([`ptr[${k}]`, `*(ptr + ${k})`]);
    return { type: 'mcq', q: `Given the code below (running on our x86-64 machine), what is the value of «${expr}»?\n~~~c\nint x = 0x${x};\nuint8_t* ptr = (uint8_t*)&x;\n~~~`,
      options: opts(r, hex(le, 2), [{ t: hex(be, 2), why: 'That reads memory as big-endian. x86-64 is little-endian: the least significant byte is at the lowest address.', mis: 'big-endian' }, ...bytes.filter((b) => b !== le && b !== be).map((b) => ({ t: hex(b, 2), why: 'Count bytes from the lowest address; the lowest address holds the last two hex digits.' }))]),
      explain: `Little-endian memory, lowest address first: ${[...bytes].reverse().map((b) => '«' + hex(b, 2) + '»').join(' ')}. Index ${k} is «${hex(le, 2)}».`,
      hints: ['Which byte of 0x' + x + ' is the least significant?', 'On little-endian machines that byte sits at the lowest address (index 0).'],
      steps: [`Split x into bytes: ${bytes.map((b) => hex(b, 2)).join(' ')} (most → least significant).`, `Little-endian stores them reversed: ${[...bytes].reverse().map((b) => hex(b, 2)).join(' ')}.`, `«ptr» points to index 0, so «${expr}» is index ${k}: «${hex(le, 2)}».`], strategy: 'endian' };
  } });

  def({ id: 'cmpSignedUnsigned', topic: 'c11', concept: 'c11.signed', level: 3, mis: ['signed-unsigned-compare'], make(r) {
    const k = r.int(1, 9), m = r.int(2, 50), mixed = r.chance(0.75);
    const ok = mixed ? 'not less' : 'less';
    return { type: 'mcq', q: `What is printed by the following code?\n~~~c\nint s = -${k};\n${mixed ? 'unsigned int' : 'int'} u = ${m};\nif (s < u)\n    printf("less\\n");\nelse\n    printf("not less\\n");\n~~~`,
      options: [{ t: 'less', ok: ok === 'less', why: mixed ? 'When int meets unsigned int, the int is converted to unsigned: −' + k + ' becomes a huge number (2³² − ' + k + ').' : '', mis: mixed ? 'signed-unsigned-compare' : '' }, { t: 'not less', ok: ok === 'not less', why: mixed ? '' : 'Both are signed ints, so −' + k + ' < ' + m + ' is true.' }, { t: 'The code will not compile.', ok: false, why: 'Mixing signed and unsigned is legal C; at most -Wextra gives a warning.' }, { t: 'You cannot determine what will be output.', ok: false, why: 'The conversion rules are fully defined.' }],
      explain: mixed ? `In «s < u» the int is converted to unsigned int. −${k} becomes ${4294967296 - k}, which is not less than ${m}, so it prints «not less».` : `Both operands are signed ints, so the comparison is ordinary: −${k} < ${m}, prints «less».`,
      hints: ['What type does C use when an int is compared with an unsigned int?', 'What does −' + k + ' look like as a 32-bit unsigned number?'],
      steps: mixed ? ['Usual arithmetic conversions: int + unsigned int → both unsigned.', `−${k} as unsigned 32-bit = 2³² − ${k} = ${4294967296 - k}.`, `${4294967296 - k} < ${m} is false → «not less».`] : ['Both are int: no conversion.', `−${k} < ${m} is true → «less».`], strategy: 'msb' };
  } });

  // ================= BITWISE (c12) =================
  def({ id: 'bitop', topic: 'c12', concept: 'c12.ops', level: 1, mis: ['xor-or'], make(r) {
    const a = r.int(0x11, 0xEE), b = r.pick([0x0F, 0xF0, 0x3C, 0x55, 0xAA, r.int(0x11, 0xEE)]);
    const op = r.pick(['&', '|', '^']);
    const f = { '&': (x, y) => x & y, '|': (x, y) => x | y, '^': (x, y) => x ^ y };
    const res = f[op](a, b);
    const others = ['&', '|', '^'].filter((o) => o !== op).map((o) => ({ t: hex(f[o](a, b), 2), why: `That is «${o}», not «${op}». ${op === '^' ? 'XOR gives 1 only where the bits differ.' : op === '&' ? 'AND keeps a 1 only where both bits are 1.' : 'OR gives 1 where either bit is 1.'}`, mis: op === '^' ? 'xor-or' : 'bit-op' }));
    return { type: 'mcq', q: `What is the value of «${hex(a, 2)} ${op} ${hex(b, 2)}»?`,
      options: opts(r, hex(res, 2), [...others, { t: hex((a + b) & 0xFF, 2), why: 'Bitwise operators work bit by bit with no carries; this is addition.' }, hex(~res & 0xFF, 2)]),
      explain: `«${bin(a, 8)}» ${op} «${bin(b, 8)}» = «${bin(res, 8)}» = «${hex(res, 2)}».`,
      hints: ['Write both values in binary and line them up.', op === '^' ? 'XOR: 1 when the two bits are different.' : op === '&' ? 'AND: 1 only when both bits are 1.' : 'OR: 1 when at least one bit is 1.'],
      steps: [`«${hex(a, 2)}» = «${bin(a, 8)}»`, `«${hex(b, 2)}» = «${bin(b, 8)}»`, `Apply «${op}» column by column: «${bin(res, 8)}».`, `Back to hex: «${hex(res, 2)}».`], strategy: 'bitwise' };
  } });

  def({ id: 'shift', topic: 'c12', concept: 'c12.shift', level: 1, mis: ['unsigned-arith-shift', 'shift-direction'], make(r) {
    const a = r.int(0x81, 0xFE), s = r.int(1, 3);
    const res = a >> s;
    const arith = ((a >> s) | (0xFF << (8 - s))) & 0xFF;
    return { type: 'mcq', q: `What is the value of «b» after the code below runs?\n~~~c\nuint8_t a = ${hex(a, 2)};\nuint8_t b = a >> ${s};\n~~~`,
      options: opts(r, hex(res, 2), [{ t: hex(arith, 2), why: 'That fills with 1s (an arithmetic shift). «a» is unsigned, so a right shift fills with 0s.', mis: 'unsigned-arith-shift' }, { t: hex((a << s) & 0xFF, 2), why: '«>>» shifts right (toward the least significant bit).', mis: 'shift-direction' }, { t: hex(a >> (s + 1), 2), why: 'Shifted one place too far.' }, hex(res + 1, 2)]),
      explain: `«${bin(a, 8)}» shifted right ${s}: «${bin(res, 8)}» = «${hex(res, 2)}». Unsigned values get 0s on the left.`,
      hints: ['Write the value in binary.', 'Unsigned right shift: move bits right, fill the left with 0.'],
      steps: [`«${hex(a, 2)}» = «${bin(a, 8)}».`, `Move every bit ${s} place${s > 1 ? 's' : ''} right, dropping ${s} bit${s > 1 ? 's' : ''} on the right.`, `Fill with 0: «${bin(res, 8)}» = «${hex(res, 2)}».`], strategy: 'shift' };
  } });

  def({ id: 'shiftNeg', topic: 'c12', concept: 'c12.shift', level: 2, mis: ['unsigned-arith-shift'], make(r) {
    const k = r.int(10, 100), s = r.int(2, 4), v = 256 - k;
    const res = v >> s, arith = ((v >> s) | (0xFF << (8 - s))) & 0xFF;
    return { type: 'mcq', q: `What is stored in «n» after the following code runs?\n~~~c\nuint8_t n = -${k};\nn = n >> ${s};\n~~~`,
      options: opts(r, hex(res, 2), [{ t: hex(arith, 2), why: '«n» is unsigned, so the shift fills with 0s even though it was assigned a negative number.', mis: 'unsigned-arith-shift' }, { t: hex(v, 2), why: 'That is −' + k + ' before the shift.' }, { t: hex(k >> s, 2), why: 'Start from the bit pattern of −' + k + ', not +' + k + '.', mis: 'unsigned-negative' }, hex((v << s) & 0xFF, 2)]),
      explain: `−${k} as a byte is «${hex(v, 2)}» = «${bin(v, 8)}». Unsigned shift right ${s}: «${bin(res, 8)}» = «${hex(res, 2)}».`,
      hints: ['First find the 8-bit pattern of −' + k + '.', 'uint8_t is unsigned: logical shift.'],
      steps: [`${k} = «${bin(k, 8)}»; flip and add 1 → «${bin(v, 8)}» («${hex(v, 2)}»).`, `Shift right ${s}, filling with 0: «${bin(res, 8)}».`, `Answer: «${hex(res, 2)}».`], strategy: 'shift' };
  } });

  def({ id: 'setClear', topic: 'c12', concept: 'c12.mask', level: 2, mis: ['tilde-caret', 'mask-and', 'bit-numbering'], make(r) {
    const k = r.int(1, 6), act = r.pick(['clear', 'set', 'toggle']);
    const right = { clear: `flags = flags & ~(1<<${k})`, set: `flags = flags | (1<<${k})`, toggle: `flags = flags ^ (1<<${k})` }[act];
    const wrong = [
      { t: `flags = flags & ^(1<<${k})`, why: '«^» is XOR, a binary operator; the bitwise NOT is «~».', mis: 'tilde-caret' },
      { t: `flags = flags & (1<<${k})`, why: 'ANDing with the mask keeps only bit ' + k + ' and clears every other bit.', mis: 'mask-and' },
      { t: act === 'clear' ? `flags = flags & ~(1<<${k + 1})` : act === 'set' ? `flags = flags | (1<<${k + 1})` : `flags = flags ^ (1<<${k + 1})`, why: 'Bits are counted from 0, so bit ' + k + ' is «1<<' + k + '».', mis: 'bit-numbering' },
      { t: `flags = flags | ~(1<<${k})`, why: 'OR with a mask of almost all 1s sets nearly every bit.', mis: 'mask-and' },
      { t: `flags = flags & ~(1<<${k})`, why: 'That clears the bit.' },
      { t: `flags = flags | (1<<${k})`, why: 'That sets the bit.' }
    ].filter((w) => w.t !== right);
    return { type: 'mcq', code: true, q: `Suppose you have a variable declared as «uint8_t flags» and you want to **${act}** bit ${k}. Bit 0 is the least significant bit and bit 7 the most significant. Which line does it?`,
      options: opts(r, right, r.shuffle(wrong).slice(0, 5), true),
      explain: `Build the mask «1<<${k}» = «${bin(1 << k, 8)}». ${act === 'clear' ? 'Invert it with «~» and AND: every other bit is kept, bit ' + k + ' becomes 0.' : act === 'set' ? 'OR with it: bit ' + k + ' becomes 1, others unchanged.' : 'XOR with it: bit ' + k + ' flips, others unchanged.'}`,
      hints: ['Start with a mask that has a 1 only at bit ' + k + '.', 'Set → |, clear → & ~, toggle → ^.'], steps: [`Mask: «1<<${k}» = «${bin(1 << k, 8)}».`, act === 'clear' ? `«~(1<<${k})» = «${bin(~(1 << k) & 0xFF, 8)}».` : 'Use the mask as-is.', `Answer: «${right}».`], strategy: 'mask' };
  } });

  def({ id: 'int8shift', topic: 'c12', concept: 'c12.shift', level: 3, mis: ['int8-overflow'], make(r) {
    const x = r.int(0x21, 0x7E), m1 = r.pick([0xF0, 0x0F, 0x3C]), m2 = r.pick([0xF0, 0x0F, 0xC3]);
    const y = toSigned(x << 2, 8);
    const eq = (y >> 2) === x;
    const andRes = toSigned(x & m1, 8), orRes = toSigned(x | m2, 8);
    const res = eq ? andRes : orRes, other = eq ? orRes : andRes;
    return { type: 'mcq', q: `What does the following function print?\n~~~c\nvoid function()\n{\n    int8_t x = ${hex(x, 2)}; // ${bin(x, 8)}\n    int8_t y = x << 2;\n    if ( (y >> 2) == x )\n    {\n        x = x & ${hex(m1, 2)};\n    }\n    else\n    {\n        x = x | ${hex(m2, 2)};\n    }\n    printf("%d\\n", x);\n}\n~~~`,
      options: opts(r, res, [{ t: other, why: 'Check the if: shifting left 2 inside an int8_t loses the top bits, so «y >> 2» may not equal x.', mis: 'int8-overflow' }, { t: toUnsigned(res, 8), why: '«x» is a signed int8_t; «%d» prints it as a signed value.', mis: 'signed-as-unsigned' }, { t: x, why: 'One of the branches always changes x.' }, toUnsigned(other, 8)]),
      explain: `«x << 2» = ${x << 2} = «${hex(x << 2, 3)}». Stored in an int8_t only the low byte survives: «${hex((x << 2) & 0xFF, 2)}» = ${y}. «y >> 2» = ${y >> 2} (sign bit copied), which ${eq ? 'equals' : 'does not equal'} ${x}. So the ${eq ? 'if' : 'else'} branch runs: result «${bin(toUnsigned(res, 8), 8)}» = **${res}**.`,
      hints: ['An int8_t keeps only 8 bits after the shift.', 'Right-shifting a negative signed value copies the sign bit.', 'Print with %d as a signed number.'],
      steps: [`x = ${x} = «${bin(x, 8)}».`, `x << 2 = «${bin((x << 2) & 0xFF, 8)}» in 8 bits → y = ${y}.`, `y >> 2 = ${y >> 2} (arithmetic shift).`, `${y >> 2} ${eq ? '==' : '!='} ${x} → ${eq ? `x & ${hex(m1, 2)}` : `x | ${hex(m2, 2)}`} = «${hex(toUnsigned(res, 8), 2)}».`, `As a signed byte that is ${res}.`], strategy: 'shift' };
  } });

  def({ id: 'notVsBang', topic: 'c12', concept: 'c12.ops', level: 2, mis: ['tilde-negates'], make(r) {
    const v = r.pick([0, 1, 5, 7, 12, 42, 100]);
    const ok = `${v ? 0 : 1} ${-(v + 1)}`;
    return { type: 'mcq', q: `What does this print?\n~~~c\nint x = ${v};\nprintf("%d %d\\n", !x, ~x);\n~~~`,
      options: opts(r, ok, [{ t: `${v ? 0 : 1} ${-v}`, why: '«~» flips every bit; in two\'s complement ~x equals −x − 1, not −x.', mis: 'tilde-negates' }, { t: `${-(v + 1)} ${v ? 0 : 1}`, why: 'The two operators were swapped: «!» is logical NOT (gives 0 or 1).', mis: 'tilde-negates' }, { t: `${v ? 0 : 1} ${(~v) & 0xFF}`, why: 'An int is 32 bits and signed; %d prints a negative number.' }, `${v ? 1 : 0} ${-(v + 1)}`]),
      explain: `«!x» is logical NOT: ${v ? 'x is non-zero, so 0' : 'x is 0, so 1'}. «~x» flips all 32 bits: ~${v} = −${v} − 1 = ${-(v + 1)}. «~» is always reversible (~~x == x); «!» is not.`,
      hints: ['! returns only 0 or 1.', '~x = −x − 1 for two\'s complement ints.'], steps: [`!${v} = ${v ? 0 : 1}.`, `~${v} = ${-(v + 1)}.`], strategy: 'bitwise' };
  } });

  // ================= POINTERS & ARRAYS (c5) =================
  def({ id: 'ptrArith', topic: 'c5', concept: 'c5.arith', level: 1, mis: ['ptr-changes-array'], make(r) {
    const n = r.int(4, 5), nums = r.sample([10, 20, 30, 40, 50, 60, 15, 25, 35, 45, 7, 8], n);
    const mode = r.pick(['inc', 'add']);
    const k = mode === 'inc' ? r.int(1, 2) : r.int(1, n - 1);
    const code = mode === 'inc' ? Array(k).fill('    p++;').join('\n') : `    p += ${k};`;
    return { type: 'mcq', q: `What is printed by the following code?\n~~~c\nint main()\n{\n    int nums[] = {${nums.join(', ')}};\n    int* p = nums;\n${code}\n    printf("%d %d\\n", *p, nums[0]);\n    return 0;\n}\n~~~`,
      options: opts(r, `${nums[k]} ${nums[0]}`, [{ t: `${nums[k]} ${nums[k]}`, why: 'Moving «p» does not change the array; nums[0] is still ' + nums[0] + '.', mis: 'ptr-changes-array' }, { t: `${nums[0]} ${nums[0]}`, why: '«p» moved ' + k + ' element' + (k > 1 ? 's' : '') + ' forward before printing.', mis: 'ptr-arith-bytes' }, { t: 'This code will not compile.', why: 'Pointer arithmetic on an int* is legal C.' }, `${nums[Math.min(k + 1, n - 1)]} ${nums[0]}`]),
      explain: `«p» starts at nums[0]. Each step moves one int (4 bytes), so after ${k} step${k > 1 ? 's' : ''} «*p» is nums[${k}] = ${nums[k]}. The array itself is unchanged, so nums[0] is ${nums[0]}.`,
      hints: ['p = nums means p points at nums[0].', 'p + 1 moves one element, not one byte.'], steps: ['p → nums[0].', `After the update p → nums[${k}].`, `*p = ${nums[k]}, nums[0] = ${nums[0]}.`], strategy: 'ptrtrace' };
  } });

  def({ id: 'arrNoBracket', topic: 'c5', concept: 'c5.arith', level: 1, mis: ['ptr-arith-bytes', 'missing-deref'], make(r) {
    const T = r.pick([['int', 4], ['double', 8], ['short', 2]]), i = r.int(2, 6);
    return { type: 'mcq', code: true, q: `You have an array of 10 «${T[0]}»s called «array» and want the value at index ${i}, without using array brackets. Which line does it?`,
      options: opts(r, `${T[0]} x = *(array + ${i});`, [{ t: `${T[0]} x = *(array + ${i * T[1]});`, why: 'Pointer arithmetic already scales by the element size; you add the index, not the byte count.', mis: 'ptr-arith-bytes' }, { t: `${T[0]} x = (array + ${i});`, why: 'Without «*» you get the address of the element, not its value.', mis: 'missing-deref' }, { t: `${T[0]} x = *(array + ${i - 1});`, why: 'Indexes start at 0, so index ' + i + ' is array + ' + i + '.', mis: 'off-by-one' }, { t: `${T[0]} x = *array + ${i};`, why: '«*array + i» reads array[0] and adds ' + i + '. The parentheses matter.' }], true),
      explain: `«array[${i}]» is defined as «*(array + ${i})». The compiler multiplies ${i} by sizeof(${T[0]}) = ${T[1]} for you.`,
      hints: ['arr[i] is the same as *(arr + i).'], steps: ['The array name is the address of element 0.', `Add the index: «array + ${i}».`, `Dereference: «*(array + ${i})».`], strategy: 'ptrtrace' };
  } });

  // ================= ADVANCED POINTERS (c13) =================
  def({ id: 'castWrite', topic: 'c13', concept: 'c13.cast', level: 3, mis: ['big-endian', 'ptr-arith-bytes'], make(r) {
    const size = r.pick([2, 2, 1, 4]);
    const T = { 1: 'int8_t', 2: 'int16_t', 4: 'int32_t' }[size];
    const steps = 8 / size;
    const k = r.int(1, Math.min(steps - 1, 3));
    const digits = '0123456789ABCDEF';
    let xs = ''; for (let i = 0; i < 16; i++) xs += digits[r.int(i === 0 ? 1 : 0, 15)];
    let val = ''; for (let i = 0; i < size * 2; i++) val += r.pick(['8', '9', 'A', 'B', 'C', '7', '5']);
    const X = BigInt('0x' + xs), V = BigInt('0x' + val);
    const rep = (byteOff) => { const sh = BigInt(byteOff * 8), mask = ((1n << BigInt(size * 8)) - 1n) << sh; return (X & ~mask) | (V << sh); };
    const fmt = (b) => '0x' + b.toString(16).toUpperCase();
    const good = fmt(rep(k * size));
    const bigEnd = fmt(rep(8 - (k + 1) * size));
    const byteStep = size > 1 ? fmt(rep(k)) : fmt(rep(k + 1));
    const ptrIncLine = k === 1 ? '    ptr++;' : `    ptr += ${k};`;
    return { type: 'mcq', q: `What does the following code output when run on rlogin (x86-64)?\n~~~c\nvoid function()\n{\n    int64_t x = 0x${xs};\n    ${T}* ptr = (${T}*) &x;\n${ptrIncLine}\n    *ptr = 0x${val};\n    printf("0x%lX\\n", x);\n}\n~~~`,
      options: opts(r, good, [{ t: bigEnd, why: 'That counts from the most significant end (big-endian). x86-64 is little-endian.', mis: 'big-endian' }, { t: byteStep, why: `«ptr» is a ${T}*, so each step moves ${size} byte${size > 1 ? 's' : ''}, not 1.`, mis: 'ptr-arith-bytes' }, { t: '0x' + val, why: 'Only part of x is overwritten; the rest of its bytes stay.', mis: 'missing-deref' }, fmt(rep(0))]),
      explain: `In memory (lowest address first) x's bytes are the hex pairs from the right end. «ptr» moves ${k} × ${size} = ${k * size} bytes, so it overwrites bytes ${k * size}–${k * size + size - 1} counting from the least significant byte. Result: «${good}».`,
      hints: ['Draw the 8 bytes of x, least significant byte first.', `A ${T}* covers ${size} byte${size > 1 ? 's' : ''} and moves that many per step.`],
      steps: [`x = 0x${xs}; little-endian byte order (low address first): ${xs.match(/../g).reverse().join(' ')}.`, `ptr starts at byte 0 and moves ${k * size} bytes.`, `Write 0x${val} there (also little-endian inside the ${size}-byte slot).`, `Read x back: «${good}».`], strategy: 'endian' };
  } });

  // ================= C BASICS (c1) =================
  const SZ = { char: 1, short: 2, int: 4, long: 8, float: 4, double: 8, 'char*': 8, 'int*': 8 };
  def({ id: 'sizeofSum', topic: 'c1', concept: 'c1.types', level: 1, mis: ['sizes-32bit'], make(r) {
    const loop = r.chance(0.4);
    const ts = r.sample(['char', 'short', 'int', 'long', 'double', 'char*', 'int*', 'float'], loop ? 2 : 3);
    const sum = ts.reduce((a, t) => a + SZ[t], 0);
    const small = ts.reduce((a, t) => a + (t.endsWith('*') || t === 'long' ? 4 : SZ[t]), 0);
    if (loop) {
      return { type: 'mcq', q: `How many times does the following loop print "hi"? (Our 64-bit container.)\n~~~c\nfor (int i = 0; i < (sizeof(${ts[0]}) + sizeof(${ts[1]})); i++)\n{\n    printf("hi\\n");\n}\n~~~`,
        options: opts(r, sum, [{ t: small, why: 'On our 64-bit machine pointers and long are 8 bytes, not 4.', mis: 'sizes-32bit' }, { t: sum * 8, why: 'sizeof counts bytes, not bits.', mis: 'bits-vs-bytes' }, { t: sum + 1, why: '«i < n» runs n times, from 0 to n−1.' }, 2]),
        explain: `sizeof(${ts[0]}) = ${SZ[ts[0]]}, sizeof(${ts[1]}) = ${SZ[ts[1]]}. The loop runs ${sum} times.`,
        hints: ['Sizes on our machine: char 1, short 2, int 4, float 4, long 8, double 8, any pointer 8.'], steps: [`${SZ[ts[0]]} + ${SZ[ts[1]]} = ${sum}.`, `i goes 0…${sum - 1}: ${sum} prints.`], strategy: 'sizeof' };
    }
    const names = ['a', 'b', 'c'];
    const init = { char: "'z'", short: '7', int: '3', long: '100L', double: '2.5', float: '1.5f', 'char*': '"hi"', 'int*': 'NULL' };
    return { type: 'mcq', q: `What is displayed by this code? Assume our Docker container (64-bit).\n~~~c\nint main()\n{\n${ts.map((t, i) => `    ${t} ${names[i]} = ${init[t]};`).join('\n')}\n    int total = ${ts.map((t, i) => `sizeof(${names[i]})`).join(' + ')};\n    printf("Total bytes: %d\\n", total);\n    return 0;\n}\n~~~`,
      options: opts(r, `Total bytes: ${sum}`, [{ t: `Total bytes: ${small}`, why: 'long and pointers are 8 bytes on our 64-bit machine.', mis: 'sizes-32bit' }, { t: `Total bytes: ${sum * 8}`, why: 'sizeof gives bytes, not bits.', mis: 'bits-vs-bytes' }, { t: 'Total bytes: 3', why: 'sizeof measures the size of the type, not the number of variables.' }, `Total bytes: ${sum + 4}`]),
      explain: ts.map((t) => `sizeof(${t}) = ${SZ[t]}`).join(', ') + `. Total ${sum}.`,
      hints: ['Write the size of each type, then add.'], steps: ts.map((t) => `${t}: ${SZ[t]} byte${SZ[t] > 1 ? 's' : ''}`).concat([`Sum = ${sum}.`]), strategy: 'sizeof' };
  } });

  def({ id: 'validIdent', topic: 'c9', concept: 'c9.names', level: 1, mis: ['ident-rules'], make(r) {
    const valid = ['dave', '_dave', 's3nger', 'total_2', '_count', 'myVar', 'x1', 'MAX_LEN'];
    const invalid = [['3dave', 'starts with a digit'], ['d&ve', 'contains «&»'], ['senger!', 'contains «!»'], ['my-var', 'contains «-» (minus)'], ['int', 'is a reserved keyword'], ['2nd_place', 'starts with a digit'], ['first name', 'contains a space'], ['return', 'is a keyword']];
    const askValid = r.chance(0.5);
    if (askValid) {
      const ok = r.pick(valid), bad = r.sample(invalid, 3);
      return { type: 'mcq', q: 'Which of these is a valid C identifier?', options: opts(r, ok, bad.map(([t, why]) => ({ t, why: '«' + t + '» ' + why + '.', mis: 'ident-rules' })), true),
        explain: `«${ok}» uses only letters, digits and underscores and does not start with a digit. Identifiers may start with a letter or an underscore.`,
        hints: ['Allowed: letters, digits, underscore. First character: not a digit. Not a keyword.'], steps: ['Check the first character.', 'Check every other character.', 'Check it is not a keyword.'], strategy: 'scope' };
    }
    const [bt, bw] = r.pick(invalid), oks = r.sample(valid, 3);
    return { type: 'mcq', q: 'Which of these is **not** a valid C identifier?', options: opts(r, bt, oks.map((t) => ({ t, why: '«' + t + '» is valid: letters, digits, underscores, not starting with a digit.', mis: 'ident-rules' })), true),
      explain: `«${bt}» ${bw}.`, hints: ['Look for a leading digit, a symbol other than _, a space or a keyword.'], steps: ['Apply the three rules to each name.', `«${bt}» ${bw}.`], strategy: 'scope' };
  } });

  // ================= I/O (c3) =================
  def({ id: 'fmtSpec', topic: 'c3', concept: 'c3.format', level: 1, mis: ['scanf-f-double', 'format-mismatch'], make(r) {
    const cases = [
      { q: 'print an «int»', ok: '%d', bad: [['%f', 'is for floating point'], ['%c', 'is one character'], ['%s', 'is a string']] },
      { q: 'print a «char»', ok: '%c', bad: [['%s', 'prints a string (char*), not one char'], ['%d', 'prints its numeric code'], ['%ch', 'is not a specifier']] },
      { q: 'print a string stored in «char name[30]»', ok: '%s', bad: [['%c', 'prints only one character'], ['%d', 'prints an int'], ['%str', 'is not a specifier']] },
      { q: 'read a «double» with «scanf»', ok: '%lf', bad: [['%f', 'reads a float; scanf needs %lf for a double'], ['%d', 'reads an int'], ['%.2f', 'precision is not allowed in scanf']], mis: 'scanf-f-double' },
      { q: 'print a «long»', ok: '%ld', bad: [['%d', 'is for int; long needs the l modifier'], ['%lf', 'is a double'], ['%l', 'is incomplete']] },
      { q: 'print a «double» with exactly 2 digits after the decimal point', ok: '%.2f', bad: [['%2f', 'sets a minimum width of 2, not the precision'], ['%f2', 'is not valid'], ['%2.f', 'prints no decimals']] },
      { q: 'print an «int» right-aligned in a field 10 characters wide', ok: '%10d', bad: [['%.10d', 'sets precision (minimum digits), not width'], ['%d10', 'prints the number then "10"'], ['%10f', 'is for floating point']] },
      { q: 'print the value of «strlen(s)» (a «size_t»/unsigned long)', ok: '%lu', bad: [['%d', 'is a signed int'], ['%ld', 'is signed long; %lu matches unsigned long'], ['%u', 'is unsigned int (4 bytes)']] }
    ];
    const c = r.pick(cases);
    return { type: 'mcq', code: true, q: `Which format specifier do you use to ${c.q}?`,
      options: opts(r, c.ok, c.bad.map(([t, w]) => ({ t, why: '«' + t + '» ' + w + '.', mis: c.mis || 'format-mismatch' })), true),
      explain: `«${c.ok}». The specifier must match the type of the value.`, hints: ['d=int, c=char, s=string, f=floating point, l=long modifier, .N=precision.'], steps: ['Identify the type.', 'Pick the matching letter and any modifier.'], strategy: 'readdecl' };
  } });

  // ================= LINUX (b1-b3) =================
  def({ id: 'chmodNum', topic: 'b2', concept: 'b2.octal', level: 1, mis: ['perm-octal'], make(r) {
    const tri = ['---', 'r--', 'r-x', 'rw-', 'rwx', 'r-x', 'rw-'];
    const val = { '---': 0, 'r--': 4, 'r-x': 5, 'rw-': 6, 'rwx': 7, '-wx': 3, '--x': 1, '-w-': 2 };
    const u = r.pick(['rwx', 'rw-', 'rwx', 'r-x']), g = r.pick(tri), o = r.pick(['---', 'r--', '---', 'r-x']);
    const num = `${val[u]}${val[g]}${val[o]}`;
    if (r.chance(0.5)) {
      return { type: 'text', q: `A file's long listing shows «-${u}${g}${o}». What three-digit number would you give «chmod» to set exactly these permissions?`, accept: [num], norm: 'tight',
        explain: `r=4, w=2, x=1. User ${u} = ${val[u]}, group ${g} = ${val[g]}, other ${o} = ${val[o]} → «chmod ${num}».`, answerText: num,
        hints: ['Split into three groups of three: user, group, other.', 'r=4, w=2, x=1; add within each group.'], steps: [`user «${u}» = ${val[u]}`, `group «${g}» = ${val[g]}`, `other «${o}» = ${val[o]}`, `→ ${num}`], strategy: 'perm' };
    }
    const wrong = [`-${o}${g}${u}`, `-${g}${u}${o}`, `-rwxrwxrwx`, `-${u}${u}${o}`].filter((x) => x !== `-${u}${g}${o}`);
    return { type: 'mcq', code: true, q: `After running «chmod ${num} report.txt», what does the permission part of «ls -l» show?`,
      options: opts(r, `-${u}${g}${o}`, wrong.map((t) => ({ t, why: 'The digits are user, group, other in that order; r=4, w=2, x=1.', mis: 'perm-octal' })), true),
      explain: `${num[0]} = ${u}, ${num[1]} = ${g}, ${num[2]} = ${o}.`, hints: ['First digit is the user (owner).'], steps: num.split('').map((d, i) => `${['user', 'group', 'other'][i]}: ${d} = ${[u, g, o][i]}`), strategy: 'perm' };
  } });

  def({ id: 'chmodWho', topic: 'b2', concept: 'b2.symbolic', level: 2, mis: ['chmod-names', 'perm-class'], make(r) {
    const owner = r.pick(['jsmith', 'mcao', 'tlee', 'rpatel']), grp = r.pick(['Faculty', 'cs2505', 'staff']);
    const f = r.pick(['grades.csv', 'notes.txt', 'run.sh', 'data.bin']);
    const sc = r.pick([
      { need: 'members of the group also need to **write** the file', ok: `chmod g+w ${f}`, start: '-rw-r-----' },
      { need: 'everyone else (not the owner, not the group) needs to **read** the file', ok: `chmod o+r ${f}`, start: '-rw-r-----' },
      { need: 'the owner needs to **execute** it as a script', ok: `chmod u+x ${f}`, start: '-rw-r--r--' },
      { need: 'group members must **read and write** it', ok: `chmod g+rw ${f}`, start: '-rw-------' }
    ]);
    const other = r.pick(['klee', 'umair', 'jvance']);
    return { type: 'mcq', code: true, q: `The long listing for «${f}» is:\n~~~text\n${sc.start} 1 ${owner} ${grp} 240 Sep 20 09:15 ${f}\n~~~\n«${owner}» owns this file and «${other}» is in the group «${grp}». Now ${sc.need}. What single command grants this?`,
      options: opts(r, sc.ok, [{ t: `chmod ${owner},${other}+${sc.ok.split('+')[1]}`, why: 'chmod uses the classes u, g, o, a, not user names.', mis: 'chmod-names' }, { t: sc.ok.replace(/chmod (\w)/, (m, c) => 'chmod ' + (c === 'g' ? 'u' : c === 'u' ? 'o' : 'g')), why: 'Wrong class: u = owner, g = group, o = everybody else.', mis: 'perm-class' }, { t: sc.ok.replace('+', '-'), why: '«-» removes a permission; «+» adds it.' }, { t: `chmod ${other}+${sc.ok.split('+')[1].split(' ')[0]} ${f}`, why: 'User names are not valid in chmod\'s symbolic mode.', mis: 'chmod-names' }], true),
      explain: `«${sc.ok}»: the class letter (u/g/o/a), «+», then the permissions.`, hints: ['Who needs it: the owner (u), the group (g) or others (o)?'], steps: ['Pick the class.', 'Use + to add.', 'List the letters r, w, x needed.'], strategy: 'perm' };
  } });

  def({ id: 'glob', topic: 'b1', concept: 'b1.wildcards', level: 1, mis: ['glob-prefix'], make(r) {
    const key = r.pick(['log', 'temp', 'data', 'test', 'draft']);
    const files = r.shuffle([`readme.md`, `${key}_final.txt`, `${key}ging.c`, `b${key}.txt`, `notes.csv`]);
    return { type: 'mcq', code: true, q: `A directory holds these files: ${files.map((x) => '«' + x + '»').join(', ')}. Which command lists every file with «${key}» **somewhere** in its name?`,
      options: opts(r, `ls *${key}*`, [{ t: `ls ${key}*`, why: `«${key}*» only matches names that START with ${key}, so «b${key}.txt» is missed.`, mis: 'glob-prefix' }, { t: `ls *${key}?.*`, why: '«?» needs exactly one more character before the dot.', mis: 'glob-prefix' }, { t: `ls -a "${key}"`, why: 'Quotes stop the shell from treating anything as a wildcard; this looks for a file named exactly ' + key + '.' }], true),
      explain: `«*» matches any run of characters (including none), so «*${key}*» matches ${key} anywhere.`, hints: ['* = any characters, ? = exactly one character.'], steps: ['Put * before and after the text.'], strategy: 'cmdparts' };
  } });

  def({ id: 'cpRename', topic: 'b1', concept: 'b1.files', level: 1, mis: ['cp-order'], make(r) {
    const f = r.pick(['notes.txt', 'lab1.c', 'report.md', 'data.csv']), d = r.pick(['archive', 'backup', 'old', 'spring26']);
    const nn = f.replace('.', '_old.');
    return { type: 'mcq', code: true, q: `You are in your current working directory and want to copy «${f}» into the subdirectory «${d}», giving the copy the name «${nn}». Which command does this?`,
      options: opts(r, `cp ${f} ${d}/${nn}`, [{ t: `cp ${d}/${nn} ${f}`, why: 'cp takes SOURCE first, then DESTINATION.', mis: 'cp-order' }, { t: `mv ${f} ${d}/${nn}`, why: 'mv moves (the original would be gone); you wanted a copy.', mis: 'mv-vs-cp' }, { t: `cp -o ${nn} ${f} ${d}/`, why: 'cp has no -o rename option; put the new name in the destination path.' }, { t: `cp *.${f.split('.')[1]} ${d}/${nn}`, why: 'The wildcard may match several files.' }], true),
      explain: `«cp SOURCE DEST»: the destination path «${d}/${nn}» says both where and what name.`, hints: ['Synopsis: cp [OPTION]... SOURCE DEST'], steps: ['Source = ' + f, 'Destination = ' + d + '/' + nn], strategy: 'cmdparts' };
  } });

  def({ id: 'tarCmd', topic: 'b3', concept: 'b3.tar', level: 1, mis: ['tar-flags'], make(r) {
    const files = r.sample(['main.c', 'project1.h', 'project1.c', 'data.c', 'data.h', 'Makefile', 'list.c'], 3);
    const name = r.pick(['project1.tar', 'backup.tar', 'submit.tar', 'p2.tar']);
    const extract = r.chance(0.35);
    if (extract) {
      return { type: 'cmd', q: `Write the command that extracts the tar file «${name}» into the current directory.`, cmd: [{ name: 'tar', need: 'xf', allow: 'xvf', first: name, args: [], bareFlags: true }],
        answerText: `tar -xvf ${name}`, explain: `«tar -xvf ${name}»: x = extract, v = verbose (optional), f = the next word is the archive file.`,
        hints: ['x extracts, c creates.', 'f must be followed by the archive name.'], steps: ['tar', '-x (extract) -f (file)', name], strategy: 'cmdparts' };
    }
    return { type: 'cmd', q: `Write the command that creates an (uncompressed) archive named «${name}» containing ${files.map((x) => '«' + x + '»').join(', ')}.`,
      cmd: [{ name: 'tar', need: 'cf', allow: 'cvf', first: name, args: files, bareFlags: true }], answerText: `tar -cvf ${name} ${files.join(' ')}`,
      explain: `«tar -cvf ${name} ${files.join(' ')}»: c = create, f = archive file name comes next, then the files to include.`,
      hints: ['c creates, x extracts, f names the archive.', 'The archive name comes right after f, before the files.'], steps: ['tar', '-c -f (v optional)', name, files.join(' ')], strategy: 'cmdparts' };
  } });

  def({ id: 'zipCmd', topic: 'b3', concept: 'b3.zip', level: 1, mis: ['zip-unzip'], make(r) {
    const files = r.sample(['main.c', 'project1.h', 'project1.c', 'notes.txt', 'Makefile'], 3);
    const name = r.pick(['project1.zip', 'my-zip.zip', 'hw.zip']);
    if (r.chance(0.5)) return { type: 'cmd', q: `Write the command that extracts the zip file «${name}».`, cmd: [{ name: 'unzip', need: '', allow: '', first: name, args: [] }], answerText: `unzip ${name}`,
      explain: `«unzip ${name}». «zip» makes archives, «unzip» extracts them; tar commands do not work on .zip files.`, hints: ['There is a separate command for extracting zip files.'], steps: ['unzip', name], strategy: 'cmdparts' };
    return { type: 'cmd', q: `Write the command that zips ${files.map((x) => '«' + x + '»').join(', ')} into «${name}».`, cmd: [{ name: 'zip', need: '', allow: 'r', first: name, args: files }], answerText: `zip ${name} ${files.join(' ')}`,
      explain: `«zip ${name} ${files.join(' ')}»: the zip file name first, then the files.`, hints: ['zip ARCHIVE FILES...'], steps: ['zip', name, files.join(' ')], strategy: 'cmdparts' };
  } });

  // ================= BASH (b4, b5) =================
  def({ id: 'echoQuote', topic: 'b4', concept: 'b4.vars', level: 1, mis: ['bash-quote'], make(r) {
    const v = r.pick(['val', 'name', 'count', 'course']), val = r.pick(['42', 'hokie', '2505', 'bash']);
    const lines = [`echo ${v}`, `echo "$${v}"`, `echo '$${v}'`];
    const ok = `${v} / ${val} / $${v}`;
    return { type: 'mcq', q: `What do these three lines print (in order)?\n~~~bash\n${v}=${val}\n${lines.join('\n')}\n~~~`,
      options: opts(r, ok, [{ t: `${val} / ${val} / ${val}`, why: 'Without «$» bash prints the word itself, and single quotes stop expansion.', mis: 'bash-quote' }, { t: `${v} / ${val} / ${val}`, why: 'Single quotes print the text exactly: no expansion.', mis: 'bash-quote' }, { t: `${val} / $${v} / ${val}`, why: 'Double quotes DO expand variables; single quotes do not.', mis: 'bash-quote' }]),
      explain: `«echo ${v}» prints the word «${v}». «"$${v}"» expands to «${val}». «'$${v}'» prints «$${v}» literally.`, hints: ['$ is needed to read a variable.', 'Double quotes expand, single quotes do not.'], steps: lines.map((l, i) => `«${l}» → «${[v, val, '$' + v][i]}»`), strategy: 'quote' };
  } });

  def({ id: 'redirect', topic: 'b5', concept: 'b5.functions', level: 1, mis: ['append-overwrite'], make(r) {
    const a = r.pick(['alpha.txt', 'one.txt', 'log1.txt']), b = r.pick(['beta.txt', 'two.txt', 'log2.txt']);
    const x = r.pick(['foo', 'apple', 'red']), y = r.pick(['bar', 'kiwi', 'blue']);
    const op = r.pick(['>>', '>']);
    const ok = op === '>>' ? `${y} followed on the next line by ${x}` : `${x} (the old text is gone)`;
    return { type: 'mcq', q: `Assume «${a}» contains the text «${x}» and «${b}» contains the text «${y}». What will «${b}» contain after running «cat ${a} ${op} ${b}»?`,
      options: opts(r, ok, [{ t: `${y} (unchanged)`, why: 'Redirection writes the output of cat into ' + b + '.' }, { t: op === '>>' ? `${x} (the old text is gone)` : `${y} followed on the next line by ${x}`, why: '«>» overwrites, «>>» appends to the end.', mis: 'append-overwrite' }, { t: `${x} followed on the next line by ${y}`, why: '«>>» adds to the END of the file, not the start.', mis: 'append-overwrite' }, `${b} will be blank`]),
      explain: `«${op}» ${op === '>>' ? 'appends to the end of' : 'truncates and overwrites'} the target file.`, hints: ['> overwrite, >> append.'], steps: [`cat prints «${x}».`, op === '>>' ? 'That line is added after the existing text.' : 'The file is emptied first, then written.'], strategy: 'cmdparts' };
  } });

  def({ id: 'bashArgs', topic: 'b4', concept: 'b4.args', level: 1, mis: ['bash-special'], make(r) {
    const n = r.int(1, 4), args = r.sample(['input.csv', '10', 'fall25', 'my_classes', 'hello', '-v', 'archive'], n);
    const ask = r.pick(n >= 2 ? ['$#', '$1', '$2', '$0'] : ['$#', '$1', '$0']);
    const val = { '$#': String(n), '$1': args[0], '$2': args[1], '$0': './run.sh' }[ask];
    return { type: 'text', q: `You run «./run.sh ${args.join(' ')}». Inside the script, what is the value of «${ask}»?`, accept: [val, ask === '$0' ? 'run.sh' : val], norm: 'tight', answerText: val,
      explain: `«$0» is the script name as typed, «$1»… are the arguments, «$#» is how many arguments (${n}). «$@» is all of them.`, hints: ['$# counts arguments, not including the script name.'], steps: [`Arguments: ${args.map((a, i) => '$' + (i + 1) + '=' + a).join(', ')}.`, `${ask} = ${val}.`], strategy: 'quote' };
  } });

  // ================= MEMORY & STRINGS (c6, c7) =================
  def({ id: 'callocStr', topic: 'c7', concept: 'c7.alloc', level: 1, mis: ['no-room-null', 'malloc-two-args'], make(r) {
    const w = r.pick(cwords), n = w.length;
    return { type: 'mcq', code: true, q: `You are creating a string to store the word «${w}». Which of the following does it correctly?`,
      options: opts(r, `char *s = calloc( ${n + 1}, sizeof(char) );`, [{ t: `char *s = malloc( ${n} * sizeof(char) );`, why: `«${w}» has ${n} letters, but a C string also needs 1 byte for '\\0'.`, mis: 'no-room-null' }, { t: `char *s = malloc( ${n + 1}, sizeof(char) );`, why: 'malloc takes ONE argument (the total bytes); calloc takes two.', mis: 'malloc-two-args' }, { t: `char *s = calloc( ${n}, sizeof(char) );`, why: 'One byte short: no room for the null terminator.', mis: 'no-room-null' }], true),
      explain: `${n} letters + 1 for «'\\0'» = ${n + 1} chars. «calloc(count, size)» also zeroes them.`, hints: ['Count the letters, then add one.'], steps: [`strlen("${w}") = ${n}.`, `Need ${n + 1} bytes.`, 'calloc(count, size) or malloc(count * size).'], strategy: 'stringterm' };
  } });

  def({ id: 'strlenLit', topic: 'c6', concept: 'c6.term', level: 2, mis: ['strlen-null', 'sizeof-strlen'], make(r) {
    const a = r.pick(['cat', 'hey', 'ab', 'tux', 'cs']), b = r.pick(['dog', 'you', 'cdef', 'pen']);
    const nul = r.chance(0.5);
    const lit = nul ? `${a}\\0${b}` : `${a}0${b}`;
    const ok = nul ? a.length : a.length + 1 + b.length;
    return { type: 'mcq', q: `What is printed?\n~~~c\nchar letters[] = "${lit}";\nprintf("%lu\\n", strlen(letters));\n~~~`,
      options: opts(r, ok, [{ t: nul ? a.length + 1 + b.length : a.length, why: nul ? 'strlen stops at the first «\\0»; the characters after it are not counted.' : "The character «0» (zero digit) is an ordinary character, not «'\\0'».", mis: 'strlen-null' }, { t: a.length + b.length + (nul ? 2 : 2), why: 'strlen does not count the terminating «\\0» (sizeof would).', mis: 'sizeof-strlen' }, { t: "The code won't compile or run.", why: 'This is a legal string literal.' }, a.length + b.length]),
      explain: nul ? `«\\0» ends the string for strlen, so only «${a}» counts: ${a.length}.` : `The digit «0» is a normal character, so all ${ok} characters count.`, hints: ["Is it the character '0' or the escape '\\0'?"], steps: ['strlen counts characters up to (not including) the first null terminator.', `Answer: ${ok}.`], strategy: 'stringterm' };
  } });

  def({ id: 'leakBytes', topic: 'c7', concept: 'c7.leak', level: 3, mis: ['struct-free-inner'], make(r) {
    const ws = r.sample(cwords, 3);
    const inner = ws.reduce((s, w) => s + w.length + 1, 0);
    return { type: 'fill', q: `You run Valgrind on this program. Fill in the HEAP SUMMARY numbers.\n~~~c\nstruct String {\n    char* string;     // pointer to the letters\n    uint32_t length;  // number of letters\n};   // sizeof(struct String) is 16 on our machine\n\nstruct String* create_string( char* word )\n{\n    struct String* s = malloc(sizeof(struct String));\n    s->string = calloc( strlen(word) + 1, sizeof(char) );\n    strcpy( s->string, word );\n    s->length = strlen(word);\n    return s;\n}\n\nint main()\n{\n    struct String *s1 = create_string( "${ws[0]}" );\n    struct String *s2 = create_string( "${ws[1]}" );\n    struct String *s3 = create_string( "${ws[2]}" );\n    free(s1); free(s2); free(s3);\n    return 0;\n}\n~~~\n~~~text\nin use at exit: [A] bytes in [B] blocks\ntotal heap usage: 6 allocs, 3 frees, [C] bytes allocated\n~~~`,
      blanks: [{ label: 'A', num: inner }, { label: 'B', num: 3 }, { label: 'C', num: 48 + inner }],
      explain: `Each struct is freed, but its «string» buffer is not (you must «free(s1->string)» before «free(s1)»). The lost bytes are the letters plus «'\\0'»: ${ws.map((w) => w.length + 1).join(' + ')} = ${inner} in 3 blocks. Total: 3 × 16 + ${inner} = ${48 + inner}.`,
      hints: ['Which allocations are never passed to free?', 'Each calloc holds strlen(word) + 1 bytes.'], steps: ['6 allocations: 3 structs (16 bytes each) and 3 strings.', 'Only the 3 structs are freed.', `Strings: ${ws.map((w) => `"${w}" = ${w.length + 1}`).join(', ')} → ${inner} bytes.`, `Total = 48 + ${inner} = ${48 + inner}.`], strategy: 'memlife' };
  } });

  // ================= GCC (c2) =================
  def({ id: 'gccOut', topic: 'c2', concept: 'c2.gcc', level: 2, mis: ['gcc-o'], make(r) {
    const src = r.pick(['program.c', 'lab.c', 'main.c']), out = r.pick(['run_me', 'app', 'prog']);
    const v = r.pick([1, 2, 3]);
    if (v === 1) return { type: 'mcq', q: `You compile with «gcc ${src}» and no other options. What is the executable called?`,
      options: opts(r, 'a.out', [{ t: src.replace('.c', ''), why: 'Without -o gcc always names the output a.out.', mis: 'gcc-o' }, { t: src.replace('.c', '.exe'), why: 'That is a Windows convention; on Linux gcc uses a.out.' }, { t: src.replace('.c', '.o'), why: '.o files are object files made with -c.' }]),
      explain: 'Without «-o name», gcc writes «a.out».', hints: ['What is the default output name?'], steps: ['No -o → a.out.'], strategy: 'compile' };
    if (v === 2) return { type: 'mcq', q: `You run «gcc -Wall -Wextra ${src} -o -g ${out}» for the first time (no errors in the C code, ${out} does not exist yet). What happens?`,
      options: [{ t: `GCC tries to make an executable called «-g» but fails because it cannot find a file named «${out}».`, ok: true }, { t: `GCC creates an executable called «${out}» with all warnings and debug symbols.`, ok: false, why: '«-o» takes the very next word as the output name, which here is «-g».', mis: 'gcc-o' }, { t: `GCC creates an executable called «${src}», overwriting your code.`, ok: false, why: 'The word after -o is «-g», not the source file.', mis: 'gcc-o' }, { t: `GCC tries to make an executable called «${src}» but fails because it cannot find «${out}».`, ok: false, why: 'The output name is whatever follows -o.', mis: 'gcc-o' }],
      explain: `«-o» takes the next argument («-g») as the output file. «${out}» is then treated as an input file, which does not exist, so gcc fails.`, hints: ['What word comes right after -o?'], steps: ['-o -g → output name is "-g".', `${out} is treated as an input file → "No such file".`], strategy: 'compile' };
    const files = r.sample(['main.c', 'list.c', 'util.c', 'parse.c'], 3);
    return { type: 'mcq', code: true, q: `Your program is ${files.map((x) => '«' + x + '»').join(', ')} plus headers «list.h» and «util.h». Which command builds an executable called «${out}» with warnings and debug symbols?`,
      options: opts(r, `gcc -Wall -Wextra -g -o ${out} ${files.join(' ')}`, [{ t: `gcc -Wall -Wextra -g -o ${out} ${files.join(' ')} list.h util.h`, why: 'Headers are pulled in by #include; you list only the .c files.', mis: 'gcc-headers' }, { t: `gcc -Wall -Wextra -g -o ${out} ${files[0]}`, why: 'Every .c file must be compiled and linked or you get "undefined reference".', mis: 'linker-missing' }, { t: `gcc -Wall -Wextra -g ${out} ${files.join(' ')}`, why: 'Without -o, «' + out + '» is treated as an input file.', mis: 'gcc-o' }], true),
      explain: 'List every .c file; headers are included by the .c files.', hints: ['Which files does the linker need?'], steps: ['-Wall -Wextra warnings, -g debug symbols, -o names the output.', 'All .c files, no .h files.'], strategy: 'compile' };
  } });

  // ================= ASSEMBLY: overview (a1) =================
  const REGS = [['%rax', '%eax', '%ax', '%al'], ['%rdi', '%edi', '%di', '%dil'], ['%rsi', '%esi', '%si', '%sil'], ['%rbx', '%ebx', '%bx', '%bl'], ['%rdx', '%edx', '%dx', '%dl']];
  def({ id: 'regSize', topic: 'a1', concept: 'a1.regs', level: 1, mis: ['reg-size'], make(r) {
    const fam = r.pick(REGS), i = r.int(0, 3), reg = fam[i];
    const bytes = [8, 4, 2, 1][i];
    return { type: 'mcq', q: `How many bytes does the register «${reg}» hold, and how does it relate to «${fam[0]}»?`,
      options: opts(r, i === 0 ? '8 bytes: it is the full 64-bit register' : `${bytes} byte${bytes > 1 ? 's' : ''}: the lowest ${bytes * 8} bits of «${fam[0]}»`, [{ t: `${bytes * 8} bytes: the lowest ${bytes * 8} bits of «${fam[0]}»`, why: 'Mixing up bits and bytes: ' + bytes * 8 + ' bits = ' + bytes + ' bytes.', mis: 'bits-vs-bytes' }, { t: `${bytes} byte${bytes > 1 ? 's' : ''}: a separate register unrelated to «${fam[0]}»`, why: 'The smaller names are views of the same 64-bit register.', mis: 'reg-size' }, { t: i === 0 ? '4 bytes: the lowest 32 bits' : `${bytes} byte${bytes > 1 ? 's' : ''}: the highest ${bytes * 8} bits of «${fam[0]}»`, why: 'The smaller names always refer to the LOW bits.', mis: 'reg-size' }, '16 bytes: two 64-bit halves']),
      explain: `«r» = 64-bit (8 bytes), «e» = 32-bit (4), no prefix = 16-bit (2), «l»/«b» = 8-bit (1). They overlap: «${fam[1]}» is the low half of «${fam[0]}».`, hints: ['r… = 64 bits, e… = 32 bits.'], steps: [`${reg} is the ${bytes * 8}-bit name.`, `${bytes * 8} bits = ${bytes} byte${bytes > 1 ? 's' : ''}.`], strategy: 'asmtrace' };
  } });

  def({ id: 'suffix', topic: 'a1', concept: 'a1.syntax', level: 1, mis: ['bits-vs-bytes'], make(r) {
    const s = r.pick([['b', 1, 'movb'], ['w', 2, 'movw'], ['l', 4, 'movl'], ['q', 8, 'movq'], ['l', 4, 'addl'], ['q', 8, 'subq']]);
    return { type: 'mcq', q: `How many bytes does «${s[2]}» operate on (AT&T syntax)?`,
      options: opts(r, s[1], [{ t: s[1] * 8, why: 'That is the number of bits.', mis: 'bits-vs-bytes' }, ...[1, 2, 4, 8].filter((x) => x !== s[1]).map((x) => ({ t: x, why: 'b=1, w=2, l=4, q=8 bytes.', mis: 'suffix' }))]),
      explain: `Suffix «${s[0]}» = ${s[1]} byte${s[1] > 1 ? 's' : ''}: b (byte) 1, w (word) 2, l (long) 4, q (quad) 8.`, hints: ['b w l q'], steps: ['b=1, w=2, l=4, q=8'], strategy: 'asmtrace' };
  } });

  def({ id: 'paramReg', topic: 'a5', concept: 'a5.conv', level: 1, mis: ['param-regs'], make(r) {
    const n = r.int(1, 7);
    const regs64 = ['%rdi', '%rsi', '%rdx', '%rcx', '%r8', '%r9'], regs32 = ['%edi', '%esi', '%edx', '%ecx', '%r8d', '%r9d'];
    const use32 = r.chance(0.5);
    const ord = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][n - 1];
    const ok = n === 7 ? 'On the stack' : (use32 ? regs32 : regs64)[n - 1];
    const pool = (use32 ? regs32 : regs64).concat(['%rax', 'On the stack', '%rsp']).filter((x) => x !== ok);
    return { type: 'mcq', q: `A function takes ${n === 7 ? 'seven' : 'several'} ${use32 ? '«int»' : '«long»'} parameters. Where does the **${ord}** argument arrive (x86-64 Linux)?`,
      options: opts(r, ok, r.shuffle(pool).map((t) => ({ t, why: 'Order: %rdi, %rsi, %rdx, %rcx, %r8, %r9; the 7th and later go on the stack. %rax holds the return value.', mis: 'param-regs' }))),
      explain: `Arguments 1–6: «%rdi, %rsi, %rdx, %rcx, %r8, %r9» (32-bit: «%edi, %esi, %edx, %ecx, %r8d, %r9d»). From the 7th on: the stack.`, hints: ['"Diane\'s silk dress costs $89": di, si, dx, cx, 8, 9.'], steps: ['Count the argument position.', `Position ${n} → ${ok}.`], strategy: 'convention' };
  } });

  // ================= ASSEMBLY: mov / arithmetic / lea (a2, a3) =================
  def({ id: 'leaAddr', topic: 'a2', concept: 'a2.lea', level: 2, mis: ['lea-noscale', 'lea-deref'], make(r) {
    const D = r.pick([-16, -8, -4, 4, 8, 16]), B = r.pick([0x30, 0x40, 0x100, 0x7c, 0x200]), I = r.int(1, 6), S = r.pick([2, 4, 8]);
    const ok = B + D + I * S;
    return { type: 'mcq', q: `This line is in my assembly code:\n~~~asm\nleaq ${D}(%rsp, %rax, ${S}), %rdx\n~~~\nAssume «%rax» holds ${I} (decimal) and «%rsp» is the address «${hex(B, 2)}». What value does «leaq» put in «%rdx»?`,
      options: opts(r, hex(ok, 2), [{ t: hex(B + D + I, 2), why: 'The index is multiplied by the scale: I × S.', mis: 'lea-noscale' }, { t: hex(B + I * S, 2), why: 'The displacement ' + D + ' is part of the address.', mis: 'lea-noscale' }, { t: hex(B - D + I * S, 2), why: 'Keep the displacement\'s sign: add ' + D + '.' }, { t: hex((B + D + I) * S, 2), why: 'Only the index is scaled: D + B + I×S.', mis: 'lea-noscale' }]),
      explain: `Address = D + B + I×S = ${D} + ${hex(B, 2)} + ${I}×${S} = ${B} ${D < 0 ? '−' : '+'} ${Math.abs(D)} + ${I * S} = ${ok} = «${hex(ok, 2)}». «leaq» computes the address and stores it without reading memory.`,
      hints: ['D(B, I, S) means D + B + I×S.', 'leaq does not dereference.'], steps: [`B = ${hex(B, 2)} = ${B}.`, `I×S = ${I}×${S} = ${I * S}.`, `D = ${D}.`, `Sum = ${ok} = ${hex(ok, 2)}.`], strategy: 'addrformula' };
  } });

  def({ id: 'asmArith', topic: 'a2', concept: 'a2.arith', level: 2, mis: ['operand-order'], make(r) {
    let v = r.int(2, 9);
    const lines = [`movl $${v}, %eax`];
    const steps = [`%eax = ${v}`];
    const n = r.int(3, 4);
    for (let i = 0; i < n; i++) {
      const op = r.pick(['addl', 'subl', 'imull', 'sall', 'movcopy']);
      if (op === 'movcopy') { lines.push('movl %eax, %ecx', 'addl %ecx, %eax'); v = v + v; steps.push(`copy to %ecx, then %eax = %eax + %ecx = ${v}`); continue; }
      const k = op === 'sall' ? r.int(1, 2) : r.int(2, 6);
      lines.push(`${op} $${k}, %eax`);
      if (op === 'addl') v += k; else if (op === 'subl') v -= k; else if (op === 'imull') v *= k; else v = v << k;
      steps.push(`${op} $${k} → %eax = ${v}`);
    }
    return { type: 'num', base: 10, value: v, q: `What decimal value is in «%eax» after these instructions run?\n~~~asm\n${lines.join('\n')}\n~~~`,
      explain: 'AT&T syntax: «op source, destination». The destination (right operand) is updated. «sall $k» multiplies by 2ᵏ.', hints: ['The second operand is the destination.', 'subl $k, %eax means eax = eax − k.'], steps, strategy: 'asmtrace', answerText: String(v) };
  } });

  def({ id: 'memChain', topic: 'a3', concept: 'a3.deref', level: 2, mis: ['lea-deref'], make(r) {
    const A = r.pick([0x1000, 0x2000, 0x4000, 0x5000]), B = A + r.pick([0x1000, 0x2000, 0x3000]), C = B + r.pick([0x1000, 0x2000]), V = r.int(11, 99);
    return { type: 'fill', q: `Memory contains:\n~~~text\n${hex(A, 4)}: ${hex(B, 4)}\n${hex(B, 4)}: ${hex(C, 4)}\n${hex(C, 4)}: ${V}\n~~~\nWhat is in each register after each instruction? Results accumulate.\n~~~asm\nmovq $${hex(A, 4)}, %rax   # %rax = ${hex(A, 4)}\nmovq (%rax), %rax      # [A]\nmovq (%rax), %rax      # [B]\nmovl (%rax), %ebx      # %ebx = [C], and %rax = [D]\n~~~`,
      blanks: [{ label: 'A', num: B, base: 16 }, { label: 'B', num: C, base: 16 }, { label: 'C', num: V }, { label: 'D', num: C, base: 16 }],
      explain: `Parentheses mean "go to that address and read". ${hex(A, 4)} → ${hex(B, 4)} → ${hex(C, 4)} → ${V}. The last instruction writes only %ebx, so %rax stays ${hex(C, 4)}.`,
      hints: ['(%rax) reads memory at the address in %rax.', 'An instruction only changes its destination.'], steps: [`(%rax) at ${hex(A, 4)} holds ${hex(B, 4)}.`, `At ${hex(B, 4)}: ${hex(C, 4)}.`, `At ${hex(C, 4)}: ${V} → %ebx.`, '%rax unchanged.'], strategy: 'asmtrace' };
  } });

  def({ id: 'leaVsMov', topic: 'a3', concept: 'a3.lea', level: 1, mis: ['lea-deref'], make(r) {
    const v = r.int(10, 99);
    return { type: 'mcq', q: `~~~c\nint x = ${v};\nint *p = &x;\n~~~\n«%rax» contains «p». What does each instruction put into «%ebx»?\n~~~asm\nmovl (%rax), %ebx    # (1)\nleal (%rax), %ebx    # (2)\n~~~`,
      options: opts(r, `(1) ${v}   (2) the address of x (lower 32 bits)`, [{ t: `(1) the address of x   (2) ${v}`, why: 'mov with parentheses reads memory; lea only computes the address.', mis: 'lea-deref' }, { t: `(1) ${v}   (2) ${v}`, why: 'lea never reads memory.', mis: 'lea-deref' }, { t: '(1) the address of x   (2) the address of x', why: 'movl (%rax) dereferences the pointer.', mis: 'lea-deref' }]),
      explain: '«mov (%rax)» goes to the address and reads the value (like «*p»). «lea (%rax)» computes the address itself (like «&*p», i.e. «p»).', hints: ['lea = load effective ADDRESS.'], steps: ['(1) reads memory at p → x\'s value.', '(2) computes the address → p.'], strategy: 'asmtrace' };
  } });

  def({ id: 'ptrAdvance', topic: 'a3', concept: 'a3.arith', level: 2, mis: ['ptr-arith-bytes'], make(r) {
    const T = r.pick([['int', 4], ['long', 8], ['double', 8], ['short', 2]]), k = r.int(2, 5), b = k * T[1];
    return { type: 'text', q: `«%rax» contains the address of «a[0]», where «a» is an array of «${T[0]}». Write ONE instruction that changes «%rax» so it points to «a[${k}]».`,
      accept: [`addq$${b},%rax`, `add$${b},%rax`, `leaq${b}(%rax),%rax`, `lea${b}(%rax),%rax`], norm: 'tight', answerText: `addq $${b}, %rax`,
      explain: `Assembly has no automatic scaling: ${k} elements × ${T[1]} bytes = ${b} bytes. «addq $${b}, %rax» (or «leaq ${b}(%rax), %rax»).`, hints: [`sizeof(${T[0]}) = ${T[1]}.`, 'In assembly you add BYTES.'], steps: [`${k} × ${T[1]} = ${b}.`, `addq $${b}, %rax`], strategy: 'addrformula' };
  } });

  def({ id: 'leaIndex', topic: 'a3', concept: 'a3.arith', level: 1, mis: ['ptr-arith-bytes'], make(r) {
    const T = r.pick([['double', 8], ['int', 4], ['long', 8]]), k = r.int(1, 3), d = k * T[1];
    return { type: 'mcq', q: `Assume the address of an array of «${T[0]}»s is in «%rax». After «leaq ${d}(%rax), %rbx», which array element's address is in «%rbx»?`,
      options: opts(r, `array[${k}]`, [{ t: `array[${d}]`, why: 'The displacement is in bytes; divide by sizeof(' + T[0] + ') = ' + T[1] + '.', mis: 'ptr-arith-bytes' }, { t: 'array[0]', why: 'leaq added ' + d + ' bytes.' }, { t: `array[${d - 1}]`, why: 'Bytes ÷ element size gives the index.' }, `array[${k + 1}]`]),
      explain: `${d} bytes ÷ ${T[1]} bytes per ${T[0]} = index ${k}.`, hints: ['Divide the byte offset by the element size.'], steps: [`${d} / ${T[1]} = ${k}.`], strategy: 'addrformula' };
  } });

  // ================= ASSEMBLY: control flow (a4) =================
  const OPP = { '==': 'jne', '!=': 'je', '<': 'jge', '<=': 'jg', '>': 'jle', '>=': 'jl' };
  const SAME = { '==': 'je', '!=': 'jne', '<': 'jl', '<=': 'jle', '>': 'jg', '>=': 'jge' };
  const OPPU = { '<': 'jae', '<=': 'ja', '>': 'jbe', '>=': 'jb' };
  def({ id: 'ifAsm', topic: 'a4', concept: 'a4.if', level: 2, mis: ['jump-same', 'rbp-sign'], make(r) {
    const op = r.pick(['!=', '==', '<', '>', '<=', '>=']), c = r.int(1, 9), a = r.int(1, 5), b = r.int(2, 9);
    const asm = (j, off = '-4', after = b) => `cmpl $${c}, ${off}(%rbp)\n${j} .L2\naddl $${a}, ${off}(%rbp)\n.L2:\naddl $${after}, ${off}(%rbp)`;
    return { type: 'mcq', code: true, q: `How would you implement the following in assembly? Assume «x» is stored at «-4(%rbp)».\n~~~c\nif ( x ${op} ${c} )\n{\n    x += ${a};\n}\nx += ${b};\n~~~`,
      options: opts(r, asm(OPP[op]), [{ t: asm(SAME[op]), why: 'The jump SKIPS the body, so it must test the opposite condition.', mis: 'jump-same' }, { t: asm(OPP[op], '4'), why: 'Locals live below the base pointer: negative offsets like -4(%rbp).', mis: 'rbp-sign' }, { t: asm(SAME[op], '4'), why: 'Two problems: same-condition jump and a positive offset.', mis: 'jump-same' }, { t: asm(OPP[op], '-4', 0), why: 'The last line must add ' + b + '.' }], true),
      explain: `The body is skipped when the condition is false, so the jump tests «!(x ${op} ${c})»: «${OPP[op]}». «cmpl $${c}, -4(%rbp)» compares x with ${c}.`, hints: ['When do we want to jump over the body?', 'cmpl S, D sets flags for D − S, so jg means D > S.'], steps: [`Condition: x ${op} ${c}.`, `Skip body when it is false → opposite jump «${OPP[op]}».`, 'Body, then label .L2, then x += ' + b + '.'], strategy: 'opposite' };
  } });

  def({ id: 'jumpFor', topic: 'a4', concept: 'a4.basics', level: 2, mis: ['jump-same', 'signed-unsigned-jump'], make(r) {
    const uns = r.chance(0.35);
    const op = uns ? r.pick(['<', '<=', '>', '>=']) : r.pick(['==', '!=', '<', '>', '<=', '>=']);
    const c = r.int(1, 20);
    const ok = uns ? OPPU[op] : OPP[op];
    const pool = ['je', 'jne', 'jl', 'jle', 'jg', 'jge', 'jb', 'jbe', 'ja', 'jae'].filter((j) => j !== ok);
    const wr = [{ t: uns ? { '<': 'jb', '<=': 'jbe', '>': 'ja', '>=': 'jae' }[op] : SAME[op], why: 'That jumps when the condition is TRUE, skipping the body exactly when it should run.', mis: 'jump-same' }];
    if (uns) wr.push({ t: OPP[op], why: 'x is unsigned: use the below/above jumps (jb, jbe, ja, jae), not less/greater.', mis: 'signed-unsigned-jump' });
    else if (op !== '==' && op !== '!=') wr.push({ t: { '<': 'jae', '<=': 'ja', '>': 'jbe', '>=': 'jb' }[op], why: 'x is a signed int: jl/jg family. jb/ja are for unsigned compares.', mis: 'signed-unsigned-jump' });
    return { type: 'mcq', code: true, q: `«x» is ${uns ? 'an «unsigned int»' : 'an «int»'} stored at «-4(%rbp)». Fill the jump so the body is skipped correctly.\n~~~c\nif (x ${op} ${c}) { ...body... }\n~~~\n~~~asm\ncmpl $${c}, -4(%rbp)\n____ .L2        # jump past the body\n...body...\n.L2:\n~~~`,
      options: opts(r, ok, wr.concat(r.shuffle(pool).map((t) => ({ t, why: 'Find the jump that is taken exactly when the C condition is false.' }))), true),
      explain: `Skip when «!(x ${op} ${c})» → «${ok}». Signed compares use l/g (less/greater); unsigned use b/a (below/above).`, hints: ['Negate the condition.', 'Signed or unsigned?'], steps: [`Negation of ${op} is ${{ '==': '!=', '!=': '==', '<': '>=', '<=': '>', '>': '<=', '>=': '<' }[op]}.`, `${uns ? 'Unsigned' : 'Signed'} → «${ok}».`], strategy: 'opposite' };
  } });

  def({ id: 'loopCount', topic: 'a4', concept: 'a4.loops', level: 2, mis: ['loop-count'], make(r) {
    const a = r.int(1, 8), b = a + r.int(2, 9), k = r.pick([1, 1, 2, 3]), j = r.pick(['jl', 'jle']);
    let x = a, n = 0; while ((j === 'jl' ? x < b : x <= b) && n < 1000) { x += k; n++; }
    return { type: 'mcq', q: `How many times does the loop body (at «.L3») run if the first parameter is ${a} and the second is ${b}? (Stack-frame lines removed.)\n~~~asm\nfunc:\n    ...\n    movl %edi, -4(%rbp)\n    movl %esi, -8(%rbp)\n    jmp .L2\n.L3:\n    addl $${k}, -4(%rbp)\n.L2:\n    movl -4(%rbp), %eax\n    cmpl -8(%rbp), %eax\n    ${j} .L3\n    movl -8(%rbp), %eax\n    ...\n~~~`,
      options: opts(r, n, [{ t: 'infinite', why: 'The counter grows by ' + k + ' each time, so it eventually reaches the limit.' }, { t: n + 1, why: 'The first «jmp .L2» checks the condition before the body ever runs (a while loop).', mis: 'loop-count' }, { t: b - a, why: 'Count with the step ' + k + ' and the exact comparison («' + j + '»).', mis: 'loop-count' }, n - 1 >= 0 ? n - 1 : 4]),
      explain: `This is «while (a ${j === 'jl' ? '<' : '<='} b) a += ${k};». a goes ${Array.from({ length: n + 1 }, (_, i) => a + i * k).join(' → ')}; the body runs ${n} time${n === 1 ? '' : 's'}.`, hints: ['jmp .L2 first → condition at the bottom → while loop.', 'cmpl -8(%rbp), %eax then jl: jump if eax < b.'], steps: [`Start a=${a}, b=${b}.`, `Repeat while a ${j === 'jl' ? '<' : '<='} b: a += ${k}.`, `Body count: ${n}.`], strategy: 'ctrlshape' };
  } });

  def({ id: 'ctrlShape', topic: 'a4', concept: 'a4.loops', level: 2, mis: ['ctrl-shape'], make(r) {
    const kind = r.pick(['if', 'if-else', 'while', 'do-while']), c = r.int(2, 9), d = r.int(1, 5);
    const code = {
      'if': `    cmpl $${c}, -4(%rbp)\n    jle .L2\n    subl $${d}, -4(%rbp)\n.L2:\n    movl -4(%rbp), %eax`,
      'if-else': `    cmpl $${c}, -4(%rbp)\n    jle .L2\n    subl $${d}, -4(%rbp)\n    jmp .L3\n.L2:\n    addl $${d}, -4(%rbp)\n.L3:\n    movl -4(%rbp), %eax`,
      'while': `    jmp .L2\n.L3:\n    subl $${d}, -4(%rbp)\n.L2:\n    cmpl $${c}, -4(%rbp)\n    jg .L3\n    movl -4(%rbp), %eax`,
      'do-while': `.L3:\n    subl $${d}, -4(%rbp)\n    cmpl $${c}, -4(%rbp)\n    jg .L3\n    movl -4(%rbp), %eax`
    }[kind];
    const names = { 'if': 'An if statement (no else)', 'if-else': 'An if-else statement', 'while': 'A while loop', 'do-while': 'A do-while loop' };
    return { type: 'mcq', q: `Which control structure does this assembly implement? («x» is at «-4(%rbp)».)\n~~~asm\n${code}\n~~~`,
      options: r.shuffle(Object.keys(names).map((k) => ({ t: names[k], ok: k === kind, why: { 'if': 'An if has only forward jumps and no jmp over an else part.', 'if-else': 'An if-else has a forward conditional jump AND a jmp that skips the else block.', 'while': 'A while loop starts with a jmp DOWN to the test, then jumps back UP.', 'do-while': 'A do-while has no initial jump: the body runs once, then a backward jump.' }[kind], mis: 'ctrl-shape' }))),
      explain: { 'if': 'One forward conditional jump over a block: an if.', 'if-else': 'Forward conditional jump to the else block plus an unconditional jmp over it: if-else.', 'while': 'jmp down to the test first, then a backward jump to the body: while.', 'do-while': 'Body first, then a test with a backward jump: do-while.' }[kind],
      hints: ['Forward jumps → if/else. Backward jumps → loops.', 'Does the code jump to the test before running the body?'], steps: ['Look at the direction of each jump.', 'Look for a jmp before the body (while) or an unconditional jmp over a block (else).'], strategy: 'ctrlshape' };
  } });

  def({ id: 'fillIfElse', topic: 'a6', concept: 'a6.fill', level: 3, mis: ['jump-same'], make(r) {
    const H = r.pick([12, 10, 60, 100, 24]), Z = r.pick([0, 1, -1]), R = r.pick([H, 1, 99, 7]), fn = r.pick(['time_convert', 'clamp_val', 'wrap_hour']);
    return { type: 'fill', q: `The assembly below should implement this C function. Fill in the gaps.\n~~~c\nint ${fn}(int val) {\n    if (val > ${H}) {\n        return (val - ${H});\n    }\n    else if (val == ${Z}) {\n        return ${R};\n    }\n    else {\n        return val;\n    }\n}\n~~~\n~~~asm\n${fn}:\n    pushq %rbp\n    movq %rsp, %rbp\n    subq $8, %rsp\n    movl %edi, -4(%rbp)\n    cmpl $${H}, -4(%rbp)\n    < A > .L2\n    movl -4(%rbp), %eax\n    subl $${H}, %eax\n    jmp < B >\n.L2:\n    cmpl < C >, -4(%rbp)\n    jne .L4\n    movl $${R}, %eax\n    jmp .L3\n.L4:\n    movl -4(%rbp), < D >\n.L3:\n    leave\n    ret\n~~~`,
      blanks: [{ label: 'A', accept: ['jle'] }, { label: 'B', accept: ['.L3', 'L3'] }, { label: 'C', accept: ['$' + Z] }, { label: 'D', accept: ['%eax'] }],
      explain: `A: skip the first branch when «val <= ${H}» → «jle». B: after computing the return value jump to the epilogue «.L3». C: compare with the constant «$${Z}» (immediates need «$»). D: the return value goes in «%eax».`,
      hints: ['The jump after cmpl skips the if-body: opposite condition.', 'Every return path ends at the label with leave/ret.', 'Return values live in %eax.'], steps: ['A: !(val > ' + H + ') is val <= ' + H + ' → jle.', 'B: jmp .L3 (leave/ret).', 'C: $' + Z + '.', 'D: %eax.'], strategy: 'opposite' };
  } });

  // ================= ASSEMBLY: stack (a5) =================
  def({ id: 'stackDiagram', topic: 'a5', concept: 'a5.frame', level: 3, mis: ['stack-direction', 'call-push'], make(r) {
    const BP = r.pick([940, 1000, 2048, 760, 1200]), F1 = r.pick([16, 24, 32, 40, 48]), F2 = r.pick([8, 16, 24, 32]), N = r.pick([114, 210, 4005, 88]);
    const A = BP - F1, B = A - 8, C = B - 8, D = C - F2;
    return { type: 'fill', q: `«main()» calls «func()». Assume:\n- «main()»'s base pointer is ${BP} (decimal).\n- «main()»'s stack frame has ${F1} bytes (not counting the base pointer).\n- «func()»'s stack frame has ${F2} bytes (not counting the base pointer).\n- The address of the instruction after the «call» is ${N}.\n\nGive each value in decimal.\n~~~text\nSPA = %rsp in main just before the call\nSPB = %rsp right after call\nSPC = %rsp after pushq %rbp in func (also func's new %rbp)\nSPD = %rsp after subq in func\nitem_A = value stored at SPB\nitem_B = value stored at SPC\n~~~`,
      blanks: [{ label: 'SPA', num: A }, { label: 'SPB', num: B }, { label: 'SPC', num: C }, { label: 'SPD', num: D }, { label: 'item_A', num: N }, { label: 'item_B', num: BP }],
      explain: `The stack grows DOWN. SPA = ${BP} − ${F1} = ${A}. «call» pushes the return address (${N}): SPB = ${B}. «pushq %rbp» saves main's base pointer (${BP}): SPC = ${C}, and «movq %rsp, %rbp» makes that func's base. «subq $${F2}, %rsp»: SPD = ${D}.`,
      hints: ['Each push (including the hidden push in call) subtracts 8.', 'call pushes the address of the next instruction.', 'pushq %rbp saves the CALLER\'s base pointer.'], steps: [`SPA = ${BP} − ${F1} = ${A}`, `call: SPB = ${A} − 8 = ${B}, stores ${N}`, `pushq %rbp: SPC = ${B} − 8 = ${C}, stores ${BP}`, `subq $${F2}: SPD = ${C} − ${F2} = ${D}`], strategy: 'stackdraw' };
  } });

  def({ id: 'frameSize', topic: 'a5', concept: 'a5.frame', level: 2, mis: ['frame-bp'], make(r) {
    const ni = r.int(1, 3), np = r.int(0, 2), nc = r.int(0, 2), nd = r.int(0, 1);
    const sum = ni * 4 + np * 8 + nc * 1 + nd * 8;
    const desc = [ni && `${ni} int${ni > 1 ? 's' : ''}`, np && `${np} pointer${np > 1 ? 's' : ''}`, nc && `${nc} char${nc > 1 ? 's' : ''}`, nd && `1 double`].filter(Boolean).join(', ');
    const cnt = ni + np + nc + nd;
    return { type: 'mcq', q: `What is the minimum possible size of the stack frame (not counting the saved base pointer) if a function has these local variables: ${desc}?`,
      options: opts(r, `${sum} bytes`, [{ t: `${sum + 8} bytes`, why: 'The question excludes the 8-byte saved base pointer.', mis: 'frame-bp' }, { t: `${cnt * 8} bytes`, why: 'Each variable takes its own size, not 8 bytes each.', mis: 'sizes-32bit' }, { t: `${cnt * 4} bytes`, why: 'Pointers and doubles are 8 bytes; chars are 1.', mis: 'sizes-32bit' }, `${sum * 8} bytes`]),
      explain: `${[ni && `${ni}×4`, np && `${np}×8`, nc && `${nc}×1`, nd && '8'].filter(Boolean).join(' + ')} = ${sum} bytes.`, hints: ['Add the size of each local.'], steps: [`int 4, pointer 8, char 1, double 8.`, `Sum = ${sum}.`], strategy: 'framesum' };
  } });

  def({ id: 'pushPop', topic: 'a5', concept: 'a5.push', level: 2, mis: ['stack-direction'], make(r) {
    let sp = r.pick([0x7f00, 0x1000, 0x2000, 0x8000]);
    const start = sp; const lines = [], steps = [`start %rsp = ${hex(start, 4)}`];
    const n = r.int(3, 5);
    for (let i = 0; i < n; i++) {
      const op = r.pick(['pushq %rbp', 'pushq %rbx', 'popq %rbx', 'subq $16, %rsp', 'addq $8, %rsp', 'call func']);
      if (op.startsWith('push') || op.startsWith('call')) sp -= 8; else if (op.startsWith('pop')) sp += 8; else if (op.startsWith('subq')) sp -= 16; else sp += 8;
      lines.push(op); steps.push(`${op} → ${hex(sp, 4)}`);
    }
    return { type: 'num', base: 16, value: sp, q: `«%rsp» starts at «${hex(start, 4)}». What is «%rsp» (in hex) after these run? (For «call», count only the push it does.)\n~~~asm\n${lines.join('\n')}\n~~~`,
      explain: 'pushq and call subtract 8; popq adds 8; subq/addq change %rsp directly. The stack grows toward lower addresses.', hints: ['Stack grows down: push = −8.'], steps, strategy: 'stackdraw', answerText: hex(sp, 4) };
  } });

  // ================= ASSEMBLY → C (a6) =================
  def({ id: 'asmToC', topic: 'a6', concept: 'a6.read', level: 1, mis: ['lea-deref'], make(r) {
    const v = r.int(5, 40), form = r.pick(['store', 'local', 'addmem']);
    const map = {
      store: { asm: `movl $${v}, (%rax)`, ok: `*x = ${v}`, ctx: '«%rax» holds the pointer «x».' },
      local: { asm: `movl $${v}, -4(%rbp)`, ok: `x = ${v}`, ctx: 'The local variable «x» lives at «-4(%rbp)».' },
      addmem: { asm: `addl $${v}, (%rax)`, ok: `*x += ${v}`, ctx: '«%rax» holds the pointer «x».' }
    }[form];
    const pool = [`x = ${v}`, `*x = ${v}`, `x = 0x${v.toString(16).toUpperCase()}`, `*x = y`, `*x += ${v}`, `x += ${v}`, `&x = ${v}`].filter((t) => t !== map.ok);
    return { type: 'mcq', code: true, q: `Given this assembly, what is the C code that produced it? ${map.ctx}\n~~~asm\n${map.asm}\n~~~`,
      options: opts(r, map.ok, r.shuffle(pool).map((t) => ({ t, why: 'Parentheses around a register mean "the memory at that address" (dereference). A $ means a constant.', mis: 'lea-deref' })), true),
      explain: `«${map.asm}» ${form === 'local' ? 'writes into the stack slot of x' : 'writes through the address in %rax (a dereference)'} → «${map.ok};».`, hints: ['(%reg) = *pointer', '$N = constant N'], steps: ['Identify the source and the destination.', 'Translate parentheses to *.'], strategy: 'asmtrace' };
  } });

  def({ id: 'countParams', topic: 'a5', concept: 'a5.conv', level: 1, mis: ['param-regs'], make(r) {
    const n = r.int(1, 4), regs = ['%edi', '%esi', '%edx', '%ecx'];
    const lines = ['pushq %rbp', 'movq %rsp, %rbp', `subq $${r.pick([16, 24, 32])}, %rsp`];
    for (let i = 0; i < n; i++) lines.push(`movl ${regs[i]}, -${20 + 4 * i}(%rbp)`);
    const localStores = r.int(1, 2);
    for (let i = 0; i < localStores; i++) lines.push(`movl $${r.int(2, 9)}, -${4 + 4 * i}(%rbp)`);
    return { type: 'mcq', q: `How many parameters does this function have?\n~~~asm\nmagic:\n${lines.map((l) => '    ' + l).join('\n')}\n    ...\n~~~`,
      options: opts(r, n, [{ t: n + localStores, why: 'Stores of constants ($N) set up local variables, not parameters.', mis: 'param-regs' }, { t: Math.max(0, n - 1), why: 'Count every argument register saved: %edi, %esi, %edx, %ecx…', mis: 'param-regs' }, n + 1, 0, 5]),
      explain: `The prologue copies ${n} argument register${n > 1 ? 's' : ''} (${regs.slice(0, n).join(', ')}) to the stack. Constants stored with $ are locals.`, hints: ['Parameters arrive in %edi, %esi, %edx, %ecx…'], steps: ['Find movs from argument registers.', `Count: ${n}.`], strategy: 'convention' };
  } });

  // ---------- registry ----------
  const byId = {}; G.forEach((g) => (byId[g.id] = g));
  function make(genId, seed) {
    const g = byId[genId]; if (!g) return null;
    const s = seed == null ? CS.newSeed() : seed;
    const q = g.make(CS.rng(s));
    return Object.assign({ id: 'gen:' + genId + ':' + s, gen: genId, seed: s, topic: g.topic, concept: g.concept, level: g.level, src: 'generated' }, q);
  }
  CS.GEN = { list: G, byId, make };
})(window.CS);
