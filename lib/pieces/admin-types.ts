import type { PieceParams } from "./schema";
export { RING_PACKAGE_EXAMPLE } from "./schema";
export type { PieceCustomization, PieceParams } from "./schema";

export type PieceRecordLike = {
  id: string;
  slug: string;
  params: PieceParams;
  modelName: string;
  updatedAt: string;
};
