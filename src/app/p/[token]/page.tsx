/** The achievement file opened from the QR code: view only, students anonymised. */
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "ملف الإنجاز – إتقان", robots: { index: false, follow: false } };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export default async function Portfolio({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) notFound();
  const { data: row } = await supabaseAdmin().from("teacher_portfolios").select("data, revoked, created_at").eq("token", token).maybeSingle();
  if (!row || row.revoked) notFound();
  const p: any = row.data;
  return (
    <main dir="rtl" lang="ar" className="pf">
      <header className="pf-head">
        <div><b>إتقان</b> · <span>ملف الإنجاز</span></div>
        <small>للجنة تقييم الأداء الوظيفي · أسماء الطالبات مخفية · {String(row.created_at).slice(0, 10)}</small>
      </header>
      <section className="card"><h1>{p.teacher}</h1><p>{p.school} · {p.subject} · {p.grade} · {p.year}</p>
        <div className="grid4">
          <div className="tile"><b>{p.stats.tasks}</b><span>نشاطًا ومهمة أدائية</span></div>
          <div className="tile"><b>{p.stats.handed}</b><span>عملًا سلّمته الطالبات</span></div>
          <div className="tile"><b>{p.stats.mastered} / {p.stats.assigned}</b><span>أتقنّ المطلوب</span></div>
          {p.stats.ai != null && <div className="tile"><b>{p.stats.ai}%</b><span>متوسط تقييم الأعمال (ذكاء اصطناعي)</span></div>}
        </div>
        {p.impact && <p className="note ok">أثر إتقان: متوسط درجات الطالبات {p.impact.before}% قبل استخدام المنصة و{p.impact.after}% بعده ({p.impact.n} طالبة).</p>}
      </section>
      {p.tests?.length > 0 && <section className="card"><h2>نتائج الاختبارات قبل التحسين وبعده</h2>
        <table className="tbl"><thead><tr><th>الاختبار</th><th>الطالبات</th><th>قبل</th><th>بعد</th></tr></thead><tbody>
          {p.tests.map((t: any, i: number) => <tr key={i}><td>{t.name}</td><td>{t.n}</td><td>{t.before}%</td><td><b>{t.after}%</b></td></tr>)}
        </tbody></table></section>}
      {p.tasks.map((t: any, i: number) => (
        <section className="card" key={i}><h2>{t.title} <small>{t.at}</small></h2>
          <p><b>المهارات:</b> {t.skills.join("، ") || "—"}</p>
          <p><b>بنود التقييم:</b> {t.rubric.map((r: any) => `${r.c} (${r.max})`).join("، ")} · محك الإتقان {t.mastery}%</p>
          <p>أُسندت إلى {t.students} طالبة · سلّمت {t.handed} · أتقنت {t.mastered} ({pct(t.mastered, t.students)}%)</p>
          <div className="pf-samples">{t.samples.map((s: any, k: number) => (
            <figure key={k}>{s.th && /^data:image\/(jpeg|png|webp);base64,/.test(s.th) && <img src={s.th} alt={`عمل ${s.who}`} />}
              <figcaption><b>{s.who}</b>{s.ai && <> · تقييم الذكاء الاصطناعي {s.ai.total} من {t.max}<br /><small>{s.ai.fb}</small></>}{s.tg != null && <> · المعتمد {s.tg}</>}</figcaption></figure>))}</div>
        </section>))}
      <footer className="pf-foot">منصة إتقان · itqanloop.com</footer>
    </main>
  );
}
