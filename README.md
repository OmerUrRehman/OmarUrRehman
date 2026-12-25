# Omar Ur Rehman: portfolio

Live at https://omar-ur-rehman-portfolio.vercel.app

A static site built with Vite and TypeScript, with no UI framework. All the text is in `index.html`, so it can be read without JavaScript. Two models run in the browser:

- **Spam filter** (`src/lib/spam.ts`): the TF-IDF and linear SVM pipeline from [Email-Spam-Detection](https://github.com/OmerUrRehman/Email-Spam-Detection), exported from scikit-learn.
- **Urdu to Roman Urdu converter** (`src/lib/urdu.ts`): a port of the Python converter used by my voice keyboard.

## The 3D scene

`src/scene` is a small WebGL2 renderer with no 3D library. 2,895 blocks rebuild into a different shape for each project:

- **Spam:** the 1,115 messages of the test set, placed by the score the model gave each one (`src/data/spam-test.json`, scores and labels only).
- **Fraud:** 2,895 payments with 5 frauds, the same rate as the real dataset (492 in 284,807).
- **Speech:** a 60 by 40 mel spectrogram of 2.4 seconds from a FLEURS Urdu test clip (`src/data/speech.json`).

The scene stops when it is off screen, lowers its resolution on slow devices, stays still when reduced motion is requested, and is skipped when WebGL2 is not available.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

`tests/parity.ts` compares both models with their Python originals. Its fixtures contain private test sentences and are not in the repository.

## Credits

Speech and word data: Google FLEURS (CC BY 4.0) and Mozilla Common Voice. Spam data: SMS Spam Collection. Fonts: Archivo and Noto Nastaliq Urdu (SIL Open Font License).
