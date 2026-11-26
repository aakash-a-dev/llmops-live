import { DOCS, PRODUCT } from "@/lib/content";

export function GET() {
  const md = [
    `# ${PRODUCT} help center`,
    "",
    "The knowledge base the Prompt Lab bot answers from. v2 and v3 search these documents and must cite them by id; v1 never sees them.",
    "",
    ...DOCS.flatMap((d) => [`## [${d.id}] ${d.title}`, "", d.text, ""]),
  ].join("\n");
  return new Response(md, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${PRODUCT.toLowerCase()}-knowledge-base.md"`,
    },
  });
}
