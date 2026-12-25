/**
 * Urdu script -> Roman Urdu, ported from the Python converter behind the voice keyboard.
 * For each word: English lexicon, then spelling dictionary, then letter rules.
 * tests/ checks this port against the Python output.
 */
export type Spelling = 'short' | 'exact';
export type Source = 'dictionary' | 'english' | 'rules' | 'other';
export interface Piece { text: string; source: Source; urdu?: string }
export interface Conversion {
  text: string;
  pieces: Piece[];
  unknown: string[];
  ambiguous: string[];
  english: string[];
}
interface Entry { roman: string; others: string[] }

const LETTERS: Record<string, string> = {
  'ي': 'ی', 'ى': 'ی', 'ك': 'ک', 'ه': 'ہ', 'ة': 'ہ', 'ۀ': 'ہ', 'ۂ': 'ہ', 'ۃ': 'ہ',
  'أ': 'ا', 'إ': 'ا', 'ٱ': 'ا',
};
for (let d = 0; d < 10; d++) {
  LETTERS[String.fromCharCode(0x0660 + d)] = String(d);
  LETTERS[String.fromCharCode(0x06f0 + d)] = String(d);
}
const REMOVE = /[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06dc\u06df-\u06e4\u06e7\u06e8\u06ea-\u06ed\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

export function normalize(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) out += LETTERS[ch] ?? ch;
  return out.replace(REMOVE, '');
}

const squash = (text: string) => text.split(/\s+/).filter(Boolean).join(' ');
const key = (urdu: string) => squash(normalize(urdu));

const URDU_WORD = /[\u0621-\u063a\u0641-\u064a\u0671-\u06d3\u06d5]+/g;
const CLAUSE = /[۔،؟؛!?.,;:]/;
const PUNCTUATION: Record<string, string> = { '۔': '.', '،': ',', '؟': '?', '؛': ';', '٪': '%', '٫': '.', '٬': ',' };
const latinPunctuation = (text: string) => text.replace(/[۔،؟؛٪٫٬]/g, (c) => PUNCTUATION[c]);

/* ---------- letter rules, for words in neither word list ---------- */

const CONSONANTS: Record<string, string> = {
  'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd',
  'ڈ': 'd', 'ذ': 'z', 'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'z',
  'ط': 't', 'ظ': 'z', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n',
};
type Kind = 'C' | 'V' | 'A'; // A: a vowel from alef, long if the word has no other vowel
type Part = [text: string, kind: Kind];

function parts(word: string, exact: boolean): Part[] {
  const out: Part[] = [];
  const n = word.length;
  for (let i = 0; i < n; i++) {
    const ch = word[i];
    const first = i === 0;
    const last = i === n - 1;
    const prev = i > 0 ? word[i - 1] : '';
    const next = i + 1 < n ? word[i + 1] : '';
    if (ch in CONSONANTS) out.push([CONSONANTS[ch], 'C']);
    else if (ch === 'ھ') {
      const before = out[out.length - 1];
      if (before && before[1] === 'C') before[0] += 'h';
      else out.push(['h', 'C']);
    } else if (ch === 'آ') out.push([first ? 'aa' : 'a', 'V']);
    else if (ch === 'ا') {
      if (first && (next === 'و' || next === 'ی')) continue;
      const middle = i > 0 && i < n - 1;
      if (exact && middle) out.push(['aa', 'V']);
      else out.push(['a', middle ? 'A' : 'V']);
    } else if (ch === 'و') {
      if ((first && !last) || next === 'ا') out.push(['w', 'C']);
      else out.push(['o', 'V']);
    } else if (ch === 'ی') {
      if (prev === 'ا' && i === 1) out.push(['i', 'V']);
      else if (next === 'ے' && !first) out.push(['iy', 'V']);
      else if ((first && !last) || next === 'ا' || next === 'و') out.push(['y', 'C']);
      else if (!last && next in CONSONANTS) out.push([word[i + 2] === 'ھ' ? 'e' : 'ee', 'V']);
      else out.push(['i', 'V']);
    } else if (ch === 'ے') out.push([exact && prev in CONSONANTS ? 'ay' : 'e', 'V']);
    else if (ch === 'ں') out.push(['n', 'C']);
    else if (ch === 'ہ') out.push(last && prev in CONSONANTS ? ['a', 'V'] : ['h', 'C']);
    else if (ch === 'ع') {
      if (![prev, next].includes('ا') && ![prev, next].includes('آ')) out.push(['a', 'V']);
    } else if (ch === 'ؤ') out.push(['o', 'V']);
    else if (ch === 'ئ' && (next === 'ے' || next === 'ی') && prev !== 'و') out.push(['y', 'C']);
    else if (ch === 'ئ' || ch === 'ء') continue;
    else out.push([ch, 'V']);
  }
  return out;
}

const naturalCluster = (a: string, b: string) =>
  ['n', 'r', 'l'].includes(a) ||
  (['t', 'd'].includes(b) && ['s', 'sh', 'kh', 'f', 'q', 'k', 'gh', 'z', 'h'].includes(a));

export function transliterate(word: string, spelling: Spelling): string {
  const pieces = parts(word, spelling === 'exact');
  const kinds = pieces.map(([, k]) => (k === 'A' ? 'V' : k)).join('');
  const result: Part[] = [];
  let run = 0;
  pieces.forEach((piece, index) => {
    const [text, kind] = piece;
    if (kind === 'C') {
      if (index === 1 && pieces[0][1] === 'C' && text !== 'y') {
        result.push([text === 'h' ? 'e' : 'a', 'V']);
        run = 0;
      } else if (run >= 2) {
        result.push(['a', 'V']);
        run = 1;
      }
      run++;
    } else run = 0;
    result.push(piece);
  });
  const n = pieces.length;
  if ((kinds === 'CCC' || kinds === 'VCC') && !naturalCluster(pieces[n - 2][0], pieces[n - 1][0])) {
    result.splice(result.length - 1, 0, ['a', 'V']);
  } else if (
    n >= 4 && kinds.endsWith('VCC') && ['a', 'aa', 'ee', 'oo'].includes(pieces[n - 3][0]) &&
    !naturalCluster(pieces[n - 2][0], pieces[n - 1][0])
  ) {
    const vowel = ['a', 'aa'].includes(pieces[n - 3][0]) && pieces[n - 1][0] !== 't' ? 'i' : 'a';
    result.splice(result.length - 1, 0, [vowel, 'V']);
  }
  const vowels = result.filter(([, k]) => k !== 'C');
  if (vowels.length === 1 && vowels[0][1] === 'A') result[result.indexOf(vowels[0])] = ['aa', 'V'];
  return result.map(([text]) => text).join('');
}

/* ---------- context rule: میں is "main" (I) or "mein" (in) ---------- */

const MEIN = normalize('میں');
const NE = normalize('نے');
const BEFORE_I = new Set(
  `اور تو کہ جب اگر لیکن مگر پھر یا کیونکہ لیے لئے لیئے
   اب ابھی آج کل پرسوں شاید ہاں جی کبھی ہمیشہ تب
   کیا جو جیسے جہاں کب کیوں کیسے کتنا`.split(/\s+/).map(normalize),
);

/* ---------- converter ---------- */

function rows(tsv: string): string[][] {
  return tsv.replace(/^\ufeff/, '').split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.split('\t').map((p) => p.trim()));
}

export class Converter {
  private dictionary = new Map<string, Entry>();
  private english = new Map<string, string>();
  private longest = 1;
  private spelling: Spelling;

  constructor(dictionaries: string[], english: string, spelling: Spelling) {
    this.spelling = spelling;
    for (const file of dictionaries) {
      for (const [urdu, roman, others] of rows(file)) {
        this.dictionary.set(key(urdu), { roman, others: (others ?? '').split(',').map((o) => o.trim()).filter(Boolean) });
      }
    }
    for (const [urdu, word] of rows(english)) {
      const k = key(urdu);
      this.english.set(k, word);
      this.longest = Math.max(this.longest, k.split(' ').length);
    }
  }

  convert(input: string): Conversion {
    const text = squash(normalize(input));
    const words = [...text.matchAll(URDU_WORD)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
    const pieces: Piece[] = [];
    const unknown: string[] = [];
    const ambiguous: string[] = [];
    const english: string[] = [];
    let position = 0;
    let i = 0;

    while (i < words.length) {
      const word = words[i];
      if (word.start > position) pieces.push({ text: text.slice(position, word.start), source: 'other' });

      let taken = 0;
      for (let n = Math.min(this.longest, words.length - i); n > 0 && !taken; n--) {
        let adjacent = true;
        for (let j = i; j < i + n - 1; j++) if (text.slice(words[j].end, words[j + 1].start) !== ' ') adjacent = false;
        if (!adjacent) continue;
        const phrase = words.slice(i, i + n).map((w) => w.text).join(' ');
        const match = this.english.get(phrase);
        if (match !== undefined) {
          pieces.push({ text: match, source: 'english', urdu: phrase });
          english.push(phrase);
          taken = n;
        }
      }
      if (taken) {
        position = words[i + taken - 1].end;
        i += taken;
        continue;
      }

      const entry = this.dictionary.get(word.text);
      if (!entry) {
        unknown.push(word.text);
        pieces.push({ text: transliterate(word.text, this.spelling), source: 'rules', urdu: word.text });
      } else {
        let roman = entry.roman;
        if (entry.others.length) {
          if (word.text === MEIN) {
            if (this.meansI(text, words, i)) roman = entry.others[0];
          } else ambiguous.push(word.text);
        }
        pieces.push({ text: roman, source: 'dictionary', urdu: word.text });
      }
      position = word.end;
      i++;
    }
    if (position < text.length) pieces.push({ text: text.slice(position), source: 'other' });
    for (const piece of pieces) piece.text = latinPunctuation(piece.text);
    return { text: squash(pieces.map((p) => p.text).join('')), pieces, unknown, ambiguous, english };
  }

  private meansI(text: string, words: { text: string; start: number; end: number }[], i: number): boolean {
    const gap = text.slice(i ? words[i - 1].end : 0, words[i].start);
    if (i + 1 < words.length && text.slice(words[i].end, words[i + 1].start) === ' ' && words[i + 1].text === NE) return true;
    if (i && gap === ' ') return BEFORE_I.has(words[i - 1].text);
    return gap.trim() === '' || CLAUSE.test(gap);
  }
}
