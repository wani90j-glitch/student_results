/**
 * The school's official national results (migration 0009).
 *  GET: teachers and staff of the school read them.
 *  POST: the principal or the academic deputy save one card (kind + year + grade); a teacher may too when her
 *        school has no active principal on Itqan (individual plan). DELETE (?id=): same people.
 */
import { caller, supabaseAdmin } from "@/lib/supabase/server";
import { fail, json } from "@/lib/server/http";

async function who() {
  const c = await caller();
  if (c.role === "teacher") return { c, school: c.teacher.school_id as string, canEdit: null as boolean | null };
  if (c.role === "staff") return { c, school: c.staff.school_id as string, canEdit: ["principal", "academic_deputy"].includes(c.staff.role) };
  return null;
}
async function teacherMayEdit(school: string) {
  const { count } = await supabaseAdmin().from("school_members").select("id", { count: "exact", head: true }).eq("school_id", school).eq("role", "principal").eq("status", "active");
  return !count;
}
export async function GET() {
  const w = await who(); if (!w) return fail("auth", 401);
  const { data } = await supabaseAdmin().from("national_results").select("id, kind, year, grade, data, updated_at").eq("school_id", w.school).order("year", { ascending: false });
  const canEdit = w.canEdit ?? (await teacherMayEdit(w.school));
  return json({ rows: data || [], canEdit });
}
export async function POST(req: Request) {
  const w = await who(); if (!w) return fail("auth", 401);
  if (!(w.canEdit ?? (await teacherMayEdit(w.school)))) return fail("forbidden", 403);
  const raw = await req.text();
  if (raw.length > 60000) return fail("too_large", 413);
  const b = JSON.parse(raw || "{}");
  const kind = String(b.kind || ""), year = String(b.year || "").replace(/\D/g, "").slice(0, 4), grade = String(b.grade || "").slice(0, 20);
  if (!["nafes", "tahsili", "qudurat"].includes(kind) || year.length !== 4 || typeof b.data !== "object" || !b.data) return fail("invalid_argument", 400);
  const { data, error } = await supabaseAdmin().from("national_results").upsert({ school_id: w.school, kind, year, grade, data: b.data, created_by: w.c.user!.id, updated_at: new Date().toISOString() }, { onConflict: "school_id,kind,year,grade" }).select("id").single();
  if (error) return fail("server", 500);
  return json({ id: data.id });
}
export async function DELETE(req: Request) {
  const w = await who(); if (!w) return fail("auth", 401);
  if (!(w.canEdit ?? (await teacherMayEdit(w.school)))) return fail("forbidden", 403);
  const id = new URL(req.url).searchParams.get("id") || "";
  await supabaseAdmin().from("national_results").delete().eq("id", id).eq("school_id", w.school);
  return json({ ok: true });
}
