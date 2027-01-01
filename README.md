# Florifly

Florifly is a custom jewelry studio site for Bergen County, New Jersey. Pieces are made in sterling silver or 14k gold. The public site is a shop: visitors browse the pieces the studio posts, add them to a cart, and place a demo order. Demo orders are saved and emailed to the studio inbox, and no payment is taken.

The site is a Next.js app. It is published as a public Grok Build app. It has its own Postgres database. The host sets `DATABASE_URL` for the build and the running app.

## What the site does

- **Home** (`/`): the pieces for sale. The necklace design studio is no longer linked from the site; its code is still in `components/Studio.tsx`.
- **Studio** (not linked): design a necklace in the browser. Choose a template or set the style, metal, finish, chain, length, pendant shape, size, thickness, stone, and lettering. The viewer shows the piece on a white background. Drag to turn and scroll to zoom. The weight shown is the pendant, bail, and setting, before the chain.
- **Piece pages** (`/pieces/<name>`): each piece has a name, description, price, sizes, and custom options, plus a 3D preview and an Add to cart button. `/pieces` redirects home.
- **Cart** (`/cart`): the cart is kept in the browser. Placing a demo order posts it to `/api/shop-orders`, which prices every line again from the published piece, checks sizes, options, and how many are available, saves the order in `shop_orders`, and emails the studio.
- **Admin** (`/admin`): the studio signs in, imports a piece package, and edits every field on the site.
- **Contact** and **Privacy**: studio contact details, and how a submitted design is used.

`/design` redirects home.

## Necklace studio

The studio is necklace-only. Styles are pendant, solitaire, nameplate, and charm. Chains are cable, curb, rope, box, and paperclip. Metals are sterling silver and 14k gold. Finishes are polished, brushed, and hammered.

The solid model is built with Manifold. The chain is drawn for the preview and is specified for assembly; the print file is the pendant, bail, and setting. Lettering on a pendant is raised, not cut through the plate.

A nameplate can drop its back plate, so the letters are the piece. Cut-out names take 3 to 10 characters with capitals 8 to 12 mm tall, 1.2 mm thick in silver and 1.0 mm in gold. Letters are thickened up to 0.35 mm a side to reach a 0.8 mm stroke, and dots are tied to their stems. Serif, Sans, and Armenian sit on a 0.8 mm bar; Script and Brush get the bar only when their letters don't join. A 3 mm jump ring goes on each end. The build warns about strokes under 0.8 mm and gaps under 0.6 mm, and refuses a name that is not one solid piece.

Lettering accepts Armenian (U+0530 to U+058F and the ligatures at U+FB13 to U+FB17) in Noto Serif Armenian and Noto Sans Armenian, under the SIL Open Font License in `licenses/noto-armenian-OFL.txt`. Their outlines are in `lib/engine/glyphs-armenian.json`, which the browser downloads only when Armenian is typed. Both glyph files come from `node scripts/build-glyphs.mjs`. A letter the font cannot draw is reported, not skipped.

A pendant can have a hollow back when it has a plate, is at least 1.4 mm thick, and the outline inset by 0.8 mm stays wider than 2 mm. The pocket follows the pendant outline, leaves a 0.7 mm front face, and stays clear of the bail so the join stays solid. If those limits are not met, the Studio shows why and treats the back as solid. Solitaire settings have no plate, so they stay solid.

Sending a design posts the sanitized design to `/api/orders`. The order is stored before email is attempted. The studio receives the design details and an STL. A missing database fails the request in production instead of keeping the order only in memory. Order posts are limited by body size and by recent submissions.

## Imported pieces

A new piece, starting with a ring, is not drawn by the necklace studio. It is imported as a package the studio can ask a model to create, then edit by hand.

The package is one zip file containing:

- `piece.json`, with the name, description, price, sizes, and customizations
- the model named in that file, usually `model.step`
- an optional stone model, drawn as a gem on the piece page

In a STEP model, parts whose names start with a gem, such as `ruby-1` or `diamond-2`, or with `enamel`, are drawn in the color the file gives them. Everything else is drawn as metal. `samples/fluted-trio-ring.zip` is an example, built by `cad/three-bead-ring/build-ring.py`. Four more rings are built by `cad/cocktail-rings/build-rings.py`.

`.step`, `.stp`, and `.stl` are accepted. Units are millimeters. The full format is in [`docs/piece-package.md`](docs/piece-package.md), and the same format is shown on the Admin page.

Admin sign-in uses the server settings `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Those values are not stored in this repository. After import, Admin can change the name, kind, description, price, how many are available, whether the piece is shown, modeled size, size list, customizations, and the model file. Admin can also delete a piece. A ring preview scales from the modeled inner diameter to the selected size. A customer adds the piece to the cart with the chosen size and options.

Imported models, preview meshes, and piece fields are stored in Postgres. Uploaded files are not kept on the app server's disk, because that disk is cleared when the server restarts.

## Local development

```bash
npm install
npm run dev
npm test
npm run build
```

With `DATABASE_URL` unset, local runs use PGlite in `.pglite/`. Do not commit that folder. Production refuses to start without `DATABASE_URL`.

Useful checks: `npx tsc --noEmit`, `npx vitest run`, and `npm run build`.

## Necklace box

`cad/necklace-box/` holds a printable shipping box for one necklace: base, snap lid, and insert. The lid carries the Florifly wordmark. Closed size is 124 × 124 × 28.4 mm. Print notes are in `cad/necklace-box/README.md`. These files are for printing the box. They are not a page on the website.

## What this repository is not

There is no desktop executable. Florifly is the website.
