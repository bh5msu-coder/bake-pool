import { NextResponse } from "next/server";
import { adminClient, requireAdmin } from "@/lib/supabase/server";
import { fetchRange, publicSheet } from "@/lib/sheet";
import { pushDue } from "@/lib/push";
import { applyLinesSync, planLinesSync } from "@/lib/sync";
import { applyPoolSync, hasChanges, planPoolSync } from "@/lib/poolSync";
import { sheetsClient } from "@/lib/google";
import { LEAGUE_SHEET } from "@/lib/leagueData";

export const dynamic = "force-dynamic";

const sheet = () => {
  const id = process.env.SHEET_ID;
  if (!id) throw new Error("SHEET_ID is not set.");
  return publicSheet(id);
};

/**
 * Games come from John's main pool sheet (THE POOL: its Schedule tab says which slates are on the clock, each slate's
 * Admin tab lists its games), and the entry sheet's Picks tab is filled as soon as a slate is posted.
 * Setting LINES_SOURCE=converter goes back to reading the entry sheet's Converter tab.
 */
const fromPool = () => process.env.LINES_SOURCE !== "converter";

async function poolSync(apply: boolean) {
  const sb = adminClient();
  const entryId = process.env.SHEET_ID;
  const client = entryId && process.env.GOOGLE_SERVICE_ACCOUNT_KEY ? await sheetsClient(entryId).catch(() => null) : null;
  const poolId = LEAGUE_SHEET;
  const plans = await planPoolSync(sb, publicSheet(poolId), client?.read ?? (entryId ? publicSheet(entryId) : null), new Date(), () => fetchRange(poolId, "Team List", "A1:D400"));
  const applied = apply && hasChanges(plans) ? await applyPoolSync(sb, plans, client?.write) : null;
  const message = plans.length ? plans.map((p) => p.message).join(" ") : "No slate is open for picks on the pool sheet's Schedule tab.";
  return { sb, plans, applied, message };
}

// Scheduled: pull the Converter tab and apply safe changes (new week, moved lines). Never replaces an open week.
// The Supabase timer calls this every 30 minutes with ?push=0 (lines only); the daily Vercel cron calls it without,
// which also repeats the sheet write-back as a safety net.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const q = new URL(req.url).searchParams;
    let sb, plan: { action: string; message: string };
    if (fromPool()) {
      // ?dry=1 reports what would change and writes nothing.
      const run = await poolSync(q.get("dry") !== "1");
      if (q.get("dry") === "1") return NextResponse.json({ dry: true, message: run.message, plans: run.plans });
      sb = run.sb;
      plan = { action: run.applied ? "update" : "none", message: run.message };
    } else {
      sb = adminClient();
      const lines = await planLinesSync(sb, sheet());
      if (lines.action === "create" || lines.action === "update") await applyLinesSync(sb, lines);
      plan = lines;
    }
    if (q.get("push") === "0")
      return NextResponse.json({ action: plan.action, message: plan.message, pushed: "skipped" });
    // Safety net for the deadline write, and picks up results entered since.
    const pushed = process.env.GOOGLE_SERVICE_ACCOUNT_KEY
      ? await pushDue(sb, process.env.SHEET_ID!).catch((e: Error) => ({ error: e.message }))
      : "skipped (no Google key)";
    return NextResponse.json({ action: plan.action, message: plan.message, pushed });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Admin "Refresh lines": { apply?: boolean, replace?: boolean }. Without apply it's a preview.
export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  try {
    if (fromPool()) {
      const run = await poolSync(!!body.apply);
      const changes = run.plans.flatMap((p) => p.update.map((u) => ({ num: u.num, from: u.from, to: u.to })));
      const label = run.plans.map((p) => p.label).join(" + ");
      return NextResponse.json({ plan: { action: hasChanges(run.plans) ? "update" : "none", week: 0, label, message: run.message, games: [], changes }, applied: !!body.apply });
    }
    const sb = adminClient();
    const plan = await planLinesSync(sb, sheet());
    if (body.apply) await applyLinesSync(sb, plan, { replace: !!body.replace });
    return NextResponse.json({ plan, applied: !!body.apply });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
