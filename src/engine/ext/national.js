/* ===== The school's official national results: Nafes; Qudurat and Tahsili =====
 * Entered once a year from the school's card (Education and Training Evaluation Commission). School level only.
 * Staff (principal, deputies, counselor) and teachers see the whole card; a teacher's home page shows only her
 * subject, with her own Itqan skills in detail under each national sub-domain. */
const NAT_KIND = { nafes: ["نافس", "Nafes"], tahsili: ["التحصيلي", "Tahsili"], qudurat: ["القدرات العامة", "Qudurat (General Aptitude)"] };
const NAFES_SUBJ = {
  math: { t: ["الرياضيات", "Maths"], d: ["الأعداد والعمليات عليها", "الجبر", "الهندسة والقياس", "البيانات والاحتمالات"] },
  science: { t: ["العلوم", "Science"], d: ["علوم الحياة", "علم الأرض والفلك", "العلوم الفيزيائية والكيميائية"] },
  reading: { t: ["القراءة", "Reading"], d: ["استيعاب المقروء", "دلالات الألفاظ"] },
};
const QT_DOMAINS = { tahsili: ["أحياء", "كيمياء", "فيزياء", "رياضيات"], qudurat: ["كمي", "لفظي"] };
const LEVELS4 = [["مرتفع", "High", "#2f8f62"], ["متوسط", "Medium", "#8fd0ae"], ["منخفض", "Low", "#e8c15a"], ["منخفض جدًا", "Very low", "#c4523b"]];
/** Which part of the cards concerns the teacher's core subject. */
function natPartsFor(core) {
  return {
    nafes: { math: "math", science: "science", reading: "reading", arabic: "reading" }[core] || null,
    tahsili: { biology: "أحياء", chemistry: "كيمياء", physics: "فيزياء", math: "رياضيات" }[core] || null,
    qudurat: { math: "كمي", arabic: "لفظي", reading: "لفظي" }[core] || null,
  };
}
const nv = (v) => (v === "" || v == null || !Number.isFinite(+v) ? null : +v);

/* ---------- small charts (inline SVG, the platform's own colours) ---------- */
function distBar(d) {
  const v = (d || []).map((x) => nv(x) || 0), sum = v.reduce((a, b) => a + b, 0) || 1;
  return `<div class="ndist" role="img" aria-label="${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}">${v.map((x, i) => x ? `<span style="flex:${x / sum};background:${LEVELS4[i][2]}"><b>${fmt(x)}%</b></span>` : "").join("")}</div>
    <div class="legend">${LEVELS4.map((l) => `<span><i class="sq" style="background:${l[2]}"></i>${T(l[0], l[1])}</span>`).join("")}</div>`;
}
function yearLine(series, unit) {
  const ys = Object.keys(series || {}).filter((y) => nv(series[y]) != null).sort();
  if (!ys.length) return `<p class="muted">—</p>`;
  const W = 420, H = 170, P = 34, vals = ys.map((y) => nv(series[y])), lo = Math.max(0, Math.min(...vals) - 10), hi = Math.min(100, Math.max(...vals) + 10) || 100;
  const x = (i) => (ys.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (ys.length - 1)), y = (v) => H - 30 - ((v - lo) / (hi - lo || 1)) * (H - 60);
  const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return `<svg class="nline" viewBox="0 0 ${W} ${H}" role="img" aria-label="${ys.map((yy, i) => `${yy}: ${vals[i]}${unit}`).join("، ")}">
    <line x1="${P / 2}" x2="${W - P / 2}" y1="${H - 30}" y2="${H - 30}" stroke="#dbe6e1"/>
    ${ys.length > 1 ? `<polyline points="${pts}" fill="none" stroke="#1f5e57" stroke-width="3"/>` : ""}
    ${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#1f5e57"/><text x="${x(i)}" y="${y(v) - 11}" text-anchor="middle" font-size="14" font-weight="700" fill="#0e3f3c">${fmt(v)}${unit}</text><text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="13" fill="#5d716e">${ys[i]}</text>`).join("")}
  </svg>`;
}
function domBars(list) {
  const l = (list || []).filter((d) => d && d.name);
  if (!l.length) return "";
  return `<div class="ndoms">${l.map((d) => { const v = nv(d.v); return `<div class="ndom"><span>${esc(d.name)}</span><span class="nbar"><i class="${v == null ? "" : band(v)}" style="width:${v == null ? 0 : Math.max(2, v)}%"></i></span><b>${v == null ? "—" : fmt(v) + "%"}</b></div>`; }).join("")}</div>`;
}
const change = (series) => { const ys = Object.keys(series || {}).filter((y) => nv(series[y]) != null).sort(); if (ys.length < 2) return ""; const d = Math.round((nv(series[ys[ys.length - 1]]) - nv(series[ys[ys.length - 2]])) * 100) / 100; return `<span class="chip ${d >= 0 ? "ok" : "bad"}" dir="ltr">${d >= 0 ? "↑ +" : "↓ "}${d}</span>`; };

/* ---------- one card ---------- */
function nafesSubject(key, s, mine) {
  const sub = NAFES_SUBJ[key]; if (!s) return "";
  return `<section class="card ncard"><h2>${T("نافس", "Nafes")} · ${T(sub.t[0], sub.t[1])}</h2>
    <h3>${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}</h3>${distBar(s.dist)}
    <div class="grid2">
      <div><h3>${T("متوسط درجة الطالبات", "Students' mean score")} ${change(s.mean)}</h3>${yearLine(s.mean, "")}</div>
      <div><h3>${T("نسبة من اجتزن الحد الأدنى للإتقان", "Share who passed the minimum mastery level")} ${change(s.pass)}</h3>${yearLine(s.pass, "%")}</div>
    </div>
    <h3>${T("نسبة من اجتزن الحد الأدنى للإتقان في المجالات الفرعية", "Share who passed the minimum mastery level, by sub-domain")}</h3>${domBars(s.domains)}
    ${mine ? mySkillsByDomain(s.domains) : ""}</section>`;
}
function qtCard(row, onlyDomain) {
  const d = row.data || {}, k = row.kind;
  const doms = onlyDomain ? (d.domains || []).filter((x) => x.name === onlyDomain) : d.domains;
  return `<section class="card ncard"><h2>${T(NAT_KIND[k][0], NAT_KIND[k][1])}${d.track ? " · " + esc(d.track) : ""} · ${esc(row.year)}</h2>
    <div class="grid4"><div class="tile"><b>${nv(d.examinees) ?? "—"}</b><span>${T("عدد المختبرات", "Examinees")}</span></div><div class="tile"><b>${nv(d.mean) ?? "—"}</b><span>${T("متوسط الدرجات", "Mean score")}</span></div>${nv(d.change) != null ? `<div class="tile"><b dir="ltr">${nv(d.change) >= 0 ? "+" : ""}${nv(d.change)}%</b><span>${T("مقدار التغيير", "Change")}</span></div>` : ""}</div>
    <h3>${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}</h3>${distBar(d.dist)}
    <p class="muted small">${T("مرتفع: 75 فأكثر · متوسط: 65 إلى أقل من 75 · منخفض: 55 إلى أقل من 65 · منخفض جدًا: أقل من 55", "High: 75+ · Medium: 65 to under 75 · Low: 55 to under 65 · Very low: under 55")}</p>
    <h3>${T("متوسط الدرجات في المجالات الفرعية", "Mean score by sub-domain")}</h3>${domBars(doms)}
    ${onlyDomain ? mySkillsByDomain(null) : ""}</section>`;
}
function nafesHead(row) {
  const d = row.data || {};
  return `<section class="card ncard"><h2>${T("نافس", "Nafes")} · ${esc(d.gradeLabel || row.grade || "")} · ${esc(row.year)}</h2>
    <div class="grid4"><div class="tile"><b>${nv(d.total) ?? "—"}</b><span>${T("عدد الطالبات", "Students")}</span></div><div class="tile"><b>${nv(d.examinees) ?? "—"}</b><span>${T("المختبرات", "Examinees")}</span></div></div>
    <h3>${T("نسبة من اجتزن الحد الأدنى للإتقان في المجالات الثلاثة معًا", "Share who passed the minimum mastery level in all three areas")} ${change(d.passAll)}</h3>${yearLine(d.passAll, "%")}</section>`;
}

/* ---------- the teacher's own skills under each national sub-domain ---------- */
const DOM_GUESS = [
  [/الحياة|الخلي|الوراث|الكائنات|النبات|الحيوان|جسم الإنسان|البيئة/, "علوم الحياة"],
  [/الأرض|البراكين|الزلازل|الصفائح|الفلك|الفضاء|الطقس|المناخ|الصخور/, "علم الأرض والفلك"],
  [/الذر|الجدول الدوري|العناصر|المادة|الطاقة|الحركة|القو|الكهرب|المغناطيس|الضوء|الصوت|التفاعل|المركبات/, "العلوم الفيزيائية والكيميائية"],
  [/الأعداد|العمليات|الكسور|النسب/, "الأعداد والعمليات عليها"], [/الجبر|المعادلات|الدوال|المتباينات/, "الجبر"],
  [/الهندسة|القياس|المساحة|الحجم|الزوايا/, "الهندسة والقياس"], [/البيانات|الإحصاء|الاحتمال/, "البيانات والاحتمالات"],
];
function domainOf(ch) { const m = (S.settings.domMap || {})[ch]; if (m !== undefined) return m; const g = DOM_GUESS.find(([rx]) => rx.test(ch)); return g ? g[1] : ""; }
function mySkillsByDomain(domains) {
  const t = testsSorted().find((x) => x.results && Object.keys(x.results).length);
  if (!t) return `<p class="muted">${T("تظهر هنا مهاراتك بالتفصيل تحت كل مجال بعد تصحيح أول اختبار.", "Your skills appear here under each sub-domain after your first marked test.")}</p>`;
  const g = groupStats(t), names = (domains || []).map((d) => d.name).filter(Boolean);
  const groups = {}; g.skills.forEach((o) => { const s = sk(o.id); if (!s) return; const dn = names.length ? domainOf(s.ch) : ""; (groups[dn] = groups[dn] || []).push({ ...o, s }); });
  const block = (title, list, nat) => {
    const c = list.reduce((a, o) => a + o.c, 0), tt = list.reduce((a, o) => a + o.t, 0), p = pct(c, tt);
    return `<div class="nmine"><div class="hd"><h4>${esc(title)}</h4><span>${T("إتقان طالباتك في إتقان", "Your students' mastery on Itqan")}: <b>${p}%</b>${nat != null ? ` · ${T("نافس", "Nafes")}: <b>${fmt(nat)}%</b>` : ""}</span></div>
      <ul class="plain nsk">${list.slice().sort((a, b) => a.pct - b.pct).map((o) => `<li><span class="lvl ${o.s.level}">${o.s.level}</span><span>${esc(o.s.name)} <small class="muted">· ${esc(o.s.ch)}</small></span>${mBar(o.pct)}</li>`).join("")}</ul></div>`;
  };
  const natOf = (n) => { const d = (domains || []).find((x) => x.name === n); return d ? nv(d.v) : null; };
  return `<h3>${T("مهاراتك بالتفصيل تحت كل مجال", "Your skills in detail under each sub-domain")} <small class="muted">· ${esc(t.name)}</small></h3>
    ${names.map((n) => (groups[n] ? block(n, groups[n], natOf(n)) : `<div class="nmine"><div class="hd"><h4>${esc(n)}</h4><span>${T("نافس", "Nafes")}: <b>${natOf(n) == null ? "—" : fmt(natOf(n)) + "%"}</b></span></div><p class="muted">${T(`لم تُختبر مهارات هذا المجال في «${esc(t.name)}» بعد. عند اختبارها تظهر هنا بالتفصيل.`, `This sub-domain's skills were not in “${esc(t.name)}” yet; they appear here once tested.`)}</p></div>`)).join("")}
    ${groups[""] ? block(names.length ? T("مهارات عامة (غير مربوطة بمجال)", "General skills (no sub-domain)") : T("مهارات مادتك", "Your subject's skills"), groups[""], null) : ""}
    ${names.length ? `<p class="muted">${T("رُبطت فصول المادة بالمجالات تلقائيًا من أسمائها. لتعديل الربط: ", "Chapters were matched to sub-domains from their names. To change: ")}<button class="lnk" data-act="natMap">${T("ربط الفصول بالمجالات", "Match chapters to sub-domains")}</button></p>` : ""}`;
}
A.natMap = () => {
  const chs = [...new Set(S.skills.map((s) => s.ch))], doms = [...new Set(Object.values(NAFES_SUBJ).flatMap((x) => x.d))];
  modal(`<h3>${T("ربط فصول المادة بمجالات نافس", "Match chapters to Nafes sub-domains")}</h3>
    <div class="grid2">${chs.map((c, i) => `<label class="fld">${esc(c)}<select data-ch="${esc(c)}" id="dm_${i}"><option value="">${T("— عامة —", "— general —")}</option>${doms.map((d) => opt(d, d, domainOf(c))).join("")}</select></label>`).join("")}</div>
    <div class="row end"><button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="natMapSave">${T("حفظ", "Save")}</button></div>`, true);
};
A.natMapSave = () => guard(async () => { const m = {}; document.querySelectorAll("#modal select[data-ch]").forEach((el) => (m[el.dataset.ch] = el.value)); S.settings.domMap = m; await save.settings(); A.close(); render(); }, T("حُفظ الربط.", "Saved."));

/* ---------- loading ---------- */
function natLoad() {
  if (S.nat) return S.nat;
  if (!S.natBusy && Store.national) { S.natBusy = true; Store.national().then((r) => { S.nat = { rows: r.rows || [], canEdit: !!r.canEdit }; }).catch(() => { S.nat = { rows: [], canEdit: false }; }).finally(() => { S.natBusy = false; render(); }); }
  return null;
}
const latest = (rows, kind) => rows.filter((r) => r.kind === kind).sort((a, b) => String(b.year).localeCompare(String(a.year)))[0];

/* ---------- staff: the whole card ---------- */
function stNational() {
  const n = natLoad();
  if (!n) return `<section class="card"><p class="muted">${T("جارٍ التحميل…", "Loading…")}</p></section>`;
  const kinds = ["nafes", "tahsili", "qudurat"].filter((k) => n.rows.some((r) => r.kind === k));
  const pick = kinds.includes(S.ui.natK) ? S.ui.natK : kinds[0];
  const head = `<section class="card"><div class="hd"><h2>${T("النتائج الوطنية للمدرسة", "The school's national results")}</h2><div class="row wrap">${n.rows.length ? `<button class="btn sm ghost" data-act="natPdf">${IC.dl} ${T("تنزيل PDF", "Download PDF")}</button>` : ""}${n.canEdit ? `<button class="btn sm" data-act="natEdit" data-k="nafes">${T("إدخال نتائج نافس", "Enter Nafes results")}</button><button class="btn sm ghost" data-act="natEdit" data-k="tahsili">${T("التحصيلي", "Tahsili")}</button><button class="btn sm ghost" data-act="natEdit" data-k="qudurat">${T("القدرات", "Qudurat")}</button>` : ""}</div></div>
    <p class="muted">${T("من بطاقة المدرسة الصادرة عن هيئة تقويم التعليم والتدريب، على مستوى المدرسة فقط. تُدخلها المديرة أو الوكيلة التعليمية مرة كل عام.", "From the school's card issued by the Education and Training Evaluation Commission, school level only. Entered once a year by the principal or the academic deputy.")}</p>
    ${kinds.length > 1 ? `<div class="row wrap">${kinds.map((k) => `<button class="btn sm ${k === pick ? "" : "ghost"}" data-act="natK" data-k="${k}">${T(NAT_KIND[k][0], NAT_KIND[k][1])}</button>`).join("")}</div>` : ""}</section>`;
  if (!kinds.length) return head + `<section class="card"><p class="muted">${T("لم تُدخل نتائج بعد.", "No results entered yet.")}</p></section>`;
  const row = latest(n.rows, pick);
  if (pick === "nafes") return head + nafesHead(row) + Object.keys(NAFES_SUBJ).map((k) => nafesSubject(k, (row.data.subjects || {})[k], false)).join("");
  return head + qtCard(row, null);
}
A.natK = (el) => { S.ui.natK = el.dataset.k; render(); };

/* ---------- teacher: her subject only, with her skills in detail ---------- */
function natTeacher() {
  if (S.role !== "teacher" || S.peek) return "";
  const n = natLoad(); if (!n) return "";
  const parts = natPartsFor(coreOf()), out = [];
  const nf = latest(n.rows, "nafes");
  if (nf && parts.nafes && (nf.data.subjects || {})[parts.nafes]) out.push(nafesSubject(parts.nafes, nf.data.subjects[parts.nafes], true));
  ["tahsili", "qudurat"].forEach((k) => { const r = latest(n.rows, k); if (r && parts[k] && (r.data.domains || []).some((d) => d.name === parts[k])) out.push(qtCard(r, parts[k])); });
  const edit = `<div class="row wrap">${out.length ? `<button class="btn sm ghost" data-act="natPdf" data-k="${coreOf()}">${IC.dl} ${T("تنزيل نتائج مادتي PDF", "Download my subject's results (PDF)")}</button>` : ""}${n.canEdit ? `<button class="btn sm ghost" data-act="natEdit" data-k="${stageOf() === "secondary" ? "tahsili" : "nafes"}">${T("إدخال نتائج المدرسة الرسمية", "Enter the school's official results")}</button>` : ""}</div>`;
  if (!out.length) return n.canEdit ? `<section class="card"><h2>${T("النتائج الوطنية الرسمية لمادتك", "Official national results for your subject")}</h2><p class="muted">${T("أدخلي نتائج مدرستك من بطاقة نافس أو القدرات والتحصيلي، فتظهر هنا نتائج مادتك ومهاراتك بالتفصيل تحت كل مجال.", "Enter your school's results from the Nafes or Qudurat/Tahsili card; your subject's results then appear here, with your skills in detail under each sub-domain.")}</p>${edit}</section>` : "";
  return `<div class="nwrap"><h2 class="nsec">${T("النتائج الوطنية الرسمية لمادتك", "Official national results for your subject")}</h2>${out.join("")}${edit}</div>`;
}
const _natCard1 = natCard;
natCard = function () { return natTeacher() + _natCard1(); };

/* ---------- entering a card (school level only) ---------- */
A.natEdit = (el) => {
  const k = el.dataset.k, n = S.nat || { rows: [] }, row = latest(n.rows, k) || { kind: k, year: "", grade: "", data: {} }, d = row.data || {};
  const inp = (p, v, ph) => `<input data-p="${p}" inputmode="decimal" value="${v == null ? "" : esc(v)}" placeholder="${ph || ""}">`;
  const dist = (p, v) => `<div class="ngrid4">${LEVELS4.map((l, i) => `<label class="fld sm">${T(l[0], l[1])} %${inp(p + "." + i, (v || [])[i])}</label>`).join("")}</div>`;
  let body;
  if (k === "nafes") {
    const years = (d.years || ["2023", "2025", "2026"]).join("، ");
    const ys = (d.years || ["2023", "2025", "2026"]);
    const yrRow = (p, obj, unit) => `<div class="ngrid4">${ys.map((y) => `<label class="fld sm">${y}${unit}${inp(p + "." + y, (obj || {})[y])}</label>`).join("")}</div>`;
    body = `<div class="grid2"><label class="fld">${T("العام الدراسي (هجري)", "School year (Hijri)")}<input id="nYear" value="${esc(row.year || "")}" placeholder="1447"></label><label class="fld">${T("الصف", "Grade")}<input data-p="gradeLabel" value="${esc(d.gradeLabel || "")}" placeholder="ثالث متوسط"></label>
      <label class="fld">${T("عدد الطالبات", "Students")}${inp("total", d.total)}</label><label class="fld">${T("المختبرات", "Examinees")}${inp("examinees", d.examinees)}</label>
      <label class="fld full">${T("سنوات المقارنة في البطاقة (ميلادي، بينها فاصلة)", "Years shown on the card (comma-separated)")}<input id="nYears" value="${esc(years)}"></label></div>
      <h4>${T("اجتزن الحد الأدنى في المجالات الثلاثة معًا %", "Passed the minimum in all three areas %")}</h4>${yrRow("passAll", d.passAll, "")}
      ${Object.entries(NAFES_SUBJ).map(([key, sub]) => { const s = (d.subjects || {})[key] || {}; return `<details class="sheet" ${key === "science" ? "open" : ""}><summary>${T(sub.t[0], sub.t[1])}</summary>
        <h4>${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}</h4>${dist("subjects." + key + ".dist", s.dist)}
        <h4>${T("متوسط درجة الطالبات", "Mean score")}</h4>${yrRow("subjects." + key + ".mean", s.mean, "")}
        <h4>${T("اجتزن الحد الأدنى للإتقان %", "Passed the minimum mastery level %")}</h4>${yrRow("subjects." + key + ".pass", s.pass, "")}
        <h4>${T("المجالات الفرعية: اجتزن الحد الأدنى %", "Sub-domains: passed the minimum %")}</h4><div class="ngrid4">${sub.d.map((dn, i) => `<label class="fld sm">${esc(dn)}<input type="hidden" data-p="subjects.${key}.domains.${i}.name" value="${esc(dn)}">${inp("subjects." + key + ".domains." + i + ".v", ((s.domains || [])[i] || {}).v)}</label>`).join("")}</div></details>`; }).join("")}`;
  } else {
    body = `<div class="grid2"><label class="fld">${T("العام الدراسي (هجري)", "School year (Hijri)")}<input id="nYear" value="${esc(row.year || "")}" placeholder="1447"></label><label class="fld">${T("المسار", "Track")}<input data-p="track" value="${esc(d.track || "")}" placeholder="علمي"></label>
      <label class="fld">${T("عدد المختبرات", "Examinees")}${inp("examinees", d.examinees)}</label><label class="fld">${T("متوسط الدرجات", "Mean score")}${inp("mean", d.mean)}</label><label class="fld">${T("مقدار التغيير %", "Change %")}${inp("change", d.change)}</label></div>
      <h4>${T("توزيع الطالبات على مستويات الأداء", "Students by performance level")}</h4>${dist("dist", d.dist)}
      <h4>${T("متوسط الدرجات في المجالات الفرعية", "Mean score by sub-domain")}</h4><div class="ngrid4">${QT_DOMAINS[k].map((dn, i) => `<label class="fld sm">${esc(dn)}<input type="hidden" data-p="domains.${i}.name" value="${esc(dn)}">${inp("domains." + i + ".v", ((d.domains || [])[i] || {}).v)}</label>`).join("")}</div>`;
  }
  modal(`<h3>${T("إدخال نتائج", "Enter results")}: ${T(NAT_KIND[k][0], NAT_KIND[k][1])}</h3><p class="muted">${T("انسخي الأرقام من بطاقة المدرسة الرسمية، على مستوى المدرسة فقط. اتركي الخانة فارغة إن لم يظهر الرقم.", "Copy the numbers from the school's official card, school level only. Leave a box empty if the number isn't shown.")}</p>
    <div id="natForm" data-k="${k}">${body}</div><small id="natErr" class="err"></small>
    <div class="row end">${row.id ? `<button class="btn ghost danger" data-act="natDel" data-id="${esc(row.id)}">${T("حذف", "Delete")}</button>` : ""}<button class="btn ghost" data-act="close">${T("إلغاء", "Cancel")}</button><button class="btn" data-act="natSave">${T("حفظ", "Save")}</button></div>`, true);
};
A.natSave = () => guard(async () => {
  const f = $("#natForm"), k = f.dataset.k, year = ($("#nYear").value || "").replace(/[٠-٩]/g, (x) => "٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace(/\D/g, "");
  if (year.length !== 4) { $("#natErr").textContent = T("اكتبي العام الدراسي بأربعة أرقام، مثل 1447.", "Enter the school year as four digits, e.g. 1447."); return; }
  const data = {};
  f.querySelectorAll("[data-p]").forEach((el) => {
    const path = el.dataset.p.split("."), raw = String(el.value || "").replace(/[٠-٩]/g, (x) => "٠١٢٣٤٥٦٧٨٩".indexOf(x)).replace("٫", ".").trim();
    const val = el.type === "hidden" || ["gradeLabel", "track"].includes(path[0]) ? raw : raw === "" ? null : Number(raw.replace(/[^\d.\-]/g, ""));
    let o = data; path.slice(0, -1).forEach((p, i) => { const nx = path[i + 1]; o = o[p] = o[p] || (/^\d+$/.test(nx) && !/^\d{4}$/.test(nx) ? [] : {}); }); o[path[path.length - 1]] = val;
  });
  if (k === "nafes") data.years = ($("#nYears").value || "").split(/[,،\s]+/).filter((y) => /^\d{4}$/.test(y));
  await Store.saveNational({ kind: k, year, grade: k === "nafes" ? String(data.gradeLabel || "") : String(data.track || ""), data });
  S.nat = null; S.ui.natK = k; A.close(); render();
}, T("حُفظت النتائج.", "Results saved."));
A.natDel = (el) => guard(async () => { await Store.deleteNational(el.dataset.id); S.nat = null; A.close(); render(); }, T("حُذفت.", "Deleted."));
