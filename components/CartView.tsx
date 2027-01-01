"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useCart } from "./CartProvider";
import { cartTotal } from "@/lib/shop/cart";

const ORDER_FAILED = "Couldn't place your order. Please try again.";

export function CartView() {
  const cart = useCart();
  const nameId = useId();
  const emailId = useId();
  const notesId = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<{ id: string; totalUsd: number } | null>(null);

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/shop-orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          notes,
          items: cart.lines.map(({ slug, sizeId, options, quantity }) => ({ slug, sizeId, options, quantity })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { id?: unknown; totalUsd?: unknown; error?: unknown };
      if (!response.ok || typeof data.id !== "string") {
        setError(typeof data.error === "string" && data.error.length <= 200 ? data.error : ORDER_FAILED);
        return;
      }
      setPlaced({ id: data.id, totalUsd: Number(data.totalUsd) || cartTotal(cart.lines) });
      cart.clear();
    } catch {
      setError(ORDER_FAILED);
    } finally {
      setSending(false);
    }
  }

  if (placed) {
    return (
      <div className="cart-done" role="status">
        <h1>Thank you</h1>
        <p>
          Demo order <strong>{placed.id}</strong> for ${placed.totalUsd.toFixed(2)} is placed. No payment was taken.
        </p>
        <Link className="btn" href="/">
          Back to pieces
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1>Cart</h1>
      <p className="note">Demo checkout: orders are saved for the studio, and no payment is taken.</p>
      {cart.lines.length === 0 ? (
        <p className="hint">
          Your cart is empty. <Link href="/">See the pieces</Link>.
        </p>
      ) : (
        <div className="cart-layout">
          <ul className="cart-lines">
            {cart.lines.map((line) => (
              <li key={line.key} className="cart-line">
                <div>
                  <Link href={`/pieces/${line.slug}`}>
                    <strong>{line.name}</strong>
                  </Link>
                  <p className="hint">
                    {[line.sizeLabel ? `Size ${line.sizeLabel}` : "", ...line.optionLabels].filter(Boolean).join(" · ")}
                  </p>
                  <button className="link-button" type="button" onClick={() => cart.remove(line.key)}>
                    Remove
                  </button>
                </div>
                <div className="cart-qty">
                  <button type="button" aria-label={`Fewer ${line.name}`} onClick={() => cart.setQuantity(line.key, line.quantity - 1)}>
                    −
                  </button>
                  <span aria-label={`Quantity of ${line.name}`}>{line.quantity}</span>
                  <button
                    type="button"
                    aria-label={`More ${line.name}`}
                    disabled={line.quantity >= line.maxQuantity}
                    onClick={() => cart.setQuantity(line.key, line.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <strong>${(line.priceUsd * line.quantity).toFixed(2)}</strong>
              </li>
            ))}
            <li className="cart-total">
              <span>Total</span>
              <strong>${cartTotal(cart.lines).toFixed(2)}</strong>
            </li>
          </ul>

          <form className="admin-card" onSubmit={placeOrder}>
            <h2>Your details</h2>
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
            <button className={sending ? "btn sending" : "btn"} type="submit" disabled={sending}>
              {sending ? "Placing order…" : "Place demo order"}
            </button>
            <p className="hint">
              By ordering, you agree to our <Link href="/privacy">privacy policy</Link>.
            </p>
            {error ? (
              <p className="order-error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        </div>
      )}
    </>
  );
}
