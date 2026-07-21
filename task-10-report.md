# Task 10 Report: Clean reader + control dock

## Implemented

- Added a page-grouped clean reader with word spans, range highlighting, click/keyboard navigation, and reduced-motion-aware centering.
- Added the chalkboard control dock, playback/speed controls, highlight mode picker, and Easy text / Book page toggle.
- Replaced the reader placeholder with prepared-index loading, prepared-book loading, shared playback state, Web Speech, and a Task 11 book-page placeholder.
- Added focused component tests and updated the reader-route integration test.

## Verification

- `npm test` ù 28 tests passed.
- `npm run lint` ù passed.
- `npm run build` ù passed.
- Chrome speech playback was not manually exercised in this agent environment.

## Fix: ControlDock touch targets

- Set `.dock-button` and `.dock-chip` to `min-width` and `min-height: var(--control-min)` (56px); removed redundant overrides on `.dock-button--play`.
- Re-ran `npm test` in `web/`.
