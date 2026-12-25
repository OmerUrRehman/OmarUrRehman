# Omar Ur Rehman: portfolio

Live at https://omar-ur-rehman-portfolio.vercel.app

A static site built with Vite and TypeScript, with no UI framework. All the text is in `index.html`, so it can be read without JavaScript. Two models run in the browser:

- **Spam filter** (`src/lib/spam.ts`): the TF-IDF and linear SVM pipeline from [Email-Spam-Detection](https://github.com/OmerUrRehman/Email-Spam-Detection), exported from scikit-learn.
- **Urdu to Roman Urdu converter** (`src/lib/urdu.ts`): a port of the Python converter used by my voice keyboard.

The hero animation (`src/hero.ts`) is plain WebGL.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

`tests/parity.ts` compares both models with their Python originals. Its fixtures contain private test sentences and are not in the repository.

## Credits

Speech and word data: Google FLEURS (CC BY 4.0) and Mozilla Common Voice. Spam data: SMS Spam Collection. Fonts: Familjen Grotesk, Instrument Sans and Noto Nastaliq Urdu (SIL Open Font License).
