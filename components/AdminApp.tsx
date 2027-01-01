"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RING_PACKAGE_EXAMPLE, type PieceCustomization, type PieceParams, type PieceRecordLike } from "@/lib/pieces/admin-types";

type PieceRecord = PieceRecordLike;

const emptyPiece = (): PieceParams => structuredClone(RING_PACKAGE_EXAMPLE);

export function AdminApp() {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pieces, setPieces] = useState<PieceRecord[]>([]);
  const [selected, setSelected] = useState<PieceRecord | null>(null);
  const [draft, setDraft] = useState<PieceParams>(emptyPiece);
  const [status, setStatus] = useState("");

  async function refresh() {
    const session = await fetch("/api/admin/session").then((response) => response.json()) as { signedIn: boolean; configured: boolean };
    setConfigured(session.configured);
    setSignedIn(session.signedIn);
    if (session.signedIn) {
      const data = await fetch("/api/admin/pieces").then((response) => response.json()) as { pieces: PieceRecord[] };
      setPieces(data.pieces ?? []);
    }
    setReady(true);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json() as { error?: string };
    if (!response.ok) {
      setError(data.error || "Sign in failed.");
      return;
    }
    setPassword("");
    await refresh();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setSelected(null);
    setSignedIn(false);
  }

  async function importPackage(file: File) {
    setStatus("");
    setError("");
    const form = new FormData();
    form.set("package", file);
    const response = await fetch("/api/admin/pieces", { method: "POST", body: form });
    const data = await response.json() as { error?: string; piece?: PieceRecord };
    if (!response.ok || !data.piece) {
      setError(data.error || "The package could not be imported.");
      return;
    }
    setStatus(`Imported ${data.piece.params.name}.`);
    setSelected(data.piece);
    setDraft(data.piece.params);
    await refresh();
  }

  async function removePiece() {
    if (!selected) return;
    if (!window.confirm(`Delete ${selected.params.name}? This removes it from the site.`)) return;
    setError("");
    setStatus("");
    const response = await fetch(`/api/admin/pieces/${selected.id}`, { method: "DELETE" });
    const data = await response.json() as { error?: string };
    if (!response.ok) {
      setError(data.error || "The piece could not be deleted.");
      return;
    }
    setSelected(null);
    setStatus(`Deleted ${selected.params.name}.`);
    await refresh();
  }

  async function save() {
    if (!selected) return;
    setError("");
    setStatus("");
    const form = new FormData();
    form.set("piece", JSON.stringify(draft));
    const model = (document.getElementById("replace-model") as HTMLInputElement | null)?.files?.[0];
    if (model) form.set("model", model);
    const stone = (document.getElementById("replace-stone") as HTMLInputElement | null)?.files?.[0];
    if (stone) form.set("stone", stone);
    const response = await fetch(`/api/admin/pieces/${selected.id}`, { method: "PATCH", body: form });
    const data = await response.json() as { error?: string; piece?: PieceRecord };
    if (!response.ok || !data.piece) {
      setError(data.error || "The piece could not be saved.");
      return;
    }
    setSelected(data.piece);
    setDraft(data.piece.params);
    setStatus("Saved.");
    await refresh();
  }

  if (!ready) return <p className="hint">Loading admin…</p>;

  if (!signedIn) {
    return (
      <form className="admin-card" onSubmit={login}>
        <h1>Admin</h1>
        <p className="hint">Sign in to import a piece package and edit it.</p>
        {!configured ? <p className="note warn">Admin login is not configured yet.</p> : null}
        <div className="field">
          <label htmlFor="admin-email">Email</label>
          <input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        </div>
        {error ? <p className="note warn">{error}</p> : null}
        <button className="btn" type="submit">Sign in</button>
      </form>
    );
  }

  return (
    <div className="admin-layout">
      <section className="admin-card">
        <div className="admin-head">
          <h1>Pieces</h1>
          <div className="admin-head">
            <Link href="/admin/orders">Orders</Link>
            <button className="btn ghost" type="button" onClick={() => void logout()}>Sign out</button>
          </div>
        </div>
        <p className="hint">Import a zip that contains piece.json and the STEP or STL model named in that file. After import, every field can be edited here.</p>
        <details className="admin-format">
          <summary>Package format for your model</summary>
          <p className="hint">Ask for one zip with piece.json and model.step. Units are millimeters. kind is ring, necklace, bracelet, or earrings. quantity is how many are available. An optional stone file is drawn as a gem. A customization type is choice, text, or number.</p>
          <pre>{`{
  "format": "florifly-piece",
  "version": 1,
  "name": "Ridgewood Band",
  "kind": "ring",
  "description": "A plain band with a comfort fit.",
  "priceUsd": 480,
  "quantity": 3,
  "model": "model.step",
  "units": "mm",
  "modeledSize": { "system": "US", "size": "7", "innerDiameterMm": 17.35 },
  "sizes": [
    { "id": "6", "label": "6", "innerDiameterMm": 16.51 },
    { "id": "7", "label": "7", "innerDiameterMm": 17.35 }
  ],
  "customizations": [
    {
      "id": "metal",
      "label": "Metal",
      "type": "choice",
      "default": "gold",
      "options": [
        { "id": "gold", "label": "14k gold" },
        { "id": "silver", "label": "Sterling silver" }
      ]
    },
    { "id": "engraving", "label": "Engraving", "type": "text", "maxLength": 18 }
  ]
}`}</pre>
        </details>
        <div className="field">
          <label htmlFor="package-file">Piece package</label>
          <input
            id="package-file"
            type="file"
            accept=".zip,application/zip"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importPackage(file);
            }}
          />
        </div>
        {error ? <p className="note warn">{error}</p> : null}
        {status ? <p className="note" role="status">{status}</p> : null}
        <ul className="admin-list">
          {pieces.map((piece) => (
            <li key={piece.id}>
              <button
                type="button"
                className="chip"
                aria-pressed={selected?.id === piece.id}
                onClick={() => {
                  setSelected(piece);
                  setDraft(structuredClone(piece.params));
                  setStatus("");
                }}
              >
                {piece.params.name}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {selected ? (
        <section className="admin-card">
          <h2>Edit {selected.params.name}</h2>
          <PieceEditor draft={draft} onChange={setDraft} />
          <div className="field">
            <label htmlFor="replace-model">Replace model</label>
            <input id="replace-model" type="file" accept=".step,.stp,.stl" />
          </div>
          <div className="field">
            <label htmlFor="replace-stone">Replace stones</label>
            <input id="replace-stone" type="file" accept=".step,.stp,.stl" />
            <p className="hint">Optional. Stones are shown as gems. Replacing the metal model without a stone file removes the current stones.</p>
          </div>
          <button className="btn" type="button" onClick={() => void save()}>Save changes</button>
          <button className="btn ghost" type="button" onClick={() => void removePiece()}>Delete piece</button>
          <p className="hint"><a href={`/pieces/${selected.slug}`}>View public page</a></p>
        </section>
      ) : null}
    </div>
  );
}

function PieceEditor({ draft, onChange }: { draft: PieceParams; onChange: (next: PieceParams) => void }) {
  function patch(update: (next: PieceParams) => void) {
    const next = structuredClone(draft);
    update(next);
    onChange(next);
  }

  return (
    <>
      <div className="field">
        <label htmlFor="piece-name">Name</label>
        <input id="piece-name" type="text" value={draft.name} onChange={(event) => patch((next) => { next.name = event.target.value; })} />
      </div>
      <div className="field">
        <label htmlFor="piece-kind">Kind</label>
        <select id="piece-kind" value={draft.kind} onChange={(event) => patch((next) => { next.kind = event.target.value as PieceParams["kind"]; })}>
          <option value="ring">Ring</option>
          <option value="necklace">Necklace</option>
          <option value="bracelet">Bracelet</option>
          <option value="earrings">Earrings</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="piece-description">Description</label>
        <textarea id="piece-description" rows={4} value={draft.description} onChange={(event) => patch((next) => { next.description = event.target.value; })} />
      </div>
      <div className="field">
        <label htmlFor="piece-price">Price (USD)</label>
        <input id="piece-price" type="number" min={0} step={1} value={draft.priceUsd} onChange={(event) => patch((next) => { next.priceUsd = Number(event.target.value); })} />
      </div>
      <div className="field">
        <label htmlFor="piece-quantity">Number available</label>
        <input id="piece-quantity" type="number" min={0} step={1} value={draft.quantity} onChange={(event) => patch((next) => { next.quantity = Number(event.target.value); })} />
      </div>
      <div className="field">
        <label htmlFor="piece-published">Shown on the site</label>
        <select id="piece-published" value={draft.published ? "yes" : "no"} onChange={(event) => patch((next) => { next.published = event.target.value === "yes"; })}>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="modeled-size">Modeled size</label>
        <input id="modeled-size" type="text" value={draft.modeledSize.size} onChange={(event) => patch((next) => { next.modeledSize.size = event.target.value; })} />
      </div>
      <div className="field">
        <label htmlFor="modeled-diameter">Modeled inner diameter (mm)</label>
        <input
          id="modeled-diameter"
          type="number"
          step={0.01}
          value={draft.modeledSize.innerDiameterMm ?? ""}
          onChange={(event) => patch((next) => { next.modeledSize.innerDiameterMm = event.target.value ? Number(event.target.value) : null; })}
        />
      </div>

      <h3>Sizes</h3>
      {draft.sizes.map((size, index) => (
        <div className="admin-row" key={`${size.id}-${index}`}>
          <input aria-label={`Size ${index + 1} label`} type="text" value={size.label} onChange={(event) => patch((next) => { next.sizes[index].label = event.target.value; next.sizes[index].id = event.target.value; })} />
          <input aria-label={`Size ${index + 1} inner diameter`} type="number" step={0.01} value={size.innerDiameterMm ?? ""} onChange={(event) => patch((next) => { next.sizes[index].innerDiameterMm = event.target.value ? Number(event.target.value) : null; })} />
          <button className="btn ghost" type="button" onClick={() => patch((next) => { next.sizes.splice(index, 1); })}>Remove</button>
        </div>
      ))}
      <button className="btn ghost" type="button" onClick={() => patch((next) => { next.sizes.push({ id: `size-${next.sizes.length + 1}`, label: "", innerDiameterMm: null }); })}>Add size</button>

      <h3>Customizations</h3>
      {draft.customizations.map((custom, index) => (
        <CustomizationEditor
          key={`${custom.id}-${index}`}
          custom={custom}
          onChange={(nextCustom) => patch((next) => { next.customizations[index] = nextCustom; })}
          onRemove={() => patch((next) => { next.customizations.splice(index, 1); })}
        />
      ))}
      <button
        className="btn ghost"
        type="button"
        onClick={() => patch((next) => {
          next.customizations.push({
            id: `custom-${next.customizations.length + 1}`,
            label: "New option",
            type: "choice",
            options: [{ id: "option-1", label: "Option 1" }],
            defaultValue: "option-1",
            maxLength: 18,
            min: null,
            max: null,
            step: null,
            unit: "",
          });
        })}
      >
        Add customization
      </button>
    </>
  );
}

function CustomizationEditor({
  custom,
  onChange,
  onRemove,
}: {
  custom: PieceCustomization;
  onChange: (next: PieceCustomization) => void;
  onRemove: () => void;
}) {
  return (
    <div className="admin-custom">
      <div className="admin-row">
        <input aria-label="Customization label" type="text" value={custom.label} onChange={(event) => onChange({ ...custom, label: event.target.value, id: event.target.value })} />
        <select aria-label="Customization type" value={custom.type} onChange={(event) => onChange({ ...custom, type: event.target.value as PieceCustomization["type"] })}>
          <option value="choice">Choice</option>
          <option value="text">Text</option>
          <option value="number">Number</option>
        </select>
        <button className="btn ghost" type="button" onClick={onRemove}>Remove</button>
      </div>
      {custom.type === "choice" ? (
        <input
          aria-label={`${custom.label} choices`}
          type="text"
          value={custom.options.map((option) => option.label).join(", ")}
          onChange={(event) => {
            const options = event.target.value.split(",").map((label) => label.trim()).filter(Boolean).map((label) => ({ id: label, label }));
            onChange({ ...custom, options });
          }}
        />
      ) : null}
      {custom.type === "text" ? (
        <input aria-label={`${custom.label} max length`} type="number" value={custom.maxLength} onChange={(event) => onChange({ ...custom, maxLength: Number(event.target.value) })} />
      ) : null}
    </div>
  );
}
