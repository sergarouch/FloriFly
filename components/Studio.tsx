"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { JewelryViewer } from "./JewelryViewer";
import { SiteHeader } from "./SiteHeader";
import {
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
import { sanitizeDesign } from "@/lib/engine/sanitize";
import type { BuiltPiece, Design } from "@/lib/engine/types";

const NECKLACE_TEMPLATES = TEMPLATES.filter((template) => template.kind === "necklace");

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
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        <span>
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </label>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Chips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="chips">
      {options.map((option) => (
        <button key={option.id} type="button" className="chip" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Studio() {
  const params = useSearchParams();
  const initial = useMemo(() => {
    const template = params.get("template");
    const found = template ? templateById(template) : undefined;
    if (found?.kind === "necklace") return found.design;
    return defaultDesign("necklace");
  }, [params]);

  const [design, setDesign] = useState<Design>(initial);
  const [built, setBuilt] = useState<BuiltPiece | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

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
    setSending(true);
    setStatus("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ design: { ...design, kind: "necklace" }, name, email, notes }),
      });
      const data = (await response.json()) as { id?: string; error?: string; emailed?: boolean };
      if (!response.ok) throw new Error(data.error || "The design could not be sent.");
      setStatus(
        data.emailed
          ? `Design ${data.id} is with the studio.`
          : `Design ${data.id} is saved. Timing will follow once the studio inbox is connected.`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The design could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const necklace = design.necklace;
  const showPendant = necklace.style !== "solitaire";
  const showStone = necklace.style === "pendant" || necklace.style === "solitaire";

  return (
    <div className="studio-page">
      <SiteHeader />
      <div className="studio">
        <div className="studio-stage stage">
          <JewelryViewer design={design} onBuilt={setBuilt} autoRotate={false} />
          <div className="toast">Drag to turn · scroll to zoom</div>
        </div>
        <aside className="studio-panel">
          <div className="panel-block">
            <h1>{designTitle(design)}</h1>
            <p className="hint">
              {built ? `About ${built.weightG.toFixed(2)} g before the chain. ` : ""}
              Sterling silver or 14k gold, made in Bergen County.
            </p>
          </div>

          <div className="panel-block">
            <div className="chips">
              {NECKLACE_TEMPLATES.map((template) => (
                <button key={template.id} type="button" className="chip" onClick={() => setDesign(template.design)}>
                  {template.name}
                </button>
              ))}
            </div>
          </div>

          <div className="panel-block">
            <Chips value={necklace.style} options={NECKLACE_STYLES} onChange={(style) => update((d) => { d.necklace.style = style; })} />
            <Chips value={design.metal} options={METALS} onChange={(metal) => update((d) => { d.metal = metal; })} />
            <Chips value={design.finish} options={FINISHES} onChange={(finish) => update((d) => { d.finish = finish; })} />
            <Chips value={necklace.chain} options={CHAINS} onChange={(chain) => update((d) => { d.necklace.chain = chain; })} />
            <Range label="Length" value={necklace.lengthIn} min={LIMITS.lengthIn[0]} max={LIMITS.lengthIn[1]} step={1} unit="in" onChange={(v) => update((d) => { d.necklace.lengthIn = v; })} />
            <Range label="Chain width" value={necklace.chainMm} min={LIMITS.chainMm[0]} max={LIMITS.chainMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.chainMm = v; })} />
          </div>

          {showPendant && (
            <div className="panel-block">
              <Chips value={necklace.pendant} options={PENDANTS} onChange={(pendant) => update((d) => { d.necklace.pendant = pendant; })} />
              <Range label="Width" value={necklace.pendantW} min={LIMITS.pendantW[0]} max={LIMITS.pendantW[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantW = v; })} />
              <Range label="Height" value={necklace.pendantH} min={LIMITS.pendantH[0]} max={LIMITS.pendantH[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantH = v; })} />
              <Range label="Thickness" value={necklace.pendantT} min={LIMITS.pendantT[0]} max={LIMITS.pendantT[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantT = v; })} />
            </div>
          )}

          {showStone && (
            <div className="panel-block">
              <Chips value={necklace.stone} options={STONES} onChange={(stone) => update((d) => { d.necklace.stone = stone; })} />
              <Chips value={necklace.cut} options={CUTS} onChange={(cut) => update((d) => { d.necklace.cut = cut; })} />
              <Range label="Stone" value={necklace.stoneMm} min={LIMITS.stoneMm[0]} max={8} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.stoneMm = v; })} />
              <Chips value={necklace.setting} options={SETTINGS} onChange={(setting) => update((d) => { d.necklace.setting = setting; })} />
            </div>
          )}

          <div className="panel-block">
            <div className="field">
              <label>Lettering</label>
              <input type="text" maxLength={LIMITS.engraving} value={necklace.engraving} onChange={(e) => update((d) => { d.necklace.engraving = e.target.value; })} />
            </div>
            <Chips value={necklace.font} options={FONTS} onChange={(font) => update((d) => { d.necklace.font = font; })} />
          </div>

          <form className="panel-block" onSubmit={submit}>
            <div className="field">
              <label>Name</label>
              <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label>Notes</label>
              <textarea rows={2} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <button className="btn" type="submit" disabled={sending}>
              {sending ? "Sending…" : "Send this necklace"}
            </button>
            {status && <p className="hint">{status}</p>}
          </form>
        </aside>
      </div>
    </div>
  );
}
