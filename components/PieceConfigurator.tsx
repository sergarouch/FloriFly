"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useCart } from "./CartProvider";
import { lineKey } from "@/lib/shop/cart";
import { PieceViewer } from "./PieceViewer";
import type { PieceParams } from "@/lib/pieces/schema";

export function PieceConfigurator({ slug, params }: { slug: string; params: PieceParams }) {
  const cart = useCart();
  const [added, setAdded] = useState(false);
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

  function addToCart() {
    const optionLabels = params.customizations.map((custom) => {
      const value = values[custom.id] ?? "";
      const label = custom.type === "choice" ? custom.options.find((option) => option.id === value)?.label ?? value : value;
      return label ? `${custom.label}: ${label}` : "";
    }).filter(Boolean);
    cart.add({
      key: lineKey(slug, size?.id ?? "", values),
      slug,
      name: params.name,
      priceUsd: params.priceUsd,
      sizeId: size?.id ?? "",
      sizeLabel: size?.label ?? "",
      options: values,
      optionLabels,
      maxQuantity: params.quantity,
    });
    setAdded(true);
  }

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

        <button className="btn" type="button" disabled={params.quantity <= 0} onClick={addToCart}>
          {params.quantity > 0 ? "Add to cart" : "Sold out"}
        </button>
        {added ? (
          <p className="hint" role="status">
            Added to your cart. <Link href="/cart">View cart</Link>
          </p>
        ) : null}
        <p className="hint">
          Questions about this piece? <a href="mailto:sergarouch@gmail.com">Email the studio</a>.
        </p>
      </aside>
    </div>
  );
}
