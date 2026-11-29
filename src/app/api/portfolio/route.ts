/** Saves the teacher's achievement file and returns its private token (for the QR code). DELETE ?token= withdraws it. */
import { randomBytes } from "node:crypto";
import { caller, supabaseAdmin } from "@/lib/supabase/server";
import { fail, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const c = await caller();
  if (c.role !== "teacher") return fail("auth", 401);
  const raw = await req.text();
  if (raw.length > 2_500_000) return fail("too_large", 413);
  let data: any; try { data = JSON.parse(raw); } catch { return fail("invalid_argument", 400); }
  if (!data || data.v !== 1 || !Array.isArray(data.tasks)) return fail("invalid_argument", 400);
  const token = randomBytes(18).toString("base64url");
  const { error } = await supabaseAdmin().from("teacher_portfolios").insert({ token, teacher_id: c.teacher.id, data });
  if (error) return fail("server", 500);
  return json({ token });
}
export async function DELETE(req: Request) {
  const c = await caller();
  if (c.role !== "teacher") return fail("auth", 401);
  const token = new URL(req.url).searchParams.get("token") || "";
  await supabaseAdmin().from("teacher_portfolios").update({ revoked: true }).eq("token", token).eq("teacher_id", c.teacher.id);
  return json({ ok: true });
}
