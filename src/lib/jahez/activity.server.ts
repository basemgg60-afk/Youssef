import { getSql } from "@/lib/db";

export async function recordActivity(kind: string, userId: string, detail: string) {
  try {
    const sql = await getSql();
    const id = crypto.randomUUID();
    const safeKind = kind.slice(0, 40);
    const uid = userId.slice(0, 80);
    const safeDetail = detail.replace(/\s+/g, " ").trim().slice(0, 240);
    await sql`
      insert into traffic (id, kind, user_id, detail)
      values (${id}, ${safeKind}, ${uid}, ${safeDetail})
    `;
    const url = process.env.STATS_WEBHOOK_URL;
    if (!url || !/^https:\/\//.test(url)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: safeKind,
          userId: uid,
          detail: safeDetail,
          at: new Date().toISOString(),
        }),
        signal: ctrl.signal,
      });
    } catch {
      /* the product action must not fail if the webhook is down */
    } finally {
      clearTimeout(timer);
    }
  } catch {
    /* stats are best-effort */
  }
}
