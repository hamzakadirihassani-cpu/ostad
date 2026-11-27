import { json, requireChild } from "@/lib/http";
import { childReport } from "@/lib/service";
export async function GET(req: Request) {
  const auth = await requireChild(new URL(req.url).searchParams.get("childId"));
  if ("error" in auth) return auth.error;
  return json({ child: auth.child, ...(await childReport(auth.child.id)) });
}
