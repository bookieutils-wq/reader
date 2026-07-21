# Studybook

Studybook is a browser-based read-along library for Class textbooks. Its **Notebook & Chalk** theme uses a playful school aesthetic with large, clear reading controls.

## Folder layout

Put PDFs under `books/<Class Name>/`:

```text
books/
  catalog.json          # optional metadata overrides
  Class 8/
    English_2024_Edition.pdf
    Mathematics_English_2025_Edition.pdf
    ...
  Class 7/              # add more classes the same way
    English.pdf
```

Then generate prepared reading data (and public PDF symlinks) with the library script.

## Prepare the whole library

```bash
cd tools/prep
npm install
npm run prepare-library
```

Useful flags:

| Flag | Meaning |
| --- | --- |
| `--class "Class 7"` | Only prepare one class folder |
| `--skip-existing` | Skip books that already have prepared JSON |
| `--max-pages 20` | Quick test run (limited pages) |
| `--catalog ../../books/catalog.json` | Metadata overrides (default path) |
| `--books ../../books` | Source PDF root |
| `--out ../../web/public/prepared` | Output prepared JSON |

### Optional catalog overrides

Auto-discovery builds ids/titles/languages from folder + filename. To control names precisely (recommended for stable ids), edit `books/catalog.json`:

```json
[
  {
    "pdf": "Class 7/English.pdf",
    "id": "class-7-english",
    "title": "English",
    "classLabel": "Class 7",
    "language": "en-IN"
  }
]
```

Tamil books should use `"language": "ta-IN"`.

### Prepare a single PDF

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

## Run locally

```bash
cd web
npm install
npm run dev
```

Open the local URL printed by Vite. Chrome is recommended for the most accurate word-by-word speech synchronization, and a Chrome smoke test of speech playback is recommended before release.

## Deploy to GitHub Pages

The workflow at `.github/workflows/deploy-pages.yml` deploys the app whenever `main` is pushed.

1. Push this repository to a **public GitHub repository** (required for free GitHub Pages).
2. Open **Settings → Pages** in GitHub.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push `main`, or manually run **Deploy Studybook to GitHub Pages** from the Actions tab.

The workflow installs and tests `web/`, builds `web/dist/`, and publishes that self-contained directory. Vite uses relative asset paths so the app works under a project URL such as `https://USERNAME.github.io/studybook/`.

## Current Class 8 status

All Class 8 textbooks under `books/Class 8/` are already fully prepared (full page counts) in `web/public/prepared/`. Adding another class is: drop PDFs into `books/Class N/`, add catalog entries if you want, then run `npm run prepare-library -- --class "Class N"`.
