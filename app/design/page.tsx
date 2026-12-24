import { Suspense } from "react";
import { Studio } from "@/components/Studio";

export default function DesignPage() {
  return (
    <Suspense fallback={<div className="viewer-fallback">Opening the studio…</div>}>
      <Studio />
    </Suspense>
  );
}
