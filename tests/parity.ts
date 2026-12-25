/**
 * Full comparison of the browser models with the Python originals.
 *   node --experimental-strip-types tests/parity.ts <spam|short|exact> <fixture.json>
 * The fixtures hold private test sentences, so they are not in the repository.
 */
import { readFileSync } from 'node:fs';
import { classify } from '../src/lib/spam.ts';
import { Converter, type Spelling } from '../src/lib/urdu.ts';

const [which, fixturePath] = process.argv.slice(2);
const data = (name: string) => readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
let different = 0;

if (which === 'spam') {
  const model = JSON.parse(data('spam-model.json'));
  let largest = 0;
  fixture.m.forEach((text: string, i: number) => {
    const { score } = classify(text, model);
    const gap = Math.abs(score - fixture.s[i]);
    largest = Math.max(largest, gap);
    if (gap > 0.005 || score > 0 !== fixture.s[i] > 0) {
      if (different++ < 4) console.log(gap.toFixed(4), JSON.stringify(text).slice(0, 120));
    }
  });
  console.log(`spam: ${fixture.m.length} messages, ${different} different, largest score gap ${largest.toFixed(5)}`);
} else {
  const files = which === 'exact' ? ['dictionary.tsv', 'dictionary_exact.tsv'] : ['dictionary.tsv'];
  const converter = new Converter(files.map(data), data('english_words.tsv'), which as Spelling);
  fixture.lines.forEach((line: string, i: number) => {
    const c = converter.convert(line);
    const got = [c.text, c.unknown.join(','), c.ambiguous.join(','), c.english.join(',')].join('\t');
    if (got !== fixture[which][i] && different++ < 4) {
      console.log(JSON.stringify(line), '\n  python', JSON.stringify(fixture[which][i]), '\n  js    ', JSON.stringify(got));
    }
  });
  console.log(`urdu ${which}: ${fixture.lines.length} lines, ${different} different`);
}
process.exitCode = different ? 1 : 0;
