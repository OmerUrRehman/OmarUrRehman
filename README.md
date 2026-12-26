# Omar Ur Rehman: portfolio

Live at https://omar-ur-rehman-portfolio.vercel.app

Each project is shown as a hand-knotted carpet made from its own data. One knot is one real record.

- **Name and fraud:** card payments from the public dataset of 284,807. Colour and shade show the amount. The raised threads are the 492 frauds.
- **Spam filter:** the 1,115 messages of the test set, placed by the score the model gave each one. The coloured tufts are its 13 mistakes.
- **Urdu voice keyboard:** a mel spectrogram of 2.4 seconds from a FLEURS Urdu test clip.

The site is static, built with Vite, and uses no UI or 3D library. All the main text is in `index.html`, so it can be read without JavaScript.

## Code

- `src/rug.js`: WebGL2 renderer. The pile is a few thin slabs, and the shader steps through each one until it meets a knot.
- `src/scenes.js`: the shape, camera and light for each page.
- `src/live.js`: page movement (one scroll moves one page), close-ups, the project list and the two live models.
- `src/pictures.js`: the same carpets as recorded clips (`public/clips`) and finished pictures (`public/stills`), for browsers that draw without a graphics chip.
- `tools/record.mjs` and `tools/encode.py`: make those clips and pictures from the live carpets. Run them again after changing a carpet or a camera.
- `src/lib/spam.ts`: the TF-IDF and linear SVM pipeline from [Email-Spam-Detection](https://github.com/OmerUrRehman/Email-Spam-Detection), exported from scikit-learn.
- `src/lib/urdu.ts`: a port of the Python converter from Urdu to Roman Urdu used by my voice keyboard.
- `public/tex`: the carpets. Red is the shade of grey, green is the amount of colour and alpha is the height of the pile. Files ending in `A` hold the payment amount behind each knot.

While things move it draws a light picture. When they stop, it draws a sharp one a few strips at a time and then stops drawing. It lowers its resolution on slow devices and removes the movement when reduced motion is requested. Without a graphics chip, computers play the recorded clips, or slide between pictures if even that is too slow, and narrow windows get a plain page.

## Run it

```
npm install
npm run dev
npm test
npm run build
```

`tests/parity.ts` compares both models with their Python originals. Its fixtures contain private test sentences and are not in the repository.

The previous version of this site is saved under the tag `previous-3d-version`.

## Credits

Card payments: Machine Learning Group, ULB. Spam data: SMS Spam Collection. Speech and word data: Google FLEURS (CC BY 4.0) and Mozilla Common Voice. Fonts: Rakkas and Readex Pro (SIL Open Font License).
