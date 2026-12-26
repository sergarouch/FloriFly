"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { JewelryViewer } from "./JewelryViewer";
import {
  BRACELET_STYLES,
  CHAINS,
  CUTS,
  EARRING_STYLES,
  FINISHES,
  FONTS,
  LIMITS,
  METALS,
  NECKLACE_STYLES,
  PENDANTS,
  PIECES,
  PROFILES,
  RING_STYLES,
  SETTINGS,
  STONES,
  TEMPLATES,
  defaultDesign,
  templateById,
} from "@/lib/engine/catalog";
import { designSpecs, designTitle } from "@/lib/engine/describe";
import { sanitizeDesign } from "@/lib/engine/sanitize";
import type { BuiltPiece, Design, PieceKind } from "@/lib/engine/types";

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
    const piece = params.get("piece") as PieceKind | null;
    if (template && templateById(template)) return templateById(template)!.design;
    if (piece && PIECES.some((p) => p.id === piece)) return defaultDesign(piece);
    return defaultDesign("ring");
  }, [params]);

  const [design, setDesign] = useState<Design>(initial);
  const [built, setBuilt] = useState<BuiltPiece | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  const update = (patch: (draft: Design) => void) => {
    setDesign((current) => {
      const next = structuredClone(current);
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
        body: JSON.stringify({ design, name, email, phone, notes }),
      });
      const data = (await response.json()) as { id?: string; error?: string; emailed?: boolean };
      if (!response.ok) throw new Error(data.error || "The design could not be sent.");
      setStatus(
        data.emailed
          ? `Design ${data.id} is with the studio. We will write back with timing.`
          : `Design ${data.id} is saved. The studio inbox is not connected yet, so timing will follow once email is set up.`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The design could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const specs = designSpecs(design);

  return (
    <div>
      <header className="site-header">
        <Link href="/" className="wordmark">
          Flori<span>fly</span>
        </Link>
        <nav className="nav">
          <Link href="/#templates">Templates</Link>
          <Link href="/contact">Contact</Link>
          <Link className="btn ghost" href="/">
            Home
          </Link>
        </nav>
      </header>
      <div className="studio">
        <div className="studio-stage stage" style={{ borderRadius: 0, boxShadow: "none" }}>
          <JewelryViewer design={design} onBuilt={setBuilt} autoRotate={false} />
          <div className="toast">Drag to turn · scroll to zoom</div>
        </div>
        <aside className="studio-panel">
          <div className="panel-block">
            <p className="eyebrow">Studio</p>
            <h2>{designTitle(design)}</h2>
            <p className="hint">Every measure below changes the model. Chains are shown for fit and specified for assembly.</p>
          </div>

          <div className="panel-block">
            <div className="field"><label>Piece</label></div>
            <Chips
              value={design.kind}
              options={PIECES.map((p) => ({ id: p.id, label: p.label }))}
              onChange={(kind) => setDesign(defaultDesign(kind))}
            />
          </div>

          <div className="panel-block">
            <div className="field"><label>Start from</label></div>
            <div className="chips">
              {TEMPLATES.filter((t) => t.kind === design.kind).map((template) => (
                <button key={template.id} type="button" className="chip" onClick={() => setDesign(template.design)}>
                  {template.name}
                </button>
              ))}
            </div>
          </div>

          <div className="panel-block">
            <div className="field"><label>Metal</label></div>
            <Chips value={design.metal} options={METALS} onChange={(metal) => update((d) => { d.metal = metal; })} />
            <div className="field"><label>Finish</label></div>
            <Chips value={design.finish} options={FINISHES} onChange={(finish) => update((d) => { d.finish = finish; })} />
          </div>

          {design.kind === "ring" && (
            <div className="panel-block">
              <div className="field"><label>Style</label></div>
              <Chips value={design.ring.style} options={RING_STYLES} onChange={(style) => update((d) => { d.ring.style = style; })} />
              <Range label="US size" value={design.ring.size} min={LIMITS.ringSize[0]} max={LIMITS.ringSize[1]} step={0.5} onChange={(size) => update((d) => { d.ring.size = size; })} />
              <Range label="Band width" value={design.ring.bandWidth} min={LIMITS.bandWidth[0]} max={LIMITS.bandWidth[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.ring.bandWidth = v; })} />
              <Range label="Band thickness" value={design.ring.bandThickness} min={LIMITS.bandThickness[0]} max={LIMITS.bandThickness[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.ring.bandThickness = v; })} />
              <div className="field"><label>Profile</label></div>
              <Chips value={design.ring.profile} options={PROFILES} onChange={(profile) => update((d) => { d.ring.profile = profile; })} />
              <label className="hint">
                <input type="checkbox" checked={design.ring.comfortFit} onChange={(e) => update((d) => { d.ring.comfortFit = e.target.checked; })} /> Comfort fit
              </label>
              {design.ring.style !== "band" && design.ring.style !== "signet" && (
                <>
                  <div className="field"><label>Stone</label></div>
                  <Chips value={design.ring.stone} options={STONES} onChange={(stone) => update((d) => { d.ring.stone = stone; })} />
                  <div className="field"><label>Cut</label></div>
                  <Chips value={design.ring.cut} options={CUTS} onChange={(cut) => update((d) => { d.ring.cut = cut; })} />
                  <Range label="Stone size" value={design.ring.stoneMm} min={LIMITS.stoneMm[0]} max={LIMITS.stoneMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.ring.stoneMm = v; })} />
                  <div className="field"><label>Setting</label></div>
                  <Chips value={design.ring.setting} options={SETTINGS} onChange={(setting) => update((d) => { d.ring.setting = setting; })} />
                  {design.ring.setting === "prong" && design.ring.style !== "eternity" && (
                    <Chips
                      value={String(design.ring.prongs) as "4" | "6"}
                      options={[{ id: "4", label: "4 prongs" }, { id: "6", label: "6 prongs" }]}
                      onChange={(prongs) => update((d) => { d.ring.prongs = prongs === "6" ? 6 : 4; })}
                    />
                  )}
                </>
              )}
              {design.ring.style === "halo" && (
                <Range label="Halo stone" value={design.ring.haloMm} min={LIMITS.haloMm[0]} max={LIMITS.haloMm[1]} step={0.05} unit="mm" onChange={(v) => update((d) => { d.ring.haloMm = v; })} />
              )}
              {design.ring.style === "three-stone" && (
                <Range label="Side stones" value={design.ring.sideStoneMm} min={LIMITS.sideStoneMm[0]} max={LIMITS.sideStoneMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.ring.sideStoneMm = v; })} />
              )}
              <div className="field">
                <label>Engraving</label>
                <input type="text" maxLength={LIMITS.engraving} value={design.ring.engraving} onChange={(e) => update((d) => { d.ring.engraving = e.target.value; })} />
              </div>
              <Chips value={design.ring.font} options={FONTS} onChange={(font) => update((d) => { d.ring.font = font; })} />
            </div>
          )}

          {design.kind === "necklace" && (
            <div className="panel-block">
              <div className="field"><label>Style</label></div>
              <Chips value={design.necklace.style} options={NECKLACE_STYLES} onChange={(style) => update((d) => { d.necklace.style = style; })} />
              <div className="field"><label>Chain</label></div>
              <Chips value={design.necklace.chain} options={CHAINS} onChange={(chain) => update((d) => { d.necklace.chain = chain; })} />
              <Range label="Length" value={design.necklace.lengthIn} min={LIMITS.lengthIn[0]} max={LIMITS.lengthIn[1]} step={1} unit="in" onChange={(v) => update((d) => { d.necklace.lengthIn = v; })} />
              <Range label="Chain width" value={design.necklace.chainMm} min={LIMITS.chainMm[0]} max={LIMITS.chainMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.chainMm = v; })} />
              {design.necklace.style !== "solitaire" && (
                <>
                  <div className="field"><label>Pendant</label></div>
                  <Chips value={design.necklace.pendant} options={PENDANTS} onChange={(pendant) => update((d) => { d.necklace.pendant = pendant; })} />
                  <Range label="Pendant width" value={design.necklace.pendantW} min={LIMITS.pendantW[0]} max={LIMITS.pendantW[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantW = v; })} />
                  <Range label="Pendant height" value={design.necklace.pendantH} min={LIMITS.pendantH[0]} max={LIMITS.pendantH[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantH = v; })} />
                  <Range label="Pendant thickness" value={design.necklace.pendantT} min={LIMITS.pendantT[0]} max={LIMITS.pendantT[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.pendantT = v; })} />
                </>
              )}
              {(design.necklace.style === "pendant" || design.necklace.style === "solitaire") && (
                <>
                  <div className="field"><label>Stone</label></div>
                  <Chips value={design.necklace.stone} options={STONES} onChange={(stone) => update((d) => { d.necklace.stone = stone; })} />
                  <Chips value={design.necklace.cut} options={CUTS} onChange={(cut) => update((d) => { d.necklace.cut = cut; })} />
                  <Range label="Stone size" value={design.necklace.stoneMm} min={LIMITS.stoneMm[0]} max={8} step={0.1} unit="mm" onChange={(v) => update((d) => { d.necklace.stoneMm = v; })} />
                  <Chips value={design.necklace.setting} options={SETTINGS} onChange={(setting) => update((d) => { d.necklace.setting = setting; })} />
                </>
              )}
              <div className="field">
                <label>Lettering</label>
                <input type="text" maxLength={LIMITS.engraving} value={design.necklace.engraving} onChange={(e) => update((d) => { d.necklace.engraving = e.target.value; })} />
              </div>
              <Chips value={design.necklace.font} options={FONTS} onChange={(font) => update((d) => { d.necklace.font = font; })} />
            </div>
          )}

          {design.kind === "bracelet" && (
            <div className="panel-block">
              <div className="field"><label>Style</label></div>
              <Chips value={design.bracelet.style} options={BRACELET_STYLES} onChange={(style) => update((d) => { d.bracelet.style = style; })} />
              {design.bracelet.style !== "charm" && (
                <>
                  <Range label="Inside diameter" value={design.bracelet.innerMm} min={LIMITS.innerMm[0]} max={LIMITS.innerMm[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.bracelet.innerMm = v; })} />
                  <Range label="Width" value={design.bracelet.width} min={LIMITS.braceletWidth[0]} max={LIMITS.braceletWidth[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.bracelet.width = v; })} />
                  <Range label="Thickness" value={design.bracelet.thickness} min={LIMITS.braceletThickness[0]} max={LIMITS.braceletThickness[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.bracelet.thickness = v; })} />
                </>
              )}
              {design.bracelet.style === "cuff" && (
                <Range label="Opening" value={design.bracelet.gapMm} min={LIMITS.gapMm[0]} max={LIMITS.gapMm[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.bracelet.gapMm = v; })} />
              )}
              {design.bracelet.style === "tennis" && (
                <>
                  <Range label="Stone count" value={design.bracelet.stoneCount} min={LIMITS.stoneCount[0]} max={LIMITS.stoneCount[1]} step={1} onChange={(v) => update((d) => { d.bracelet.stoneCount = v; })} />
                  <Range label="Stone size" value={design.bracelet.stoneMm} min={1.8} max={4} step={0.1} unit="mm" onChange={(v) => update((d) => { d.bracelet.stoneMm = v; })} />
                  <Chips value={design.bracelet.stone} options={STONES} onChange={(stone) => update((d) => { d.bracelet.stone = stone; })} />
                </>
              )}
              {design.bracelet.style === "charm" && (
                <Chips value={design.bracelet.charm} options={PENDANTS} onChange={(charm) => update((d) => { d.bracelet.charm = charm; })} />
              )}
              <div className="field">
                <label>Engraving</label>
                <input type="text" maxLength={LIMITS.engraving} value={design.bracelet.engraving} onChange={(e) => update((d) => { d.bracelet.engraving = e.target.value; })} />
              </div>
              <Chips value={design.bracelet.font} options={FONTS} onChange={(font) => update((d) => { d.bracelet.font = font; })} />
            </div>
          )}

          {design.kind === "earrings" && (
            <div className="panel-block">
              <div className="field"><label>Style</label></div>
              <Chips value={design.earrings.style} options={EARRING_STYLES} onChange={(style) => update((d) => { d.earrings.style = style; })} />
              {(design.earrings.style === "hoop" || design.earrings.style === "huggie") && (
                <>
                  <Range label="Diameter" value={design.earrings.diameter} min={LIMITS.hoopMm[0]} max={LIMITS.hoopMm[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.earrings.diameter = v; })} />
                  <Range label="Tube" value={design.earrings.tubeMm} min={LIMITS.tubeMm[0]} max={LIMITS.tubeMm[1]} step={0.1} unit="mm" onChange={(v) => update((d) => { d.earrings.tubeMm = v; })} />
                </>
              )}
              {design.earrings.style === "drop" && (
                <Range label="Drop" value={design.earrings.dropMm} min={LIMITS.dropMm[0]} max={LIMITS.dropMm[1]} step={0.5} unit="mm" onChange={(v) => update((d) => { d.earrings.dropMm = v; })} />
              )}
              {design.earrings.style !== "hoop" && (
                <>
                  <Chips value={design.earrings.stone} options={STONES} onChange={(stone) => update((d) => { d.earrings.stone = stone; })} />
                  <Chips value={design.earrings.cut} options={CUTS} onChange={(cut) => update((d) => { d.earrings.cut = cut; })} />
                  <Range label="Stone size" value={design.earrings.stoneMm} min={2.5} max={8} step={0.1} unit="mm" onChange={(v) => update((d) => { d.earrings.stoneMm = v; })} />
                  <Chips value={design.earrings.setting} options={SETTINGS} onChange={(setting) => update((d) => { d.earrings.setting = setting; })} />
                </>
              )}
            </div>
          )}

          <div className="panel-block">
            <h2>This piece</h2>
            {built && (
              <p className="hint">
                About {built.weightG.toFixed(2)} g of metal before stones and chain. Timing is confirmed after review.
              </p>
            )}
            <table className="specs">
              <tbody>
                {specs.map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {built?.notes.map((note) => (
              <div key={note.text} className={`note ${note.level === "warn" ? "warn" : ""}`}>
                {note.text}
              </div>
            ))}
          </div>

          <form className="panel-block" onSubmit={submit}>
            <h2>Send to the studio</h2>
            <p className="hint">The print model and these details go to Florifly so the piece can be made in your metal.</p>
            <div className="field">
              <label>Name</label>
              <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label>Email</label>
              <input type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label>Phone, optional</label>
              <input type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="field">
              <label>Notes for the maker</label>
              <textarea rows={3} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <button className="btn" type="submit" disabled={sending}>
              {sending ? "Sending…" : "Send this design"}
            </button>
            {status && <p className="hint">{status}</p>}
          </form>
        </aside>
      </div>
    </div>
  );
}
