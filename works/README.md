# Project pages as JSON

Every project page is built the way Halo & Ribbon is: a title card, one or more parts, a reflection card, and the legal lines above the Previous / Next buttons. Each page is one JSON file in this folder.

| File | What it is |
|---|---|
| `halo-ribbon.json` | The live Halo & Ribbon page, as JSON. Rendering it gives back the page exactly. |
| `_template.json` | A blank one-part page with every kind of block, filled with placeholder text. Copy it to start a new work. |
| `work.schema.json` | What each field means. Editors such as VS Code show these notes as you type and flag mistakes. |

## Adding a work

1. Copy `_template.json` to `<slug>.json`. Use the slug the work's cover sketch already has in the grid (`data-slug`), e.g. `viso`, `glub-lamp`.
2. Set `section` (`physical`, `digital` or `frames`), then fill in the text.
3. Put the pictures and videos in `assets/work/<slug>/`, and point each `src` at them.
4. Delete the blocks you don't need, and repeat any you want more of. Order is up to you.
5. Run `python3 tools/work_json.py apply works/<slug>.json`. It adds the page to `index.html` (or replaces it) and sets the legal lines in `js/home.js`.
6. Build and seal as usual.

## Parts

- **One part:** a plain case study, with no switch at the top.
- **Two or more parts** (like Halo and Ribbon): the switch, the card flip between parts and the "Continue to …" button all come automatically. Give each part one hero picture in `head.heroes`.

## Blocks

| `type` | Looks like | Used in Halo & Ribbon for |
|---|---|---|
| `split` | Text beside a picture or video; `reverse` swaps sides | Overview, The brief |
| `stats` | Dark tiles with big numbers | Highlights |
| `cards` | Small grey cards, `columns` per row | Goals |
| `steps` | Numbered steps (numbers added for you), optional `strip` of pictures | Process |
| `table` | Two columns, e.g. We found / So we | Iterations |
| `tech` | Spec value, title, line, one picture or two side by side | Technical highlights |
| `details` | Picture cards with a title and a line | Details |
| `retro` | The black closing block: final shots, then Looking back | In stores, Looking back |

## Media

- `focus` is the crop point (`"50% 30%"`).
- `height` is in design pixels; the page scales it.
- `wide` spans the row.
- `contain` shows the whole picture uncropped, for drawings.
- Videos are muted and loop, and play only while on screen.

The grid cover (`card`) is recorded so the page and its card stay together. `apply` does not change the grid itself.

## Checks

`python3 tools/work_json.py check index.html halo-ribbon` converts the live page to JSON and back, and confirms nothing was lost.
