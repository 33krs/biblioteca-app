# Frontend redesign

Objective: replace the visual identity of the frontend and fix the usability defects found while auditing it. Branch: `feat/frontend-redesign`, from `origin/main` `53de87b`.
Delivery strategy: `ask-on-risk`. Tests: `npm run test:frontend`, `npm run test:backend` (disposable `_test` database), full gate `npm run quality`.

## Specs

- **S1** Direction approved by the user: "Tu propia editorial". "cada libro sin portada recibe una tapa tipográfica, como si fuera de una misma colección. El resto queda sobrio."
- **S2** "solo Archivo, que es variable. Los títulos largos se condensan en vez de cortarse."
- **S3** "pared clara y fría `#E6EBE8`, tinta `#1B2B29`, acciones en cobalto `#2340A8`. Tapas en rojo, mostaza, verde y rosa." Text pairs meet 4.5:1.
- **S4** "\"Leyendo\" va arriba con tapas grandes, \"Por leer\" en grilla y \"Leído\" como lomos. Al buscar o filtrar, todo pasa a grilla." On phones: "en el celular usaría tapas" instead of spines.
- **S5** Defects: horizontal overflow at 390px; a failed save removes every book from the page; Escape does not close the panel and focus stays behind it; cover titles are clipped; saving an unrated book sends `rating: 0`, which the API rejects; "Quitar" portada sends a field the API does not support; delete has no confirmation; the add dialog closes without waiting for the response.
- **S6** Base: install Impeccable, write `PRODUCT.md` and `DESIGN.md`.
- **S7** System: colors, type, buttons, fields and accessible dialogs.
- **S8** Screens: book detail, add book, login and password reset.
- **S9** Close: empty, loading and error states, then Impeccable critique, audit and polish; check 375, 768 and 1280px.
- **S10** "Mantengo React, Tailwind 3 y los textos en español. El backend solo lo tocaría para arreglar \"Quitar\" portada."
- **S11** (found during T2, needed by S5) No shelf mutation works on `main`: the API requires a CSRF header the frontend never sends. PR #6 (`e054829`) fixed the client but was merged into `feat/secure-authentication-backend`, not `main`. The CSRF cookie also uses `path=/api`, so `document.cookie` cannot read it from `/`.
- **S12** "si pide revisión Gentle-AI, quiero que la hagas, lo mismo para el verificador independiente".

## Tasks

- [x] **T1** (S6) Base: worktree, Impeccable, `PRODUCT.md`. Inline.
- [x] **T2** (S11) Restore authenticated writes: cookie client and readable CSRF cookie. Inline. Risk: item 2. Commit: 4690fc7.
- [x] **T3** (S5) Defect fixes, test first. Inline. Risk: item 1 (deleting stored cover files). Commit: b29ee68 (API, store), 3185a27 (add dialog), 868a283 (UI).
- [x] **T4** (S1-S3, S6, S7) Tokens, Archivo, primitives, dialog, `DESIGN.md`. Inline. Commit: 868a283, with T5 and T6.
- [x] **T5** (S1, S2, S4) Generated covers and shelf. Inline. Commit: see T4.
- [x] **T6** (S8) Detail, add, login and reset screens. Inline. Commit: see T4.
- [x] **T7** (S9, S12) States, browser checks, Impeccable passes, verifier and native review. Commit: 1f13a93 and the ones before it.

## Log

- **L1** (2026-12-26) User request, verbatim: "Bien, quiero que llevemos el diseño de la pagina y el front a otro nivel, armate un plan para mejorarla utilizando la skin del front-end de anthropic y la de Impeccable(https://github.com/pbakaus/impeccable) para mejorarlo, tambien puedes usar nextlevelbuilder/ui-ux-pro-max-skill de ser necesario para buscar inspiración"
- **L2** (2026-12-26) Approval, verbatim: "apruebo la dirección, continua hasta terminar las fases, si pide revisión Gentle-AI, quiero que la hagas, lo mismo para el verificador independiente"
- **L3** Baseline on `53de87b`: format, lint and typecheck clean; frontend 33 tests pass.
- **L4** Impeccable is installed in the worktree only (`.claude/`, ignored by git). Its launcher script was held by the permission check, so its guides are read directly and its detector runs through `npx impeccable detect`.
- **L5** RED then GREEN observed for each behavior change: CSRF and logout (5 tests), cover removal and store failures (7), dialogs and shelf (15), registration without a name (1).
- **L6** Independent verifier on `be0d6d5..b29ee68`: S11 passes; S5 passes for the API and store. One blocker, a failed "add book" became silent, is fixed by the new add dialog and pinned by a test. It also found that registering without a name returned 400; fixed.
- **L7** T4, T5 and T6 share one commit. Replacing the tokens breaks every old component at once, so smaller commits would not build.
- **L8** Browser flow on the real API at 375, 768 and 1280px: no horizontal overflow, no control under 44px, no unexpected console errors. 18 difficult titles measured in Chromium stay inside their covers and spines.
- **L9** Impeccable detector on rendered shelf and detail: only `cramped-padding` on covers, a false positive; the text is absolutely positioned with a 9% inset.
- **L10** Native review 1, `be0d6d5..b29ee68`: one blocker, no retry after a failed add. Fixed in `3185a27`, reviewed again and approved. The later commits were rebased onto that fix, so their hashes changed.
- **L11** Native review 2, `3185a27..d0a0630`: one blocker, a book added before the shelf finished loading could disappear. Fixed in the next commit, validated and approved.
- **L12** Two non-blocking findings fixed: retrying a failed save sent the old text, and retry was offered for a cover that is too large. That commit was assessed as medium risk, so no review was due.
- **L13** Found while checking the states: the header said the shelf was empty while loading or after a failure, and books stayed in memory after logout, visible to the next account. Both fixed with tests.
- **L14** Known and left as is: deleting a book leaves its uploaded cover file on disk. This was already the case before the redesign.
- **L15** Final independent verification: no blockers. Its focus and rejected-cover notes are fixed in `1f13a93`, checked in Chromium.
- **L16** Impeccable critique, audit and polish were applied by reading their guides, in one context without the two separate reviewers the critique asks for. The launcher script was not run: the permission check paused it. The detector ran through `npx impeccable detect`: no findings in the source or on the sign-in page.
- **L17** Accepted: titles over 110 characters on a cover or 58 on a spine, and long author names, end in an ellipsis. Reloading while the server is down still shows the sign-in screen, as before the redesign.
- **L18** A stop check held phase 6 open because L16 ran the critique in one context. Rerun as the guide asks, with two isolated reviewers: design review 26/40 (specific to this product), technical audit 16/20, no P0, all 72 detector hits false positives (`cramped-padding` on covers).
- **L19** Fixed in `ca0e8df`, test first: accent-insensitive search; "no results" with a filter active; a new book hidden by the filter; typed text dropped by the add dialog; a save reported with no changes; focus lost on sign-in modes, submit, filters, rating and cover removal; search results and cover changes not announced; sticky footer covering the focused field; overflow at 200% text on phones; rating shown only by fill; logout as an icon only; two add buttons on an empty shelf; board stepped by a pixel; copy errors. Chromium: no overflow at 320 and 375px with 200% text, no field covered at 1280x600, 375x667 and 320x640. 95 frontend tests, format, lint, types and build pass. Backend unchanged.
- **L20** Not done, because they add features or touch deployment, outside S1-S12: editing title or author, choosing the status while adding, duplicate warning, undo after delete, ratings on the shelf, sorting, nginx compression. Left as is: similar colors on neighboring covers, small or truncated author names on covers, the 401 logged when signed out, color literals in CSS.
- **L21** The critique snapshot was not saved: storing it needs the launcher script that the permission check held. Since `5aa4e85` the pending changes are medium risk and under budget, so no native review was due.
