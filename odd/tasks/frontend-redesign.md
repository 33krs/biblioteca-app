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
- [ ] **T2** (S11) Restore authenticated writes: cookie client and readable CSRF cookie. Inline. Risk: item 2.
- [ ] **T3** (S5) Defect fixes, test first. Inline. Risk: item 1 (deleting stored cover files).
- [ ] **T4** (S1-S3, S6, S7) Tokens, Archivo, primitives, dialog, `DESIGN.md`. Inline.
- [ ] **T5** (S1, S2, S4) Generated covers and shelf. Inline.
- [ ] **T6** (S8) Detail, add, login and reset screens. Inline.
- [ ] **T7** (S9, S12) States, browser checks, Impeccable passes, verifier and native review.

## Log

- **L1** (2026-12-26) User request, verbatim: "Bien, quiero que llevemos el diseño de la pagina y el front a otro nivel, armate un plan para mejorarla utilizando la skin del front-end de anthropic y la de Impeccable(https://github.com/pbakaus/impeccable) para mejorarlo, tambien puedes usar nextlevelbuilder/ui-ux-pro-max-skill de ser necesario para buscar inspiración"
- **L2** (2026-12-26) Approval, verbatim: "apruebo la dirección, continua hasta terminar las fases, si pide revisión Gentle-AI, quiero que la hagas, lo mismo para el verificador independiente"
- **L3** Baseline on `53de87b`: format, lint and typecheck clean; frontend 33 tests pass.
- **L4** Impeccable is installed in the worktree only (`.claude/`, ignored by git). Its launcher script was held by the permission check, so its guides are read directly and its detector runs through `npx impeccable detect`.
