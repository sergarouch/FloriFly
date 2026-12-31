"use client";

import { useMemo, useState } from "react";
import { PieceViewer } from "./PieceViewer";
import type { PieceParams } from "@/lib/pieces/schema";

function buyHref(params: PieceParams, size: string, values: Record<string, string>) {
  const lines = [
    `I would like to buy ${params.name}.`,
    `Price: $${params.priceUsd.toFixed(2)}`,
    size ? `Size: ${size}` : "",
    ...params.customizations.map((custom) => `${custom.label}: ${values[custom.id] || "—"}`),
  ].filter(Boolean);
  const subject = encodeURIComponent(`Florifly order: ${params.name}`);
  const body = encodeURIComponent(lines.join("\n"));
  return `mailto:sergarouch@gmail.com?subject=${subject}&body=${body}`;
}

export function PieceConfigurator({ slug, params }: { slug: string; params: PieceParams }) {
  const [sizeId, setSizeId] = useState(params.sizes[0]?.id ?? "");
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const custom of params.customizations) {
      initial[custom.id] = custom.defaultValue || custom.options[0]?.id || "";
    }
    return initial;
  });

  const size = params.sizes.find((item) => item.id === sizeId) ?? params.sizes[0];
  const metalChoice = params.customizations.find((custom) => custom.id === "metal");
  const metal = metalChoice && values[metalChoice.id] === "silver" ? "silver" : "gold";
  const finishChoice = params.customizations.find((custom) => custom.id === "finish");
  const finish = finishChoice && values[finishChoice.id] === "brushed" ? "brushed" : "polished";
  const scale = useMemo(() => {
    const modeled = params.modeledSize.innerDiameterMm;
    const selected = size?.innerDiameterMm;
    if (!modeled || !selected) return 1;
    return selected / modeled;
  }, [params.modeledSize.innerDiameterMm, size?.innerDiameterMm]);

  return (
    <div className="piece-layout">
      <PieceViewer slug={slug} scale={scale} metal={metal} finish={finish} />
      <aside className="piece-panel">
        <p className="eyebrow">{params.kind}</p>
        <h1>{params.name}</h1>
        <p className="piece-price">${params.priceUsd.toFixed(2)}</p>
        <p className="lede">{params.description}</p>
        <p className="hint">{params.quantity > 0 ? `${params.quantity} available` : "Sold out"}</p>

        <div className="field">
          <label htmlFor="piece-size">Size</label>
          <div className="chips" role="group" aria-label="Size">
            {params.sizes.map((item) => (
              <button
                key={item.id}
                type="button"
                className="chip"
                aria-pressed={item.id === sizeId}
                onClick={() => setSizeId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {params.customizations.map((custom) => (
          <div className="field" key={custom.id}>
            <label htmlFor={`custom-${custom.id}`}>{custom.label}</label>
            {custom.type === "choice" ? (
              <div className="chips" role="group" aria-label={custom.label}>
                {custom.options.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="chip"
                    aria-pressed={values[custom.id] === option.id}
                    onClick={() => setValues((current) => ({ ...current, [custom.id]: option.id }))}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : (
              <input
                id={`custom-${custom.id}`}
                type={custom.type === "number" ? "number" : "text"}
                value={values[custom.id] ?? ""}
                maxLength={custom.maxLength}
                min={custom.min ?? undefined}
                max={custom.max ?? undefined}
                step={custom.step ?? undefined}
                onChange={(event) => setValues((current) => ({ ...current, [custom.id]: event.target.value }))}
              />
            )}
          </div>
        ))}

        <a className="btn" href={buyHref(params, size?.label ?? "", values)}>
          {params.quantity > 0 ? "Contact to buy" : "Contact about this piece"}
        </a>
        <p className="hint">Buying is by email. The studio confirms the piece, size, and options with you.</p>
      </aside>
    </div>
  );
}
