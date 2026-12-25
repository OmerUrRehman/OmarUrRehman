// A small check that runs without private data. tests/parity.ts does the full comparison.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify } from '../src/lib/spam.ts';
import { Converter } from '../src/lib/urdu.ts';

const data = (name: string) => readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8');
const model = JSON.parse(data('spam-model.json'));
const short = new Converter([data('dictionary.tsv')], data('english_words.tsv'), 'short');

assert.equal(classify('Congratulations! You have won a free prize. Call now to claim your cash.', model).isSpam, true);
assert.equal(classify('Are we still meeting for lunch tomorrow?', model).isSpam, false);
assert.equal(classify('', model).known, 0);
assert.equal(short.convert('آپ کیسے ہیں؟').text, 'aap kaise hain?');
assert.match(short.convert('میں نے کہا').text, /^main /);
assert.match(short.convert('گھر میں').text, / mein$/);
for (const s of ['میں کل آفس جا رہا ہوں، آپ کیسے ہیں؟', 'مجھے کل میٹنگ کا وقت بتا دیں', 'آج موسم بہت اچھا ہے', 'تھینک یو، میں گھر پہنچ گیا ہوں']) {
  const c = short.convert(s);
  console.log(c.text, '| guessed:', c.pieces.filter((p) => p.source === 'rules').map((p) => p.text).join(', ') || 'none');
}
for (const s of ['URGENT! Your mobile number was awarded a bonus. Text WIN to claim', 'Can you call me when you get home?']) console.log(classify(s, model).score.toFixed(2), s);
console.log('ok');
