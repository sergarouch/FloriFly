"use client";

import Link from "next/link";
import { useCallback, useId, useMemo, useState } from "react";
import { JewelryViewer } from "./JewelryViewer";
import { SiteHeader } from "./SiteHeader";
import {
  ARMENIAN_FONTS,
  CHAINS,
  CUTS,
  FINISHES,
  FONTS,
  LIMITS,
  METALS,
  NECKLACE_STYLES,
  PENDANTS,
  SETTINGS,
  STONES,
  TEMPLATES,
  defaultDesign,
  templateById,
} from "@/lib/engine/catalog";
import { designTitle } from "@/lib/engine/describe";
import { CUTOUT_MAX_CHARS, CUTOUT_THICKNESS_MM, isCutout } from "@/lib/engine/cutout";
import { hollowBackBlockReason } from "@/lib/engine/hollow";
import { sanitizeDesign } from "@/lib/engine/sanitize";
import { hasArmenian } from "@/lib/engine/text";
import type { BuiltPiece, Design } from "@/lib/engine/types";

const NECKLACE_TEMPLATES = TEMPLATES.filter((template) => template.kind === "necklace");

const SEND_FAILED = "Couldn't send your design. Please try again.";

/** The server's short, buyer-facing error, or the fallback for anything else (such as an HTML error page). */
async function sendError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === "string" && data.error.length > 0 && data.error.length <= 200) return data.error;
  } catch {}
  return SEND_FAILED;
}

function Range({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
        <span>
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" className="chip" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Studio({ template }: { template?: string }) {
  const letteringId = useId();
  const nameId = useId();
  const emailId = useId();
  const notesId = useId();
  const formId = useId();
  const initial = useMemo(() => {
    const found = template ? templateById(template) : undefined;
    if (found?.kind === "necklace") return found.design;
    return defaultDesign("necklace");
  }, [template]);

  const [design, setDesign] = useState<Design>(initial);
  const [built, setBuilt] = useState<BuiltPiece | null>(null);
  const [buildError, setBuildError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [orderId, setOrderId] = useState("");

  const showBuilt = useCallback((next: BuiltPiece) => {
    setBuilt(next);
    setBuildError("");
  }, []);
  const showBuildError = useCallback((message: string) => {
    setBuilt(null);
    setBuildError(message);
  }, []);

  const update = (patch: (draft: Design) => void) => {
    setDesign((current) => {
      const next = structuredClone(current);
      next.kind = "necklace";
      patch(next);
      return sanitizeDesign(next);
    });
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || orderId) return;
    setSending(true);
    setStatus("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ design: { ...design, kind: "necklace" }, name, email, notes }),
      });
      if (!response.ok) {
        setStatus(await sendError(response));
        return;
      }
      const data = (await response.json()) as { id?: unknown };
      if (typeof data.id !== "string") {
        setStatus(SEND_FAILED);
        return;
      }
      setOrderId(data.id);
    } catch {
      setStatus(SEND_FAILED);
    } finally {
      setSending(false);
    }
  }

  const necklace = design.necklace;
  const cutout = isCutout(design);
  const armenian = hasArmenian(necklace.engraving);
  const showPendant = necklace.style !== "solitaire" && !cutout;
  const showStone = necklace.style === "pendant" || necklace.style === "solitaire";

  function startAnother() {
    setOrderId("");
    setStatus("");
    setName("");
    setEmail("");
    setNotes("");
  }

  return (
    <div className="studio-page">
      <SiteHeader />
      <div className="studio">
        <div className="studio-stage stage">
          <JewelryViewer design={design} onBuilt={showBuilt} onError={showBuildError} autoRotate={false} />
          <div className="toast">Drag to turn · scroll to zoom</div>
        </div>
        <aside className="studio-panel">
          <div className="panel-scroll">
            <div className="panel-block">
              <h1>{designTitle(design)}</h1>
              <p className="hint">
                {built ? `About ${built.weightG.toFixed(2)} g before the chain. ` : ""}
                Sterling silver or 14k gold, made in Bergen County.
              </p>
              {buildError && (
                <p className="note warn" role="alert">
                  {buildError}
                </p>
              )}
              {built?.notes.map((note, index) => (
                <p key={`${note.level}-${index}`} className={note.level === "warn" ? "note warn" : "note"}>
                  {note.text}
                </p>
              ))}
            </div>

            <div className="panel-block">
              <div className="chips" role="group" aria-label="Templates">
                {NECKLACE_TEMPLATES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="chip"
                    aria-pressed={JSON.stringify(design) === JSON.stringify(item.design)}
                    onClick={() => setDesign(item.design)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-block">
              <Chips label="Style" value={necklace.style} options={NECKLACE_STYLES} onChange={(style) => update((d) => { d.necklace.style = style; })} />
              <Chips label="Metal" value={design.metal} options={METALS} onChange={(metal) => update((d) => { d.metal = metal; })} />
              <Chips label="Finish" value={design.finish} options={FINISHES} onChange={(finish) => update((d) => { d.finish = finish; })} />
              <Chips label="Chain" value={necklace.chain} options={CHAINS} onChange={(chain) => update((d) => { d.necklace.chain = chain; })} />
              <Range label="Length" value={necklace.lengthIn} min={LIMITS.lengthIn[0]} max={LIMITS.lengthIn[1]} step={1} unit="in" onChange={(v) => update((d) => { d.necklace.lengthIn = v; })} />
              <Range label="Chain width" value={necklace.chainMm} min={LIMITS.chainMm[0]} max={LIMITS.chainMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.chainMm = v; })} />
            </div>

            {necklace.style === "nameplate" && (
              <div className="panel-block">
                <p className="hint">Back plate</p>
                <Chips
                  label="Back plate"
                  value={necklace.backPlate ? "on" : "off"}
                  options={[
                    { id: "on", label: "On" },
                    { id: "off", label: "Off, cut-out name" },
                  ]}
                  onChange={(plate) => update((d) => { d.necklace.backPlate = plate === "on"; })}
                />
                {cutout && (
                  <>
                    <Range label="Letter height" value={necklace.letterMm} min={LIMITS.letterMm[0]} max={LIMITS.letterMm[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.letterMm = v; })} />
                    <p className="hint">
                      The letters are the piece, {CUTOUT_THICKNESS_MM[design.metal].toFixed(1)} mm thick, with a ring at each end for the chain. Use 3 to {CUTOUT_MAX_CHARS} characters.
                    </p>
                  </>
                )}
              </div>
            )}

            {showPendant && (
              <div className="panel-block">
                <Chips label="Shape" value={necklace.pendant} options={PENDANTS} onChange={(pendant) => update((d) => { d.necklace.pendant = pendant; })} />
                <Range label="Width" value={necklace.pendantW} min={LIMITS.pendantW[0]} max={LIMITS.pendantW[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantW = v; })} />
                <Range label="Height" value={necklace.pendantH} min={LIMITS.pendantH[0]} max={LIMITS.pendantH[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantH = v; })} />
                <Range label="Thickness" value={necklace.pendantT} min={LIMITS.pendantT[0]} max={LIMITS.pendantT[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantT = v; })} />
                {hollowBackBlockReason(design) ? (
                  <p className="hint">{hollowBackBlockReason(design)}</p>
                ) : (
                  <Chips
                    label="Back"
                    value={necklace.hollowBack ? "hollow" : "solid"}
                    options={[
                      { id: "solid", label: "Solid" },
                      { id: "hollow", label: "Hollow" },
                    ]}
                    onChange={(back) => update((d) => { d.necklace.hollowBack = back === "hollow"; })}
                  />
                )}
              </div>
            )}

            {showStone && (
              <div className="panel-block">
                <Chips label="Stone" value={necklace.stone} options={STONES} onChange={(stone) => update((d) => { d.necklace.stone = stone; })} />
                <Chips label="Cut" value={necklace.cut} options={CUTS} onChange={(cut) => update((d) => { d.necklace.cut = cut; })} />
                <Range label="Stone" value={necklace.stoneMm} min={LIMITS.stoneMm[0]} max={8} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.stoneMm = v; })} />
                <Chips label="Setting" value={necklace.setting} options={SETTINGS} onChange={(setting) => update((d) => { d.necklace.setting = setting; })} />
              </div>
            )}

            <div className="panel-block">
              <div className="field">
                <label htmlFor={letteringId}>Lettering</label>
                <input
                  id={letteringId}
                  type="text"
                  maxLength={cutout ? CUTOUT_MAX_CHARS : LIMITS.engraving}
                  value={necklace.engraving}
                  onChange={(e) => update((d) => { d.necklace.engraving = e.target.value; })}
                />
              </div>
              <Chips label="Font" value={necklace.font} options={armenian ? ARMENIAN_FONTS : FONTS} onChange={(font) => update((d) => { d.necklace.font = font; })} />
              {armenian && <p className="hint">Armenian lettering uses the two Armenian fonts.</p>}
            </div>
            {orderId ? (
              <div className="panel-block thanks" role="status">
                <h2>Thank you</h2>
                <p>Your design request <strong>{orderId}</strong> is with the studio. We'll email you with timing.</p>
                <button className="btn ghost" type="button" onClick={startAnother}>
                  Start another design
                </button>
              </div>
            ) : (
              <form id={formId} className="panel-block" onSubmit={submit}>
                <div className="field">
                  <label htmlFor={nameId}>Name</label>
                  <input id={nameId} type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor={emailId}>Email</label>
                  <input id={emailId} type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor={notesId}>Notes</label>
                  <textarea id={notesId} rows={2} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </form>
            )}
          </div>

          {!orderId && (
            <div className="order-bar">
              <button className={sending ? "btn sending" : "btn"} type="submit" form={formId} disabled={sending || Boolean(buildError)}>
                {sending ? "Sending…" : "Request a quote"}
              </button>
              {buildError && <p className="hint">Fix the design above to send: {buildError}</p>}
              <p className="hint">Free, no payment yet.</p>
              <p className="hint">
                By sending, you agree to our <Link href="/privacy">privacy policy</Link>.
              </p>
              {status && (
                <p className="order-error" role="alert">
                  {status}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
