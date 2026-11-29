/**
 * Which Nafes indicators the other teachers of the same subject and stage, in the same school, have covered
 * (ticked by them, or matched to a skill they tested). Lets the teacher of a tested grade (e.g. 3rd intermediate)
 * see what 1st and 2nd intermediate covered. Only teachers who joined the school (school plan) are counted.
 */
import { caller, supabaseAdmin } from "@/lib/supabase/server";
import { fail, json } from "@/lib/server/http";

const coreFromText = (s: string) => (/رياض/.test(s) ? "math" : /علوم/.test(s) ? "science" : /لغتي|قراءة/.test(s) ? "reading" : /عربي/.test(s) ? "arabic" : "other");
export async function GET() {
  const c = await caller();
  if (c.role !== "teacher") return fail("auth", 401);
  const admin = supabaseAdmin(), me = c.teacher, ms = me.settings || {};
  const myCore = ms.core || coreFromText(me.subject || ""), myStage = ms.stage || "intermediate";
  const { data: mine } = await admin.from("school_members").select("school_id").eq("user_id", me.id).eq("role", "teacher").eq("status", "active").maybeSingle();
  if (!mine) return json({ joined: false, teachers: [] });
  const { data: mates } = await admin.from("school_members").select("user_id").eq("school_id", mine.school_id).eq("role", "teacher").eq("status", "active").neq("user_id", me.id);
  const ids = (mates || []).map((m: any) => m.user_id);
  if (!ids.length) return json({ joined: true, teachers: [] });
  const { data: ts } = await admin.from("teachers").select("id, display_name, subject, settings").in("id", ids);
  const same = (ts || []).filter((t: any) => { const s = t.settings || {}; const core = s.core || coreFromText(t.subject || ""); const norm = (k: string) => (k === "arabic" ? "reading" : k); return norm(core) === norm(myCore) && (s.stage || "intermediate") === myStage; });
  return json({ joined: true, teachers: same.map((t: any) => { const s = t.settings || {}; return { name: t.display_name, gradeNo: s.gradeNo || null, keys: [...new Set([...Object.keys(s.nafesCov || {}), ...(Array.isArray(s.nafesAuto) ? s.nafesAuto : [])])].slice(0, 2000) }; }) });
}
