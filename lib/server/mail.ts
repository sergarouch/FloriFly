import { designSpecs, designTitle } from "../engine/describe";
import type { Design } from "../engine/types";

const STUDIO_INBOX = "sergarouch@gmail.com";

export type MailResult = { sent: boolean; error?: string };

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function logMailFailure(id: string, status: string | number, body: string): void {
  console.error(`mail failed id=${id} status=${status} body=${body.slice(0, 180)}`);
}

export async function sendDesignEmail(input: {
  id: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  design: Design;
  weightG: number;
  stl: Uint8Array;
}): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!key) {
    logMailFailure(input.id, "unset", "RESEND_API_KEY is not set");
    return { sent: false, error: "RESEND_API_KEY is not set" };
  }

  const rows = designSpecs(input.design)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#7a5a66">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("");
  const html = `
    <div style="font-family:Georgia,serif;color:#3a2430">
      <h1 style="font-weight:400">Florifly design ${escapeHtml(input.id)}</h1>
      <p>${escapeHtml(input.name)} sent a ${escapeHtml(designTitle(input.design))} to print.</p>
      <p>Reply to <a href="mailto:${escapeHtml(input.email)}">${escapeHtml(input.email)}</a>${
        input.phone ? ` · ${escapeHtml(input.phone)}` : ""
      }</p>
      <p>Estimated metal weight: ${input.weightG.toFixed(2)} g. Timing is confirmed after review.</p>
      ${input.notes ? `<p>Notes: ${escapeHtml(input.notes)}</p>` : ""}
      <table>${rows}</table>
      <p>The STL is attached. Units are millimeters.</p>
    </div>`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM?.trim() || "Florifly <onboarding@resend.dev>",
      to: [STUDIO_INBOX],
      reply_to: input.email,
      subject: `Florifly ${input.id}: ${designTitle(input.design)} in ${input.design.metal}`,
      html,
      attachments: [
        {
          filename: `${input.id}.stl`,
          content: Buffer.from(input.stl).toString("base64"),
        },
        {
          filename: `${input.id}.json`,
          content: Buffer.from(JSON.stringify(input.design, null, 2)).toString("base64"),
        },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    logMailFailure(input.id, response.status, text);
    return { sent: false, error: `Email service returned ${response.status}: ${text.slice(0, 180)}` };
  }
  return { sent: true };
}

export async function sendShopOrderEmail(input: {
  id: string;
  name: string;
  email: string;
  notes: string;
  items: { name: string; size: string; options: string[]; quantity: number; priceUsd: number }[];
  totalUsd: number;
}): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY?.trim() ?? "";
  if (!key) {
    logMailFailure(input.id, "unset", "RESEND_API_KEY is not set");
    return { sent: false, error: "RESEND_API_KEY is not set" };
  }

  const rows = input.items
    .map((item) => {
      const detail = [item.size ? `Size ${item.size}` : "", ...item.options].filter(Boolean).join(", ");
      return `<tr><td style="padding:4px 12px 4px 0">${item.quantity} × ${escapeHtml(item.name)}</td><td style="padding:4px 12px 4px 0;color:#7a5a66">${escapeHtml(detail)}</td><td>$${(item.priceUsd * item.quantity).toFixed(2)}</td></tr>`;
    })
    .join("");
  const html = `
    <div style="font-family:Georgia,serif;color:#3a2430">
      <h1 style="font-weight:400">Florifly demo order ${escapeHtml(input.id)}</h1>
      <p>${escapeHtml(input.name)} placed a demo order. No payment was taken.</p>
      <p>Reply to <a href="mailto:${escapeHtml(input.email)}">${escapeHtml(input.email)}</a></p>
      <table>${rows}</table>
      <p><strong>Total: $${input.totalUsd.toFixed(2)}</strong></p>
      ${input.notes ? `<p>Notes: ${escapeHtml(input.notes)}</p>` : ""}
    </div>`;

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM?.trim() || "Florifly <onboarding@resend.dev>",
        to: [STUDIO_INBOX],
        reply_to: input.email,
        subject: `Florifly demo order ${input.id}`,
        html,
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "not sent";
    logMailFailure(input.id, "network", message);
    return { sent: false, error: message };
  }
  if (!response.ok) {
    const text = await response.text();
    logMailFailure(input.id, response.status, text);
    return { sent: false, error: `Email service returned ${response.status}: ${text.slice(0, 180)}` };
  }
  return { sent: true };
}
