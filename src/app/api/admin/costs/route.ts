import { q } from "@/lib/db";
import { fail, json } from "@/lib/http";
/** Tableau de bord des coûts IA mesurés (accès par jeton administrateur). */
export async function GET(req: Request) {
  const token = process.env.OSTAD_ADMIN_TOKEN;
  if (!token || req.headers.get("authorization") !== `Bearer ${token}`) return fail("Accès refusé", 403);
  return json({
    totals: await q.get("SELECT COUNT(*) AS calls, COALESCE(SUM(cost_usd),0) AS usd, COALESCE(SUM(input_tokens),0) AS input, COALESCE(SUM(output_tokens),0) AS output, COALESCE(AVG(latency_ms),0) AS avg_latency_ms FROM ai_usage"),
    byTask: await q.all("SELECT task, model, COUNT(*) AS calls, SUM(cost_usd) AS usd, AVG(latency_ms) AS avg_latency_ms FROM ai_usage GROUP BY task, model"),
    perChild: await q.all("SELECT child_id, SUM(cost_usd) AS usd, COUNT(*) AS calls FROM ai_usage GROUP BY child_id ORDER BY usd DESC LIMIT 50"),
    families: await q.get("SELECT COUNT(*) AS n FROM parents"),
    children: await q.get("SELECT COUNT(*) AS n FROM children"),
  });
}
