import { Studio } from "@/components/Studio";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[] }>;
}) {
  const params = await searchParams;
  const template = typeof params.template === "string" ? params.template : undefined;
  return <Studio template={template} />;
}
