export type PieceKind = "ring" | "necklace" | "bracelet" | "earrings";
export type Metal = "silver" | "gold";
export type Finish = "polished" | "brushed" | "hammered";
export type StoneKind = "diamond" | "pink-sapphire" | "sapphire" | "ruby" | "emerald" | "pearl";
export type StoneCut = "round" | "oval" | "princess" | "emerald" | "pear" | "marquise" | "cushion";
export type SettingStyle = "prong" | "bezel";
export type BandProfile = "court" | "flat" | "knife" | "dome";
export type RingStyle = "band" | "solitaire" | "halo" | "three-stone" | "signet" | "eternity";
export type NecklaceStyle = "pendant" | "solitaire" | "nameplate" | "charm";
export type BraceletStyle = "bangle" | "cuff" | "tennis" | "charm";
export type EarringStyle = "stud" | "hoop" | "huggie" | "drop";
export type ChainStyle = "cable" | "curb" | "rope" | "box" | "paperclip";
export type PendantShape = "circle" | "oval" | "heart" | "bar" | "teardrop" | "initial";
export type EngraveFont = "script" | "brush" | "serif" | "sans" | "armenian-serif" | "armenian-sans";
export type EngravePlace = "inside" | "signet" | "pendant" | "band";

export type Design = {
  kind: PieceKind;
  metal: Metal;
  finish: Finish;
  ring: {
    style: RingStyle;
    size: number;
    bandWidth: number;
    bandThickness: number;
    profile: BandProfile;
    comfortFit: boolean;
    stone: StoneKind;
    cut: StoneCut;
    stoneMm: number;
    setting: SettingStyle;
    prongs: 4 | 6;
    haloMm: number;
    sideStoneMm: number;
    engraving: string;
    font: EngraveFont;
    engravePlace: EngravePlace;
  };
  necklace: {
    style: NecklaceStyle;
    chain: ChainStyle;
    lengthIn: number;
    chainMm: number;
    pendant: PendantShape;
    pendantW: number;
    pendantH: number;
    pendantT: number;
    stone: StoneKind;
    cut: StoneCut;
    stoneMm: number;
    setting: SettingStyle;
    engraving: string;
    font: EngraveFont;
    hollowBack: boolean;
    /** Nameplate only. Off makes the letters themselves the piece. */
    backPlate: boolean;
    /** Capital letter height of a cut-out name. */
    letterMm: number;
  };
  bracelet: {
    style: BraceletStyle;
    innerMm: number;
    width: number;
    thickness: number;
    gapMm: number;
    stoneCount: number;
    stone: StoneKind;
    stoneMm: number;
    charm: PendantShape;
    engraving: string;
    font: EngraveFont;
  };
  earrings: {
    style: EarringStyle;
    diameter: number;
    tubeMm: number;
    dropMm: number;
    stone: StoneKind;
    cut: StoneCut;
    stoneMm: number;
    setting: SettingStyle;
  };
};

export type GemInstance = {
  cut: StoneCut | "pearl";
  kind: StoneKind;
  mm: number;
  position: [number, number, number];
  rotation: [number, number, number];
};

export type ChainPreview = {
  style: ChainStyle;
  radiusMm: number;
  lengthMm: number;
  linkMm: number;
  drape: "necklace" | "bracelet";
};

export type BuildNote = { level: "info" | "warn"; text: string };

export type SolidMesh = {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
};

export type BuiltPiece = {
  mesh: SolidMesh;
  gems: GemInstance[];
  chain: ChainPreview | null;
  /** Ring centers when the chain joins the piece at both ends instead of one bail. */
  chainAnchors: [[number, number], [number, number]] | null;
  volumeMm3: number;
  weightG: number;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  notes: BuildNote[];
  printableParts: number;
};
