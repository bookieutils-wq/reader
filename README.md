# Studybook

Studybook is a browser-based read-along library for Class 8 textbooks. Its **Notebook & Chalk** theme uses a playful school aesthetic with large, clear reading controls.

## Prepare a book

Install the prep tool once:

```bash
cd tools/prep
npm install
```

Then prepare a PDF:

```bash
npm run prepare-book -- \
  --pdf "../../books/Class 8/English_2024_Edition.pdf" \
  --id class-8-english \
  --title "English" \
  --class "Class 8" \
  --lang en-IN \
  --public-pdf "/books/Class%208/English_2024_Edition.pdf" \
  --out "../../web/public/prepared"
```

The command writes the prepared book JSON and updates `web/public/prepared/index.json`. Make sure the PDF is also available under `web/public/books/` at the URL passed to `--public-pdf`. Omit `--max-pages` for a full preparation; add `--max-pages N` only for a limited test run.

## Run locally

```bash
cd web
npm install
npm run dev
```

Open the local URL printed by Vite. Chrome is recommended for the most accurate word-by-word speech synchronization, and a Chrome smoke test of speech playback is recommended before release.
