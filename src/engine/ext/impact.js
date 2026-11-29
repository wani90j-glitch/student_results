/* ===== Measuring Itqan's impact in the target subjects (Nafes; Tahsili and Qudurat) =====
 * The teacher of a target subject records her students' marks before she starts with Itqan, and again after using it.
 * Only the class figures are kept (number of students, mean %, share at 80%+), never names; the platform's front page
 * shows the improvement across all teachers ("Itqan in numbers"). */
const IMPACT_SUBJ = ["reading", "arabic", "math", "science", "physics", "chemistry", "biology"];
const isTargetSubject = () => IMPACT_SUBJ.includes(coreOf());
/** Marks pasted as lines "name, mark" (or just marks), out of `of`: class figures only. */
function marksFigures(text, of) {
  const vals = String(text || "").split(/\r?\n/).map((ln) => { const nums = ln.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).match(/\d+(?:[.,]\d+)?/g); return nums ? +nums[nums.length - 1].replace(",", ".") : null; }).filter((v) => v != null && v >= 0 && v <= of);
  if (!vals.length) return null;
  const p = vals.map((v) => (v / of) * 100);
  return { n: p.length, mean: Math.round((p.reduce((a, b) => a + b, 0) / p.length) * 10) / 10, high: Math.round((p.filter((x) => x >= 80).length / p.length) * 1000) / 10 };
}
function impactCard() {
  if (S.role !== "teacher" || S.peek || !isTargetSubject()) return "";
  const im = S.settings.impact || {}, b = im.before, a = im.after;
  const fig = (x) => `${fmt(x.mean)}% <small class="muted">(${x.n} ${T("طالبة", "students")}${x.high != null ? ` · ${fmt(x.high)}% ${T("بلغن 80%", "at 80%+")}` : ""})</small>`;
  const subj = T(CORE[coreOf()][0], CORE[coreOf()][1]);
  if (!b) return `<section class="card impact"><h2>${T("قبل أن تبدئي: سجّلي درجات طالباتك", "Before you start: record your students' marks")} · ${subj}</h2>
    <p>${T("مادتك من المواد المستهدفة في الاختبارات الوطنية. سجّلي درجات طالباتك الحالية (مثل آخر اختبار قبل إتقان)، ثم سجّليها مرة أخرى بعد استخدام المنصة، فيظهر أثر إتقان على طالباتك وعلى المنصة كلها.", "Your subject is a national-test target. Record your students' current marks (e.g. the last test before Itqan), then record them again after using the platform, to show Itqan's effect on your students and across the platform.")}</p>
    <p class="muted small">${T("تُحفظ أرقام الفصل فقط (العدد والمتوسط ونسبة من بلغن 80%)، دون أسماء.", "Only class figures are kept (count, mean and share at 80%+), no names.")}</p>
    <div class="row"><button class="btn" data-act="impOpen" data-w="before">${T("تسجيل الدرجات قبل إتقان", "Record marks before Itqan")}</button></div></section>`;
  if (!a) {
    const days = Math.floor((Date.now() - new Date(b.at).getTime()) / 864e5), ready = days >= 30 || testsSorted().some((t) => t.results && Object.keys(t.results).length && t.date >= b.at);
    return `<section class="card impact"><h2>${T("قياس أثر إتقان", "Measuring Itqan's impact")} · ${subj}</h2>
      <p>${T("قبل إتقان", "Before Itqan")}: <b>${fig(b)}</b> · <span class="muted">${esc(b.label || "")} ${esc(String(b.at).slice(0, 10))}</span></p>
      ${ready ? `<p class="note warn">${T("مضى على بدايتك مع إتقان وقت كافٍ. سجّلي درجات طالباتك الآن بعد استخدام المنصة لقياس الأثر.", "Enough time has passed since you started with Itqan. Record your students' marks now, after using the platform, to measure the impact.")}</p>` : `<p class="muted">${T("بعد أن تستخدمي المنصة في اختبار وتحسين، سجّلي الدرجات مرة أخرى.", "After using the platform for a test and an improvement round, record the marks again.")}</p>`}
      <div class="row wrap"><button class="btn${ready ? "" : " ghost"}" data-act="impOpen" data-w="after">${T("تسجيل الدرجات بعد استخدام إتقان", "Record marks after using Itqan")}</button><button class="lnk" data-act="impOpen" data-w="before">${T("تعديل درجات ما قبل", "Edit the before marks")}</button></div></section>`;
  }
  const d = Math.round((a.mean - b.mean) * 10) / 10;
  return `<section class="card impact"><h2>${T("أثر إتقان على طالباتك", "Itqan's impact on your students")} · ${subj}</h2>
    <div class="grid4"><div class="tile"><b>${fmt(b.mean)}%</b><span>${T("قبل إتقان", "Before Itqan")} · ${esc(b.label || "")}</span></div><div class="tile"><b>${fmt(a.mean)}%</b><span>${T("بعد استخدام إتقان", "After using Itqan")} · ${esc(a.label || "")}</span></div><div class="tile"><b class="${d >= 0 ? "" : "lowc"}" dir="ltr">${d >= 0 ? "+" : ""}${fmt(d)}</b><span>${T("نقطة تغيّر في المتوسط", "points change in the mean")}</span></div>${b.high != null && a.high != null ? `<div class="tile"><b dir="ltr">${fmt(b.high)}% → ${fmt(a.high)}%</b><span>${T("من بلغن 80% فأكثر", "share at 80%+")}</span></div>` : ""}</div>
    <p class="muted small">${T("تُضاف هذه الأرقام (دون أسماء) إلى «إتقان في أرقام» في الصفحة الرئيسية للمنصة.", "These figures (no names) are added to “Itqan in numbers” on the platform's front page.")}</p>
    <div class="row wrap"><button class="btn sm ghost" data-act="impOpen" data-w="after">${T("تحديث درجات ما بعد", "Update the after marks")}</button><button class="lnk" data-act="impNew">${T("بدء قياس جديد", "Start a new measurement")}</button></div></section>`;
}
A.impOpen = (el) => {
  const w = el.dataset.w, cur = ((S.settings.impact || {})[w]) || {};
  const last = testsSorted().find((t) => t.results && Object.keys(t.results).length);
  modal(`<h3>${w === "before" ? T("الدرجات قبل استخدام إتقان", "Marks before using Itqan") : T("الدرجات بعد استخدام إتقان", "Marks after using Itqan")}</h3>
    <p class="muted">${T("اكتبي متوسط الفصل، أو الصقي درجات الطالبات (كل طالبة في سطر: الاسم ثم الدرجة) فيُحسب المتوسط. لا تُحفظ الأسماء.", "Type the class mean, or paste the marks (one student per line: name then mark) and the mean is computed. Names are not kept.")}</p>
    <label class="fld">${T("مصدر الدرجات", "Source of the marks")}<input id="imLabel" value="${esc(cur.label || "")}" placeholder="${w === "before" ? T("مثل: اختبار الفترة الأولى 1447 قبل إتقان", "e.g. Period 1 test, before Itqan") : T("مثل: اختبار الفترة الثانية بعد إتقان", "e.g. Period 2 test, after Itqan")}"></label>
    <div class="grid2"><label class="fld">${T("عدد الطالبات", "Number of students")}<input id="imN" inputmode="numeric" value="${cur.n ?? ""}"></label><label class="fld">${T("متوسط الدرجات %", "Mean mark %")}<input id="imMean" inputmode="decimal" value="${cur.mean ?? ""}"></label><label class="fld">${T("نسبة من بلغن 80% فأكثر (اختياري)", "Share at 80%+ (optional)")}<input id="imHigh" inputmode="decimal" value="${cur.high ?? ""}"></label></div>
    <details class="sheet"><summary>${T("أو الصقي درجات الطالبات", "Or paste the students' marks")}</summary><label class="fld">${T("الدرجة من", "Out of")}<input id="imOf" inputmode="numeric" value="20"></label><textarea id="imList" rows="6" placeholder="${T("طالبة أولى، 15\nطالبة ثانية، 18", "Student one, 15\nStudent two, 18")}"></textarea><button class="btn sm ghost" data-act="impCalc">${T("احسب من القائمة", "Compute from the list")}</button></details>
    ${w === "after" && last ? `<button class="btn sm ghost" data-act="impLast">${T(`استخدام نتيجة «${last.name}» بعد التحسين`, `Use “${last.name}” after improvement`)}</button>` : ""}
    <small id="imErr" class="err"></small>
    <div class="row end"><button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="impSave" data-w="${w}">${T("حفظ", "Save")}</button></div>`);
};
A.impCalc = () => { const f = marksFigures($("#imList").value, +$("#imOf").value || 20); if (!f) { $("#imErr").textContent = T("لم أجد درجات في القائمة.", "No marks found in the list."); return; } $("#imN").value = f.n; $("#imMean").value = f.mean; $("#imHigh").value = f.high; $("#imList").value = ""; };
A.impLast = () => {
  const t = testsSorted().find((x) => x.results && Object.keys(x.results).length); if (!t) return;
  const g = groupStats(t), tot = testMax(t);
  $("#imN").value = g.n; $("#imMean").value = pct(g.mean, tot); $("#imHigh").value = g.n ? Math.round((g.students.filter((x) => x.score / tot >= 0.8).length / g.n) * 1000) / 10 : "";
  if (!$("#imLabel").value) $("#imLabel").value = `${t.name} (${T("بعد التحسين", "after improvement")})`;
};
A.impSave = (el) => guard(async () => {
  const n = Math.trunc(+$("#imN").value), mean = +String($("#imMean").value).replace("٫", "."), hv = $("#imHigh").value, high = hv === "" ? null : +hv;
  if (!(n > 0) || !(mean >= 0 && mean <= 100) || (high != null && !(high >= 0 && high <= 100))) { $("#imErr").textContent = T("اكتبي عدد الطالبات ومتوسطًا بين 0 و100.", "Enter the number of students and a mean between 0 and 100."); return; }
  const im = (S.settings.impact = Object.assign({ core: coreOf() }, S.settings.impact || {}));
  im[el.dataset.w] = { at: today(), label: $("#imLabel").value.trim().slice(0, 80), n, mean: Math.round(mean * 10) / 10, high: high == null ? null : Math.round(high * 10) / 10 };
  await save.settings(); A.close(); render();
  if (Store.publicStats) Store.publicStats().then((p) => { if (p) S.pub = p; }).catch(() => {});
}, T("حُفظت الدرجات.", "Marks saved."));
A.impNew = () => guard(async () => { S.settings.impact = { core: coreOf(), before: (S.settings.impact || {}).after ? { ...S.settings.impact.after } : null, history: [...((S.settings.impact || {}).history || []), S.settings.impact].slice(-6) }; await save.settings(); render(); }, T("بدأ قياس جديد: درجات «بعد» السابقة صارت «قبل».", "New measurement started: the previous “after” marks are now “before”."));
const _natCard3 = natCard;
natCard = function () { return impactCard() + _natCard3(); };
