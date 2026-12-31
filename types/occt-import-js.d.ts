declare module "occt-import-js" {
  type OcctModule = {
    ReadStepFile: (
      content: Uint8Array,
      params: {
        linearUnit?: string;
        linearDeflectionType?: "bounding_box_ratio" | "absolute_value";
        linearDeflection?: number;
        angularDeflection?: number;
      } | null,
    ) => {
      success?: boolean;
      meshes?: { name?: string; color?: number[]; attributes?: { position?: { array?: number[] } }; index?: { array?: number[] } }[];
    };
  };
  export default function occtimportjs(): Promise<OcctModule>;
}
