export type PieceKind = "ring" | "necklace" | "bracelet" | "earrings";

export type PieceSize = {
  id: string;
  label: string;
  innerDiameterMm: number | null;
};

export type PieceChoice = {
  id: string;
  label: string;
};

export type PieceCustomization = {
  id: string;
  label: string;
  type: "choice" | "text" | "number";
  options: PieceChoice[];
  defaultValue: string;
  maxLength: number;
  min: number | null;
  max: number | null;
  step: number | null;
  unit: string;
};

export type PieceParams = {
  format: "florifly-piece";
  version: 1;
  name: string;
  kind: PieceKind;
  description: string;
  priceUsd: number;
  model: string;
  stone: string;
  units: "mm";
  modeledSize: {
    system: string;
    size: string;
    innerDiameterMm: number | null;
  };
  sizes: PieceSize[];
  customizations: PieceCustomization[];
  published: boolean;
  quantity: number;
};

const KINDS: PieceKind[] = ["ring", "necklace", "bracelet", "earrings"];

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function multiline(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
}

function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}

function slugId(value: string, fallback: string): string {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return slug || fallback;
}

export function pieceSlug(name: string): string {
  return slugId(name, "piece");
}

export function sanitizePieceParams(input: unknown): PieceParams {
  const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const kind = KINDS.includes(src.kind as PieceKind) ? (src.kind as PieceKind) : "ring";
  const price = num(src.priceUsd);
  const modeled = src.modeledSize && typeof src.modeledSize === "object" ? (src.modeledSize as Record<string, unknown>) : {};
  const sizesIn = Array.isArray(src.sizes) ? src.sizes : [];
  const customIn = Array.isArray(src.customizations) ? src.customizations : [];

  const sizes: PieceSize[] = sizesIn.slice(0, 40).map((item, index) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const label = text(row.label, 24) || text(row.id, 24) || String(index + 1);
    const diameter = num(row.innerDiameterMm);
    return {
      id: slugId(text(row.id, 40) || label, `size-${index + 1}`),
      label,
      innerDiameterMm: diameter && diameter > 0 ? Math.round(diameter * 100) / 100 : null,
    };
  });

  const customizations: PieceCustomization[] = customIn.slice(0, 20).map((item, index) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const type = row.type === "text" || row.type === "number" ? row.type : "choice";
    const optionsIn = Array.isArray(row.options) ? row.options : [];
    const options = optionsIn.slice(0, 24).map((option, optionIndex) => {
      const choice = option && typeof option === "object" ? (option as Record<string, unknown>) : { label: String(option ?? "") };
      const label = text(choice.label, 40) || text(choice.id, 40) || `Option ${optionIndex + 1}`;
      return { id: slugId(text(choice.id, 40) || label, `option-${optionIndex + 1}`), label };
    });
    const label = text(row.label, 40) || `Option ${index + 1}`;
    return {
      id: slugId(text(row.id, 40) || label, `custom-${index + 1}`),
      label,
      type,
      options: type === "choice" ? options : [],
      defaultValue: text(row.defaultValue ?? row.default, 80),
      maxLength: Math.min(80, Math.max(1, Math.round(num(row.maxLength) ?? 18))),
      min: num(row.min),
      max: num(row.max),
      step: num(row.step),
      unit: text(row.unit, 12),
    };
  });

  const name = text(src.name, 80) || "Untitled piece";
  return {
    format: "florifly-piece",
    version: 1,
    name,
    kind,
    description: multiline(src.description, 2000),
    priceUsd: price === null ? 0 : Math.max(0, Math.round(price * 100) / 100),
    model: text(src.model, 120) || "model.step",
    stone: text(src.stone, 120),
    units: "mm",
    modeledSize: {
      system: text(modeled.system, 16) || (kind === "ring" ? "US" : ""),
      size: text(modeled.size, 16),
      innerDiameterMm: num(modeled.innerDiameterMm),
    },
    sizes,
    customizations,
    published: src.published !== false,
    quantity: Math.max(0, Math.min(9999, Math.round(num(src.quantity) ?? 1))),
  };
}

export function validatePieceParams(params: PieceParams): string | null {
  if (params.name.length < 2) return "Give the piece a name.";
  if (!params.description) return "Add a description.";
  if (params.priceUsd <= 0) return "Set a price above zero.";
  if (params.sizes.length === 0) return "Add at least one size.";
  if (!Number.isInteger(params.quantity) || params.quantity < 0) return "Set how many of this piece are available.";
  for (const custom of params.customizations) {
    if (custom.type === "choice" && custom.options.length === 0) {
      return `${custom.label} needs at least one choice.`;
    }
  }
  return null;
}

export const RING_PACKAGE_EXAMPLE: PieceParams = {
  format: "florifly-piece",
  version: 1,
  name: "Ridgewood Band",
  kind: "ring",
  description: "A plain band with a comfort fit. Choose the size, metal, and an optional engraving.",
  priceUsd: 480,
  model: "model.step",
  stone: "",
  units: "mm",
  modeledSize: { system: "US", size: "7", innerDiameterMm: 17.35 },
  sizes: [
    { id: "6", label: "6", innerDiameterMm: 16.51 },
    { id: "7", label: "7", innerDiameterMm: 17.35 },
    { id: "8", label: "8", innerDiameterMm: 18.19 },
  ],
  customizations: [
    {
      id: "metal",
      label: "Metal",
      type: "choice",
      options: [
        { id: "gold", label: "14k gold" },
        { id: "silver", label: "Sterling silver" },
      ],
      defaultValue: "gold",
      maxLength: 18,
      min: null,
      max: null,
      step: null,
      unit: "",
    },
    {
      id: "engraving",
      label: "Engraving",
      type: "text",
      options: [],
      defaultValue: "",
      maxLength: 18,
      min: null,
      max: null,
      step: null,
      unit: "",
    },
  ],
  published: true,
  quantity: 1,
};
