# Florifly

Florifly is a custom jewelry studio site for Bergen County, New Jersey. Pieces are made in sterling silver or 14k gold. The public site is a necklace design studio: a customer shapes a necklace in 3D, then sends the design to the studio. Finished-design orders are saved and emailed to the studio inbox for printing.

The site is a Next.js app. It is published as a private Grok Build app, so a visitor has to sign in to Grok Build before any page or API route is served. It has its own Postgres database. The host sets `DATABASE_URL` for the build and the running app.

## What the site does

- **Studio** (`/`): design a necklace in the browser. Choose a template or set the style, metal, finish, chain, length, pendant shape, size, thickness, stone, and lettering. The viewer shows the piece on a white background. Drag to turn and scroll to zoom. The weight shown is the pendant, bail, and setting, before the chain.
- **Pieces** (`/pieces`): browse pieces imported by the studio. Each piece has a name, description, price, sizes, and custom options, plus a 3D preview.
- **Admin** (`/admin`): the studio signs in, imports a piece package, and edits every field on the site.
- **Contact** and **Privacy**: studio contact details, and how a submitted design is used.

`/design` redirects to the studio.

## Necklace studio

The studio is necklace-only. Styles are pendant, solitaire, nameplate, and charm. Chains are cable, curb, rope, box, and paperclip. Metals are sterling silver and 14k gold. Finishes are polished, brushed, and hammered.

The solid model is built with Manifold. The chain is drawn for the preview and is specified for assembly; the print file is the pendant, bail, and setting. Lettering on a pendant is raised, not cut through the plate.

A pendant can have a hollow back when it has a plate, is at least 1.4 mm thick, and the outline inset by 0.8 mm stays wider than 2 mm. The pocket follows the pendant outline, leaves a 0.7 mm front face, and stays clear of the bail so the join stays solid. If those limits are not met, the Studio shows why and treats the back as solid. Solitaire settings have no plate, so they stay solid.

Sending a design posts the sanitized design to `/api/orders`. The order is stored before email is attempted. The studio receives the design details and an STL. A missing database fails the request in production instead of keeping the order only in memory. Order posts are limited by body size and by recent submissions.

## Imported pieces

A new piece, starting with a ring, is not drawn by the necklace studio. It is imported as a package the studio can ask a model to create, then edit by hand.

The package is one zip file containing:

- `piece.json`, with the name, description, price, sizes, and customizations
- the model named in that file, usually `model.step`
- an optional stone model, drawn as a gem on the piece page

`.step`, `.stp`, and `.stl` are accepted. Units are millimeters. The full format is in [`docs/piece-package.md`](docs/piece-package.md), and the same format is shown on the Admin page.

Admin sign-in uses the server settings `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Those values are not stored in this repository. After import, Admin can change the name, kind, description, price, how many are available, whether the piece is shown, modeled size, size list, customizations, and the model file. Admin can also delete a piece. A ring preview scales from the modeled inner diameter to the selected size. A customer buys by emailing the studio from the piece page. The email includes the selected size and options.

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
