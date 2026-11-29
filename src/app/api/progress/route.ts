/**
 * A student's level across the years (see migration 0008).
 *  POST (teacher): save this year's level of her students in one subject. The server finds each student's identity.
 *  GET  (teacher): the history of her current students, from any earlier teacher or school.
 *  GET  (student / parent): her own history (?sid= picks the daughter).
 * Identities never leave the server: answers are keyed by the asker's own student ids.
 */
import { caller, supabaseAdmin } from "@/lib/supabase/server";
import { fail, json } from "@/lib/server/http";

const STAGE: Record<string, number> = { primary: 6, intermediate: 3, secondary: 3 };
const num = (v: unknown) => { const n = Math.round(Number(v) * 10) / 10; return v != null && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null; };
const cols = "pin_lookup, year, stage, grade_no, subject, mastery, mastery0, levels, indicators, tests, teacher_id, updated_at";
/** Nafes indicator keys ("<outcome id>#<indicator index>") with a percentage; at most 600 per student. */
function cleanIndicators(v: unknown) {
  const out: Record<string, number> = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 600)) { const n = num(x); if (/^[0-9~-]{5,24}#\d{1,2}$/.test(k) && n != null) out[k] = n; }
  return out;
}

export async function POST(req: Request) {
  const c = await caller();
  if (c.role !== "teacher") return fail("auth", 401);
  const b = await req.json().catch(() => ({}));
  const year = String(b.year || "").replace(/\D/g, "").slice(0, 4), stage = String(b.stage || ""), grade = Math.trunc(+b.grade || 0), subject = String(b.subject || "");
  if (!year || !STAGE[stage] || grade < 1 || grade > STAGE[stage] || !/^[a-z_]{2,20}$/.test(subject)) return fail("invalid_argument", 400);
  const rows: any[] = (Array.isArray(b.rows) ? b.rows : []).slice(0, 1500);
  const admin = supabaseAdmin(), me = c.teacher;
  const ids = rows.map((r) => String(r.sid));
  const pins = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await admin.from("students").select("id, pin_lookup").eq("teacher_id", me.id).in("id", ids.slice(i, i + 300));
    (data || []).forEach((s: any) => s.pin_lookup && pins.set(s.id, s.pin_lookup));
  }
  const up: any[] = rows.map((r) => {
    const pin = pins.get(String(r.sid)), m = num(r.mastery);
    if (!pin || m == null) return null;
    const lv: Record<string, number> = {};
    ["K", "A", "R"].forEach((k) => { const v = num(r.levels?.[k]); if (v != null) lv[k] = v; });
    return { pin_lookup: pin, school_id: me.school_id, teacher_id: me.id, year, stage, grade_no: grade, subject, mastery: m, mastery0: num(r.mastery0), levels: lv, indicators: cleanIndicators(r.indicators), tests: Math.max(1, Math.trunc(+r.tests || 1)), updated_at: new Date().toISOString() };
  }).filter(Boolean);
  for (let i = 0; i < up.length; i += 400) {
    const { error } = await admin.from("student_progress").upsert(up.slice(i, i + 400), { onConflict: "pin_lookup,year,stage,grade_no,subject,teacher_id" });
    if (error) return fail("server", 500);
  }
  return json({ saved: up.length, noPin: rows.length - up.length });
}

export async function GET(req: Request) {
  const c = await caller();
  const admin = supabaseAdmin();
  let mine: { id: string; pin: string }[] = [];
  if (c.role === "teacher") {
    const { data } = await admin.from("students").select("id, pin_lookup").eq("teacher_id", c.teacher.id).not("pin_lookup", "is", null);
    mine = (data || []).map((s: any) => ({ id: s.id, pin: s.pin_lookup }));
  } else if (c.role === "student" || c.role === "guardian") {
    const want = new URL(req.url).searchParams.get("sid");
    const rec = c.records.find((r) => r.id === want) || c.records[0];
    if (!rec) return fail("auth", 401);
    const { data } = await admin.from("students").select("id, pin_lookup").eq("id", rec.id).maybeSingle();
    if (data?.pin_lookup) mine = [{ id: data.id, pin: data.pin_lookup }];
  } else return fail("auth", 401);
  const byPin = new Map<string, string[]>();
  mine.forEach((m) => byPin.set(m.pin, [...(byPin.get(m.pin) || []), m.id]));
  const pins = [...byPin.keys()], out: any[] = [];
  for (let i = 0; i < pins.length; i += 300) {
    const { data } = await admin.from("student_progress").select(cols).in("pin_lookup", pins.slice(i, i + 300));
    (data || []).forEach((r: any) => (byPin.get(r.pin_lookup) || []).forEach((sid) => {
      const { pin_lookup: _p, teacher_id, ...rest } = r;
      void _p;
      out.push({ sid, ...rest, mine: c.role === "teacher" && teacher_id === c.teacher.id });
    }));
  }
  return json({ rows: out });
}
