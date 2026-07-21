# Studybook Reader - Design Spec

**Date:** 2026-07-20  
**Status:** Approved for planning  
**Product:** Private web app that reads Class 8 textbooks aloud with synced highlighting for children who need to follow along.

## Goals

- Help children follow textbook content while it is read aloud.
- Provide large, easy controls: play, pause, speed, previous/next.
- Support highlight modes: sentence (default), line, and word.
- Default to a clean reader view; allow switching to the real PDF page view.
- Start as a private prototype; later add family/classroom login.
- Not for sale. Books are public textbooks already in `books/`.

## Non-goals (v1)

- User accounts / authentication
- Paid cloud neural voices
- Pre-generated audio files
- Manual reading-order editor UI
- Offline PWA packaging (follow-on)
- Selling or distributing the app commercially

## Constraints and decisions

| Topic | Decision |
| --- | --- |
| PDF type | Mostly selectable text (not OCR-first) |
| Platform | Browser web app (usable anywhere via URL) |
| Voice (v1) | Free Web Speech API; upgrade path later |
| Highlight modes | Sentence (default), line, word - user selectable |
| Access (v1) | Private prototype for the builder |
| Access (later) | Family/classroom login |
| Reader default | Clean extracted-text reader |
| Alternate view | Original PDF page with highlight overlay |
| First book to prove pipeline | `books/Class 8/English_2024_Edition.pdf` |

## Approach chosen

**Preprocessed books + browser reader**

Alternatives considered:

1. **Browser-only PDF parsing** - fastest, but unreliable reading order and weaker sync.
2. **Preprocessed books + browser reader (chosen)** - one-time prep produces structured text + coordinates; best sync and dual views for fixed textbooks.
3. **Cloud speech / document APIs** - best voice quality and Tamil; deferred due to cost and backend complexity.

Existing tools (Edge Read Aloud, Acrobat, Immersive Reader, etc.) can help some students today, but do not give us the child-friendly controls and dual-view experience we want.

## Architecture

Two parts:

### 1. Book preparation tool

- Runs locally against PDFs under `books/`.
- Extracts pages, lines, words, and bounding boxes from selectable text.
- Groups units into sentences and lines.
- Writes prepared JSON / metadata consumed by the web app.
- Re-runnable when a PDF is updated.

### 2. Responsive web app

- Library of prepared books.
- Clean reader (default) and PDF page view (toggle).
- Web Speech API behind a `SpeechEngine` interface.
- Synced highlighting for sentence / line / word modes.
- Local progress and preferences (`localStorage`).
- Static hosting for the private prototype (no database in v1).

```text
books/*.pdf  -->  prep tool  -->  prepared book JSON + index
                                         |
                                         v
                              React web app (library + reader)
                                         |
                                         v
                              SpeechEngine (Web Speech API now;
                              cloud / pre-gen later)
```

## Child-facing experience

### Library

- Large tiles for Class 8 books.
- Open last saved position when a book is selected.

### Clean reader (default)

- Large text, generous spacing.
- Clear highlight on the current unit.
- Bottom controls: Play/Pause, Slow/Fast, Previous/Next.
- Mode selector: Sentence / Line / Word (Sentence default).
- Toggle: switch to "Book page" (PDF view).

### PDF view

- Real textbook page via PDF.js.
- Same playback position and highlight mapping as clean reader.
- Same control bar so children do not relearn the UI.
- Toggle back to clean reader.

### Defaults

- Speech rate slightly under 1.0 (kid-friendly).
- Large hit targets.
- Persist book, page, highlight mode, and speed on the device.

## Speech and highlight sync

### SpeechEngine

- v1 implementation: browser Web Speech API.
- Interface isolates rate, pause/resume, language, and boundary callbacks so neural or pre-generated audio can replace it later.
- Rate range approximately 0.6x to 1.2x.
- Language from book metadata (English books use English; Tamil book uses Tamil when a voice is available).

### Modes

- **Sentence (default):** speak one sentence at a time; highlight that sentence. Most reliable cross-browser.
- **Line:** speak/highlight one visual line from prepared data.
- **Word:** prefer `boundary` events in Chromium; otherwise estimate timing from speech rate. May be imperfect in Safari/Firefox.

### Navigation

- Play / Pause from current unit.
- Previous / Next by selected unit size.
- Tap a unit in the clean reader to start from there.

### Accepted v1 limits

- Exact karaoke-style word sync is best in Chrome/Edge.
- Multi-column / table / caption pages may need prep fixes for reading order.
- Diagrams remain in PDF view; clean reader focuses on text.

## Prepared book data

Conceptual shape (exact schema finalized in implementation plan):

- **Book:** id, title, class, language, path to original PDF.
- **Pages:** page number, width/height.
- **Words:** ordered list with text and PDF bounding boxes.
- **Lines / sentences:** ranges (or lists of word ids) over the word sequence.

App loads:

- A lightweight library index of prepared books.
- One book's prepared JSON when reading.
- The original PDF only when PDF view is needed (or for overlay coordinates).

Reading during playback does **not** re-parse PDFs live for text order.

Output location (illustrative): `books/Class 8/prepared/` plus a library index file the app can load.

## Tech stack

| Layer | Choice |
| --- | --- |
| Web app | React + TypeScript (Vite) |
| PDF rendering | PDF.js |
| Speech (v1) | Web Speech API via `SpeechEngine` |
| Prep tool | Node.js script using PDF.js (or equivalent) for text + coordinates |
| Client storage | `localStorage` |
| Hosting (v1) | Static site (local or private deploy) |

## v1 scope

Must have:

- Prep pipeline proven on English book, then run for remaining Class 8 PDFs.
- Library UI.
- Clean reader + PDF view toggle.
- Play / Pause / Speed / Previous / Next.
- Highlight modes: Sentence (default), Line, Word.
- Persist position and settings locally.

Later:

- Login for family/classroom.
- Cloud neural voices (especially stronger Tamil).
- Pre-generated narration assets.
- Manual reading-order correction UI.
- PWA / offline install.

## Success criteria

- A child can open a book in the browser, press Play, and follow highlighted text without adult help for basic controls.
- Switching between clean reader and PDF view keeps the same place in the book.
- Sentence mode works reliably in a modern Chromium browser.
- Prep can be re-run for a new or updated PDF without app code changes.

## Open follow-ups (implementation, not blockers)

- Exact prepared JSON schema field names.
- How aggressively to filter headers/footers during prep.
- Tamil voice quality fallbacks when no Tamil Web Speech voice is installed.
- Private deploy target (e.g. local only vs password-protected host).
