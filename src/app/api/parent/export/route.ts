import { fail, requireParent } from "@/lib/http";
import { exportFamily } from "@/lib/service";
export async function GET() {
  const id = await requireParent();
  if (!id) return fail("Non connecté", 401);
  return new Response(JSON.stringify(await exportFamily(id), null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="ostad-export.json"`, "Cache-Control": "no-store" } });
}
