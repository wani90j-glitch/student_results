/* ===== Students' works: every activity and performance task in one page, with the assessment =====
 * Each hand-in is assessed by AI on the rubric when the student submits it; the teacher sees all works here, approves
 * the AI's assessment and sends it to the student's page in one tap, or opens the full review.
 * "Achievement file": a snapshot of the works (no student names) for the job-performance evaluation committee,
 * opened from a QR code (a private link on the real site) and printable as a PDF with the QR code on it. */
const WK_FILTER = [["review", "بانتظار مراجعتك", "Waiting for your review"], ["retry", "تحتاج محاولة أخرى", "Need another try"], ["mastered", "أتقنت", "Mastered"], ["assigned", "لم تسلّم بعد", "Not handed in yet"], ["all", "الكل", "All"]];
function worksList() {
  const out = [];
  tsList().forEach((Tk) => Object.entries(Tk.students || {}).forEach(([sid, st]) => { const s = stu(sid); if (s) out.push({ Tk, sid, s, st, last: tsLast(st) }); }));
  return out;
}
function vWorks() {
  const all = worksList(), f = S.ui.wkF || "review";
  const pick = (w) => (f === "all" ? true : f === "review" ? w.st.status === "submitted" : w.st.status === f);
  const list = all.filter(pick).sort((a, b) => String((b.last || {}).at || "").localeCompare(String((a.last || {}).at || "")));
  const cnt = (k) => all.filter((w) => (k === "all" ? true : k === "review" ? w.st.status === "submitted" : w.st.status === k)).length;
  const card = (w) => {
    const max = tkMax(w.Tk), ev = w.st.ev, need = (max * w.Tk.mastery) / 100;
    return `<article class="wk"><header><b>${nm(w.s)}</b> <small class="muted">${esc(w.s.cls)}</small> ${tsPill(w.st.status)}</header>
      <p class="wkt">${esc(w.Tk.title)}</p>
      ${w.last ? subThumbs(w.last) : `<p class="muted small">${T("لم تسلّم بعد.", "Not handed in yet.")}</p>`}
      ${ev ? `<p class="small"><span class="chip ${ev.total >= need ? "ok" : "tm"}">${T("تقييم الذكاء الاصطناعي", "AI assessment")} ${fmt(ev.total)} / ${fmt(max)}</span> ${w.st.tg != null ? `<span class="chip">${T("المعتمد", "Approved")} ${fmt(w.st.tg)}</span>` : ""}</p><p class="muted small wkfb">${esc(shortText(ev.fb || "", 22))}</p>` : ""}
      <div class="row wrap">${w.last ? `<button class="btn sm ghost" data-act="tsReview" data-id="${esc(w.Tk.id)}" data-s="${w.sid}">${T("المراجعة الكاملة", "Full review")}</button>` : ""}${ev && w.st.status === "submitted" ? `<button class="btn sm" data-act="wkApprove" data-id="${esc(w.Tk.id)}" data-s="${w.sid}">${ev.total >= need ? T("اعتماد: أتقنت، وإرسال", "Approve: mastered, and send") : T("اعتماد: محاولة أخرى، وإرسال", "Approve: try again, and send")}</button>` : ""}</div></article>`;
  };
  return `<section class="card"><div class="hd"><h2>${T("أعمال الطالبات", "Students' works")}</h2><button class="btn" data-act="pfOpen">${T("ملف الإنجاز وباركود للجنة التقييم", "Achievement file and QR for the committee")}</button></div>
    <p class="muted">${T("كل الأنشطة والمهام الأدائية في مكان واحد. يُقيَّم كل عمل بالذكاء الاصطناعي على بنود التقييم فور تسليمه، ثم تعتمدين التقييم وترسلينه لصفحة الطالبة بضغطة، أو تفتحين المراجعة الكاملة لتعديل الدرجة والملاحظة.", "All activities and performance tasks in one place. Each hand-in is assessed by AI on the rubric as soon as it arrives; approve the assessment and send it to the student's page in one tap, or open the full review to change the mark and note.")}</p>
    <div class="row wrap">${WK_FILTER.map(([k, ar, en]) => `<button class="btn sm ${f === k ? "" : "ghost"}" data-act="wkF" data-k="${k}">${T(ar, en)} (${cnt(k)})</button>`).join("")}</div></section>
    <section class="wks">${list.length ? list.map(card).join("") : `<p class="muted card">${T("لا توجد أعمال في هذا التصنيف.", "No works here.")}</p>`}</section>`;
}
A.wkF = (el) => { S.ui.wkF = el.dataset.k; render(); };
/** Approve the AI's assessment as it is and send it to the student's page. */
A.wkApprove = (el) => guard(async () => {
  const Tk = S.tasks[el.dataset.id], sid = el.dataset.s, st = Tk.students[sid], ev = st.ev; if (!ev) return;
  const max = tkMax(Tk), status = ev.total >= (max * Tk.mastery) / 100 ? "mastered" : "retry", tg = Math.max(0, Math.min(max, ev.total)), tnote = st.tnote || "";
  await Store.set(`taskgrade/${Tk.id}/${sid}`, { status, tg, tnote });
  Object.assign(st, { status, tg, tnote }); render();
}, T("أُرسل التقييم إلى صفحة الطالبة.", "The assessment was sent to the student's page."));

/* ---------- the achievement file for the job-performance evaluation committee ---------- */
/** What the committee sees: the teacher's work and its effect, with the students anonymised. */
function portfolioSnapshot(withImages) {
  const s = S.settings, all = worksList(), subs = all.filter((w) => w.last);
  const evs = all.map((w) => w.st.ev && { p: (w.st.ev.total / tkMax(w.Tk)) * 100 }).filter(Boolean);
  const label = {}; let k = 0; const anon = (sid) => (label[sid] = label[sid] || T(`طالبة ${++k}`, `Student ${++k}`));
  let budget = 1200000;
  const tasks = tsList().map((Tk) => {
    const st = Object.entries(Tk.students || {}), done = st.filter(([, x]) => x.status === "mastered").length, handed = st.filter(([, x]) => (x.subs || []).length).length;
    const samples = st.filter(([, x]) => (x.subs || []).length).slice(0, 3).map(([sid, x]) => {
      const last = x.subs[x.subs.length - 1], th = withImages && last.th && last.th[0] && budget > 0 ? last.th[0] : null; if (th) budget -= th.length;
      return { who: anon(sid), status: x.status, ai: x.ev ? { total: x.ev.total, fb: shortText(x.ev.fb || "", 30) } : null, tg: x.tg, th };
    });
    return { title: Tk.title, at: String(Tk.at).slice(0, 10), skills: (Tk.skills || []).map((id) => (sk(id) || {}).name).filter(Boolean), rubric: Tk.rubric.map((r) => ({ c: r.c, max: r.max })), max: tkMax(Tk), mastery: Tk.mastery, students: st.length, handed, mastered: done, samples };
  });
  const tests = testsSorted().filter((t) => t.results && Object.keys(t.results).length).slice(0, 6).map((t) => { const g = groupStats(t), tot = testMax(t); return { name: t.name, n: g.n, before: g.n ? pct(g.mean0, tot) : 0, after: g.n ? pct(g.mean, tot) : 0 }; });
  return { v: 1, made: new Date().toISOString(), teacher: s.teacher, school: s.school, subject: s.subject, grade: s.grade, year: s.year,
    stats: { tasks: tasks.length, assigned: all.length, handed: subs.length, mastered: all.filter((w) => w.st.status === "mastered").length, ai: evs.length ? Math.round((evs.reduce((a, x) => a + x.p, 0) / evs.length) * 10) / 10 : null },
    impact: (s.impact && s.impact.before && s.impact.after) ? { before: s.impact.before.mean, after: s.impact.after.mean, n: s.impact.after.n } : null, tests, tasks };
}
function qrSvg(text, px = 220) {
  const q = qrcode(0, "M"); q.addData(unescape(encodeURIComponent(text))); q.make();
  const n = q.getModuleCount(), c = px / (n + 8); let d = "";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${((k + 4) * c).toFixed(2)} ${((r + 4) * c).toFixed(2)}h${c.toFixed(2)}v${c.toFixed(2)}h-${c.toFixed(2)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" role="img" aria-label="QR"><rect width="${px}" height="${px}" fill="#fff"/><path d="${d}" fill="#0e3f3c"/></svg>`;
}
A.pfOpen = () => modal(`<h3>${T("ملف الإنجاز للجنة تقييم الأداء الوظيفي", "Achievement file for the job-performance committee")}</h3>
  <p>${T("يجمع أعمالك في ملف واحد: الأنشطة والمهام الأدائية وبنود تقييمها، ونماذج من أعمال الطالبات مع تقييمها، ونتائج الاختبارات قبل التحسين وبعده، وأثر إتقان. تُخفى أسماء الطالبات (طالبة 1، طالبة 2…).", "Collects your work in one file: the activities and performance tasks with their rubrics, sample student works with their assessment, test results before and after improvement, and Itqan's impact. Student names are hidden (Student 1, Student 2…).")}</p>
  <label class="chk"><input type="checkbox" id="pfImg" checked> ${T("إرفاق صور مصغّرة من الأعمال (تأكدي أنها لا تُظهر أسماء الطالبات)", "Attach small images of the works (make sure they show no student names)")}</label>
  <div class="row end"><button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="pfMake">${T("إنشاء الملف والباركود", "Create the file and QR code")}</button></div>`);
A.pfMake = () => guard(async () => {
  const snap = portfolioSnapshot($("#pfImg").checked);
  let url;
  if (Store.savePortfolio) { const r = await Store.savePortfolio(snap); url = location.origin + "/p/" + r.token; }
  else url = "https://itqanloop.com/p/demo";
  S.pf = { snap, url };
  modal(`<h3>${T("ملف الإنجاز جاهز", "The achievement file is ready")}</h3>
    <div class="pfqr">${qrSvg(url)}<p class="muted small" dir="ltr">${esc(url)}</p></div>
    <p>${T("تمسح اللجنة الباركود فتفتح صفحة الملف للاطلاع فقط. يمكنك طباعة الملف مع الباركود.", "The committee scans the code to open the file (view only). You can also print the file with the code on it.")}</p>
    ${Store.savePortfolio ? "" : `<p class="note warn">${T("في الصفحة التجريبية الرابط مثال فقط. في الموقع الحقيقي يُنشأ رابط خاص لملفك.", "On the demo page the link is only an example; the real site creates a private link for your file.")}</p>`}
    <div class="row end"><button class="btn ghost" data-act="pfCopy">${T("نسخ الرابط", "Copy the link")}</button><button class="btn" data-act="pfPdf">${IC.dl} ${T("تنزيل الملف PDF مع الباركود", "Download the file (PDF) with the QR code")}</button></div>`);
});
A.pfCopy = () => guard(async () => { await navigator.clipboard.writeText(S.pf.url); }, T("نُسخ الرابط.", "Link copied."));
function docPortfolio() {
  const { snap: p, url } = S.pf, d = newDoc({ footer: "ملف الإنجاز – منصة إتقان" });
  header(d, [["المعلمة", p.teacher], ["المادة", p.subject], ["الصف", p.grade], ["العام الدراسي", p.year]]);
  titleBand(d, "ملف الإنجاز: الأنشطة والمهام الأدائية وأثرها", "للجنة تقييم الأداء الوظيفي · أسماء الطالبات مخفية");
  // the QR code
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qrSvg(url, 300));
  d.y += 10; const qy = d.y;
  try { d.x.drawImage(img, MG, qy, 220, 220); } catch (e) { /* drawn below once loaded */ }
  text(d, `الأنشطة والمهام: ${p.stats.tasks} · أُسندت ${p.stats.assigned} مرة · سُلّم ${p.stats.handed} عملًا · أتقنت ${p.stats.mastered}${p.stats.ai != null ? ` · متوسط تقييم الذكاء الاصطناعي ${fmt(p.stats.ai)}%` : ""}`, { size: 21, maxW: d.W - 2 * MG - 250 });
  if (p.impact) text(d, `أثر إتقان: متوسط درجات الطالبات ${fmt(p.impact.before)}% قبل استخدام المنصة و${fmt(p.impact.after)}% بعده (${p.impact.n} طالبة).`, { size: 21, maxW: d.W - 2 * MG - 250 });
  text(d, "امسحي الباركود لفتح الملف على المنصة.", { size: 18, color: "#555", maxW: d.W - 2 * MG - 250 });
  d.y = Math.max(d.y, qy + 230);
  if (p.tests.length) { pdfH(d, "نتائج الاختبارات قبل التحسين وبعده"); p.tests.forEach((t) => pdfBarRow(d, `${t.name} (${t.n} طالبة) قبل ${fmt(t.before)}%`, t.after)); }
  p.tasks.forEach((t) => {
    pdfH(d, `${t.title} · ${t.at}`);
    text(d, `المهارات: ${t.skills.join("، ") || "—"}`, { size: 19 });
    text(d, `بنود التقييم: ${t.rubric.map((r) => `${r.c} (${r.max})`).join("، ")} · محك الإتقان ${t.mastery}%`, { size: 19 });
    text(d, `أُسندت إلى ${t.students} طالبة · سلّمت ${t.handed} · أتقنت ${t.mastered}`, { size: 19, w: 700 });
    t.samples.forEach((sm) => text(d, `• ${sm.who}: ${sm.ai ? `تقييم الذكاء الاصطناعي ${fmt(sm.ai.total)} من ${t.max} – ${sm.ai.fb}` : "لم يُقيَّم بعد"}${sm.tg != null ? ` · الدرجة المعتمدة ${fmt(sm.tg)}` : ""}`, { size: 18 }));
  });
  finishPages(d); d._qr = { img, page: 0, x: MG, y: qy }; return d;
}
A.pfPdf = () => guard(async () => {
  toast(T("جارٍ تجهيز ملف الإنجاز…", "Preparing the achievement file…")); await prepFonts();
  const d = docPortfolio(), q = d._qr;
  await new Promise((ok) => (q.img.complete ? ok() : ((q.img.onload = ok), (q.img.onerror = ok))));
  d.pages[q.page].getContext("2d").drawImage(q.img, q.x, q.y, 220, 220);
  await savePDF(d, `ملف الإنجاز – ${S.settings.teacher || ""}.pdf`);
}, T("الملف جاهز.", "File ready."));

NAV.splice(NAV.findIndex((n) => n[0] === "tasks") >= 0 ? NAV.findIndex((n) => n[0] === "tasks") + 1 : NAV.length, 0, ["works", "أعمال الطالبات"]);
