---
name: Mi biblioteca
description: A personal bookshelf that prints its own paperback series
colors:
  wall: '#E6EBE8'
  surface: '#F7F9F8'
  ink: '#1B2B29'
  soft: '#52625F'
  edge: '#6F7F7B'
  cobalt: '#2340A8'
  cobalt-deep: '#1A3183'
  danger: '#A82A1B'
  cover-red: '#C93A28'
  cover-mustard: '#E5AC25'
  cover-green: '#1F6B52'
  cover-pink: '#E79AB0'
typography:
  display:
    fontFamily: 'Archivo Variable, Archivo, system-ui, sans-serif'
    fontSize: '3rem'
    fontWeight: 800
    fontVariation: "'wdth' 125"
  headline:
    fontFamily: 'Archivo Variable, Archivo, system-ui, sans-serif'
    fontSize: '1.875rem'
    fontWeight: 800
  title:
    fontFamily: 'Archivo Variable, Archivo, system-ui, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 700
  body:
    fontFamily: 'Archivo Variable, Archivo, system-ui, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
  label:
    fontFamily: 'Archivo Variable, Archivo, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 600
rounded:
  book: '2px'
  control: '6px'
  dialog: '8px'
components:
  button-primary:
    backgroundColor: '{colors.cobalt}'
    textColor: '#FFFFFF'
    rounded: '{rounded.control}'
    height: '44px'
  button-primary-hover:
    backgroundColor: '{colors.cobalt-deep}'
---

# Design System: Mi biblioteca

## Overview

**Creative North Star: "Your own imprint"**

Any book without a cover image gets one from the reader's own paperback series: two inks, one geometric figure and a title set as large as it fits. The covers carry the color and the personality. Everything around them stays quiet and familiar.

## Colors

- **Wall** is the page. **Surface** is for dialogs and the sign-in form.
- **Ink** is for text and shelf boards. **Soft** is for secondary text.
- **Cobalt** marks actions, selection and focus only. It is never used on a cover.
- **Danger** is for errors and deletion.
- The four cover colors pair up as paper and figure. The pairs, with their text color, live in `COVER_INKS` (`apps/frontend/src/lib/covers.ts`).

## Typography

Archivo is the only family, self-hosted, using its width axis from 62% to 125%. The page title is wide. Cover titles choose their own size and width in `fitTitle`: short titles spread out, long ones condense.

## Layout

- The page is at most 72rem wide and left-aligned.
- Reading status sets the presentation: "Leyendo" as large covers, "Por leer" as covers, "Leído" as spines.
- Searching or filtering shows one row of covers. Below 640px there are no spines.
- Each item draws its own piece of board and the last one extends it, so partial rows still show a full shelf.

## Elevation & Depth

Only books and the status message cast shadows. Dialogs separate from the page with a dimmed backdrop.

## Shapes

Books are almost square-cornered (2px). Controls use 6px. The side panel has no radius.

## Components

- **Cover** (`Cover.tsx`): sized by its container; every measure inside is relative to its width. Falls back to a generated cover if an image fails to load.
- **Dialog** (`Dialog.tsx`): native modal dialog. Mark the first field with `data-autofocus`. The owner decides whether a close request closes it.
- **Buttons and fields**: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-text`, `.label` and `.field` in `apps/frontend/src/styles/index.css`. Minimum height is 44px.
- **Motion**: opening a book moves its cover from the shelf to the panel with a view transition. Books rise on hover and focus. Reduced motion turns both off.

## Do's and Don'ts

### Do:

- **Do** let covers be the only saturated color on the shelf, apart from cobalt actions.
- **Do** check new cover inks for 4.5:1 text contrast.
- **Do** show an error next to the control that failed.

### Don't:

- **Don't** cut a title to make it fit; reduce its size or width. The only exceptions are titles over 110 characters on a cover and over 58 on a spine, which end in an ellipsis. The full title stays in the button's accessible name and in the panel.
- **Don't** add wood textures, gold accents or handwriting fonts.
- **Don't** add a second typeface.
