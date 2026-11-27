import { endAuthSession } from "@/lib/auth";
import { json } from "@/lib/http";
export async function POST() {
  await endAuthSession();
  return json({ ok: true });
}
