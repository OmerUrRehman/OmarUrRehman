/**
 * Spam classifier inference in the browser.
 * The weights come from the scikit-learn pipeline in github.com/OmerUrRehman/Email-Spam-Detection
 * (TF-IDF + LinearSVC). tests/ checks that the scores match scikit-learn.
 */
export interface SpamModel {
  bias: number;
  terms: Record<string, [idf: number, weight: number]>;
}

export interface SpamResult {
  score: number;
  isSpam: boolean;
  known: number;
  words: { term: string; effect: number }[];
}

// Python's \w and \s are Unicode-aware, so the JavaScript patterns have to be too.
const NOT_WORD = /[^\p{L}\p{N}_\s]/gu;
const TOKEN = /[\p{L}\p{N}_]{2,}/gu;

export function cleanText(text: string): string {
  return text
    .toLowerCase()
    .replace(/<.*?>/g, '')
    .replace(/http\S+|www\S+/g, 'httplink')
    .replace(/\p{Nd}+/gu, 'num')
    .replace(NOT_WORD, '');
}

export function classify(text: string, model: SpamModel): SpamResult {
  const counts = new Map<string, number>();
  for (const [token] of cleanText(text).matchAll(TOKEN)) {
    if (Object.hasOwn(model.terms, token)) counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  let squared = 0;
  const parts: { term: string; effect: number }[] = [];
  for (const [term, count] of counts) {
    const [idf, weight] = model.terms[term];
    const value = count * idf;
    squared += value * value;
    parts.push({ term, effect: value * weight });
  }
  const norm = Math.sqrt(squared) || 1;
  let score = model.bias;
  for (const part of parts) {
    part.effect /= norm;
    score += part.effect;
  }
  parts.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
  return { score, isSpam: score > 0, known: parts.length, words: parts };
}
