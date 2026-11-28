/* ===== The teacher's profile: school stage, subjects and classes; the student list in and out (PDF, Excel);
 * national tests (Nafes for primary and intermediate, Qudurat and Tahsili for secondary) ===== */
const STAGES = { primary: ["الابتدائية", "Primary"], intermediate: ["المتوسطة", "Intermediate"], secondary: ["الثانوية", "Secondary"] };
const NAT = { nafes: ["اختبار محاكاة نافس", "Nafes practice test"], qudurat: ["اختبار محاكاة القدرات", "Qudurat practice test"], tahsili: ["اختبار محاكاة التحصيلي", "Tahsili practice test"] };
Object.keys(NAT).forEach((k) => (TYPES[k] = NAT[k][0]));
const stageOf = () => S.settings.stage || "intermediate";
function natFor(stage) { return stage === "secondary" ? ["qudurat", "tahsili"] : ["nafes"]; }
/** The test types the builder offers: the school's own tests, plus the national tests of the teacher's stage. */
function testTypesFor() { return ["p1", "p2", "final", ...natFor(stageOf())]; }
const NAT_NOTE = {
  primary: ["نافس يقيس طالبات الصف الثالث والسادس الابتدائي في القراءة والرياضيات والعلوم، بالمستويات المعرفية نفسها التي تقيسها إتقان: المعرفة والتطبيق والاستدلال.", "Nafes assesses grades 3 and 6 in reading, maths and science, on the same cognitive levels Itqan measures: knowing, applying and reasoning."],
  intermediate: ["نافس يقيس طالبات الصف الثالث المتوسط في الرياضيات والعلوم والقراءة، بالمستويات المعرفية نفسها التي تقيسها إتقان: المعرفة والتطبيق والاستدلال.", "Nafes assesses grade 9 (3rd intermediate) in maths, science and reading, on the same cognitive levels Itqan measures: knowing, applying and reasoning."],
  secondary: ["القدرات العامة تقيس القدرة اللفظية والكمية، والتحصيلي يقيس تحصيل مواد الأحياء والكيمياء والفيزياء والرياضيات للمرحلة الثانوية كاملة.", "Qudurat (General Aptitude) measures verbal and quantitative ability; Tahsili measures achievement in biology, chemistry, physics and maths across secondary school."],
};
const GRADE_NO = { "الأول": 1, "الثاني": 2, "الثالث": 3, "الرابع": 4, "الخامس": 5, "السادس": 6 };
function classPrefix() {
  const have = (S.settings.classList && S.settings.classList[0]) || classes()[0] || "";
  const m = /^(\d+)\s*\//.exec(have); if (m) return m[1];
  const g = Object.keys(GRADE_NO).find((w) => String(S.settings.grade || "").includes(w));
  return g ? String(GRADE_NO[g]) : "1";
}

/* ---------- the school page: stage, grade, classes, subjects, national tests ---------- */
function profCard() {
  const s = S.settings, cl = (s.classList && s.classList.length ? s.classList : classes());
  return `<section class="card"><h2>${T("المرحلة والمواد والفصول", "Stage, subjects and classes")}</h2>
    <p class="muted">${T("تُستخدم في ترويسة الأوراق، وفي قوائم الفصول، وفي اختيار الاختبارات الوطنية المناسبة لمرحلتك.", "Used in paper headers, class lists, and to offer the national tests of your stage.")}</p>
    <div class="grid2">
      <label class="fld">${T("المرحلة الدراسية", "School stage")}<select id="pf_stage">${Object.entries(STAGES).map(([k, l]) => opt(k, T(l[0], l[1]), stageOf())).join("")}</select></label>
      <label class="fld">${T("الصف", "Grade")}<input id="pf_grade" value="${esc(s.grade)}" placeholder="${T("الثالث المتوسط", "3rd intermediate")}"></label>
      <label class="fld">${T("عدد الفصول", "Number of classes")}<input id="pf_n" type="number" inputmode="numeric" min="1" max="30" value="${cl.length || 1}"></label>
      <label class="fld">${T("أسماء الفصول (بينها فاصلة)", "Class names (comma-separated)")}<input id="pf_cls" value="${esc(cl.join("، "))}" placeholder="3/1، 3/2، 3/3"></label>
    </div>
    <div class="row wrap"><button class="btn ghost sm" data-act="pfGen">${T("كتابة أسماء الفصول من العدد", "Fill class names from the number")}</button></div>
    <h3>${T("المواد", "Subjects")}</h3>
    <div class="row wrap">${S.subjects.map((x) => `<span class="chip">${esc(x.name)}${x.grade ? " · " + esc(x.grade) : ""}</span>`).join("")}<button class="btn sm ghost" data-act="subjNew">${IC.plus} ${T("إضافة مادة", "Add subject")}</button></div>
    <p class="muted">${T("لكل مادة مهاراتها وأسئلتها، وتختارين المادة من صفحة «المهارات».", "Each subject has its own skills and questions; pick the subject on the Skills page.")}</p>
    <h3>${T("الاختبارات الوطنية لمرحلتك", "National tests for your stage")}</h3>
    <p>${T(NAT_NOTE[stageOf()][0], NAT_NOTE[stageOf()][1])}</p>
    <div class="row wrap">${natFor(stageOf()).map((k) => `<span class="chip ok">${T(NAT[k][0], NAT[k][1])}</span>`).join("")}</div>
    <p class="muted">${T("عند إنشاء اختبار اختاري نوعه «اختبار محاكاة…»، فيظهر في الرئيسية تقرير الاستعداد له.", "When you build a test, choose the “… practice test” type, and the readiness report appears on the home page.")}</p>
    <div class="row end"><button class="btn" data-act="pfSave">${T("حفظ", "Save")}</button></div></section>`;
}
A.pfGen = () => { const n = Math.max(1, Math.min(30, +($("#pf_n").value) || 1)), p = classPrefix(); $("#pf_cls").value = Array.from({ length: n }, (_, i) => `${p}/${i + 1}`).join("، "); };
A.pfSave = () => guard(async () => {
  const list = $("#pf_cls").value.split(/[,،\n]+/).map((x) => x.trim()).filter(Boolean);
  S.settings.stage = $("#pf_stage").value; S.settings.grade = $("#pf_grade").value.trim(); S.settings.classList = [...new Set(list)].slice(0, 30);
  await save.settings(); render();
}, T("حُفظت المرحلة والفصول.", "Stage and classes saved."));
const _vSchool0 = vSchool;
vSchool = function () { return profCard() + _vSchool0(); };

/* ---------- the student list: from a PDF (e.g. a Noor class list) for review, and out as Excel or PDF ---------- */
function listCard() {
  const n = S.roster.length;
  return `<section class="card"><div class="hd"><h2>${T("قائمة الطالبات: رفع وتنزيل", "Student list: upload and download")}</h2></div>
    <p class="muted">${T("ارفعي قائمة الفصل ملف PDF (مثل كشف نظام نور)، فتظهر الأسماء في المربع أدناه لتراجعيها قبل الإضافة. ونزّلي القائمة الحالية إكسل أو PDF مرتبة بالفصول.", "Upload a class list as a PDF (such as a Noor list); the names appear in the box below for you to check before adding. Download the current list as Excel or PDF, sorted by class.")}</p>
    <div class="row wrap">
      <label class="btn ghost">${T("رفع قائمة PDF", "Upload PDF list")}<input type="file" accept=".pdf,application/pdf" hidden data-chg="rosterPdf"></label>
      ${n ? `<button class="btn ghost" data-act="rosterXlsx">${IC.dl} ${T("تنزيل القائمة Excel", "Download list (Excel)")}</button><button class="btn ghost" data-act="rosterPdfOut">${IC.dl} ${T("تنزيل القائمة PDF", "Download list (PDF)")}</button>` : ""}
    </div></section>`;
}
const _vStudents0 = vStudents;
vStudents = function () { return listCard() + _vStudents0(); };

/** Reads the text lines of a PDF in reading order (right to left), one line per row of the table. */
async function pdfLines(file) {
  if (!window.pdfjsLib) { await loadScript("/vendor/pdf.min.js"); if (window.pdfjsLib) window.pdfjsLib.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.js"; }
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  for (let p = 1; p <= Math.min(pdf.numPages, 40); p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), rows = new Map();
    tc.items.forEach((it) => {
      const s = String(it.str || "").normalize("NFKC"); if (!s.trim()) return;
      const y = Math.round(it.transform[5] / 4), size = Math.abs(it.transform[0]) || 10;
      (rows.get(y) || rows.set(y, []).get(y)).push({ x: it.transform[4], w: it.width || 0, s, size });
    });
    // letters and words that touch belong together; a small gap is a space; a wide gap is the next table column
    [...rows.entries()].sort((a, b) => b[0] - a[0]).forEach(([, items]) => {
      items.sort((a, b) => b.x - a.x);
      const cells = []; let cur = "", left = null;
      items.forEach((it) => {
        const right = it.x + it.w, gap = left == null ? 0 : left - right;
        if (left == null) cur = it.s; else if (gap > it.size * 1.6) { cells.push(cur.trim()); cur = it.s; } else cur += (gap > it.size * 0.18 ? " " : "") + it.s;
        left = it.x;
      });
      if (cur.trim()) cells.push(cur.trim());
      out.push(cells.map((c) => c.replace(/\s+/g, " ")));
    });
  }
  // some PDFs store Arabic in visual order: then words come out reversed ("ةمطاف"), so turn them back
  const words = out.flat().join(" ").split(/\s+/), rev = words.filter((w) => /لا$/.test(w) || /^ة/.test(w)).length, fwd = words.filter((w) => /^ال/.test(w) || /ة$/.test(w)).length;
  const fix = rev > fwd ? (s) => (/[؀-ۿ]/.test(s) ? [...s].reverse().join("") : s) : (s) => s;
  return out.map((cells) => cells.map(fix));
}
C.rosterPdf = (el) => guard(async () => {
  const f = el.files && el.files[0]; if (!f) return;
  const lines = await pdfLines(f);
  // each row becomes "name, class, ID": the ID is the 10-digit number, the class looks like 3/1, a leading number is the row number
  const rows = lines.map((cells) => {
    let ln = cells.join(" ").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const nid = (ln.match(/(?:^|\s)(\d{10})(?=\s|$)/) || [])[1] || "", cls = (ln.match(/(?:^|\s)(\d{1,2}\s*\/\s*\d{1,2})(?=\s|$)/) || [])[1] || "";
    if (nid) ln = ln.replace(nid, " "); if (cls) ln = ln.replace(cls, " ");
    const name = ln.replace(/(^|\s)\d+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
    return { name, cls: cls.replace(/\s/g, ""), nid };
  }).filter((r) => (r.nid || r.cls) && /[؀-ۿ]{2,}/.test(r.name) && r.name.split(" ").length >= 2).map((r) => [r.name, r.cls, r.nid].filter(Boolean).join("، "));
  if (!rows.length) throw { message: T("لم أجد أسماء في الملف. إن كان صورة ممسوحة فارفعي ملف إكسل بدلًا منه.", "No names found. If the file is a scanned image, upload an Excel file instead.") };
  const ta = $("#rosterText"); if (ta) { ta.value = rows.join("\n"); ta.rows = Math.min(14, rows.length + 1); ta.scrollIntoView({ behavior: "smooth", block: "center" }); }
  el.value = "";
}, T("ظهرت الأسماء في المربع. راجعيها ثم اضغطي «إضافة إلى القائمة».", "The names are in the box. Check them, then tap “Add to the list”."));

const rosterSorted = () => classes().flatMap((c) => sortedStudents(c));
A.rosterXlsx = () => guard(async () => {
  if (!window.XLSX) throw { message: T("مكتبة إكسل لم تُحمَّل. تحققي من الاتصال.", "The Excel library did not load. Check the connection.") };
  const aoa = [["رقم الورقة", "اسم الطالبة", "الفصل"], ...rosterSorted().map((s) => [s.no, s.name, s.cls])];
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{ wch: 10 }, { wch: 42 }, { wch: 10 }]; ws["!views"] = [{ RTL: true }];
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, "الطالبات");
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  await saveBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `قائمة الطالبات – ${S.settings.grade || ""}.xlsx`);
}, T("الملف جاهز: قائمة الطالبات", "File ready: student list"));
function docRoster() {
  const s = S.settings, d = newDoc({ footer: "قائمة الطالبات" });
  classes().forEach((c, i) => {
    if (i) addPage(d);
    const W = d.W - 2 * MG, R = d.W - MG, list = sortedStudents(c);
    header(d, [["المادة", s.subject], ["الصف", `${s.grade} ${c}`], ["المعلمة", s.teacher], ["العام الدراسي", s.year]]);
    titleBand(d, `قائمة طالبات الفصل ${c}`, `${list.length} طالبة`);
    d.y += 12;
    const cols = [["م", 0.08], ["اسم الطالبة", 0.52], ["ملاحظات", 0.4]];
    const head = () => { let rx = R; cols.forEach(([t, w]) => { cell(d.x, rx, d.y, w * W, 52, t, { fill: "#1f1f1f", color: "#fff", w: 700, size: 20 }); rx -= w * W; }); d.y += 52; };
    head();
    list.forEach((st) => { if (ensure(d, 48)) head(); let rx = R; [String(st.no), st.name, ""].forEach((v, k) => { cell(d.x, rx, d.y, cols[k][1] * W, 48, v, { size: 20, align: k === 1 ? "right" : "center" }); rx -= cols[k][1] * W; }); d.y += 48; });
  });
  finishPages(d); return d;
}
A.rosterPdfOut = () => pdfBusy(T("قائمة الطالبات", "student list"), docRoster, `قائمة الطالبات – ${S.settings.grade || ""}`);

/* ---------- home: readiness for the national tests of the teacher's stage ---------- */
function natCard() {
  if (S.role !== "teacher") return "";
  const kinds = natFor(stageOf()), done = testsSorted().filter((t) => NAT[t.type] && t.results && Object.keys(t.results).length);
  const L = { K: T("المعرفة", "Knowing"), A: T("التطبيق", "Applying"), R: T("الاستدلال", "Reasoning") };
  const names = kinds.map((k) => T(NAT[k][0].replace("اختبار محاكاة ", ""), NAT[k][1].replace(" practice test", ""))).join(T(" و", " and "));
  if (!done.length) return `<section class="card"><h2>${T("الاستعداد للاختبارات الوطنية", "Readiness for national tests")}: ${names}</h2>
    <p>${T(NAT_NOTE[stageOf()][0], NAT_NOTE[stageOf()][1])}</p>
    <p class="muted">${T("أنشئي اختبارًا من صفحة «الاختبارات» واختاري نوعه «اختبار محاكاة…»، فيظهر هنا: الإتقان في كل مستوى معرفي، ومن تحتاج تدريبًا قبل الاختبار الوطني.", "Build a test on the Tests page and choose a “… practice test” type; this card then shows mastery per cognitive level and who needs practice before the national test.")}</p>
    <div class="row"><a class="btn ghost sm" href="#tests">${T("الذهاب إلى الاختبارات", "Go to Tests")}</a></div></section>`;
  const t = done[0], g = groupStats(t), tot = testMax(t), k = (S.settings.kpi && S.settings.kpi.crit) || 80, ready = g.students.filter((x) => pct(x.score, tot) >= k).length;
  const nat = S.settings.kpi && S.settings.kpi.national !== "" && S.settings.kpi.national != null ? +S.settings.kpi.national : null, mean = g.n ? pct(g.mean, tot) : 0;
  return `<section class="card"><h2>${T("الاستعداد للاختبارات الوطنية", "Readiness for national tests")}: ${esc(t.name)}</h2>
    <div class="grid4"><div class="tile"><b>${mean}%</b><span>${T("متوسط الإتقان", "Mean mastery")}</span></div><div class="tile"><b>${ready} / ${g.n}</b><span>${T(`بلغن ${k}% فأكثر`, `reached ${k}% or more`)}</span></div>
      ${Object.entries(g.levels).filter(([, v]) => v.t).map(([key, v]) => `<div class="tile"><b>${pct(v.c, v.t)}%</b><span>${L[key]}</span></div>`).join("")}</div>
    ${nat != null ? `<p class="note ${mean >= nat ? "ok" : "warn"}">${T(`المرجع الوطني المسجّل (${esc(S.settings.kpi.nationalLabel || "نافس")}): ${nat}%. متوسط طالباتك ${mean >= nat ? "أعلى منه" : "أقل منه"} بـ ${Math.abs(Math.round((mean - nat) * 10) / 10)} نقطة.`, `Recorded national reference (${esc(S.settings.kpi.nationalLabel || "Nafes")}): ${nat}%. Your students' mean is ${Math.abs(Math.round((mean - nat) * 10) / 10)} points ${mean >= nat ? "above" : "below"} it.`)}</p>` : `<p class="muted">${T("لمقارنة النتيجة بمتوسط نافس الوطني أو متوسط إدارتك، سجّلي الرقم في «المستهدفات» بصفحة الجودة.", "To compare with the national Nafes mean or your directorate's mean, enter it under Targets on the Quality page.")}</p>`}
    <p class="muted">${T("أضعف مستوى معرفي هو أولوية التدريب قبل الاختبار الوطني. وتجدين مهارات كل طالبة واختبار التحسين المناسب لها في «التحليل» و«اختبار التحسين».", "The weakest cognitive level is the training priority before the national test. Each student's skills and her improvement test are on the Analysis and Improvement pages.")}</p></section>`;
}
const _vHome0 = vHome;
vHome = function () { return _vHome0() + natCard(); };
