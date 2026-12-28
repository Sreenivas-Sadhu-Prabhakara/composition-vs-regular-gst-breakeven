/* Page wiring for the breakeven tool. All arithmetic is in breakeven.js; figures in rules.js.
   Builds the result with createElement/textContent only (no innerHTML, no inline styles: CSP). */
(function () {
  "use strict";
  var B = window.Breakeven, RULES = window.GSTRules;
  var KEY = "omsme-466-figures";
  var form = document.getElementById("form");
  var out = document.getElementById("out");
  var FIELDS = ["category", "stateGroup", "lastYear", "sales", "exempt", "margin", "inputGst", "exemptInputGst",
    "restaurantCredit", "outRate", "b2b", "pass", "compRate", "limit", "costComp", "costReg"];
  var el = {};
  FIELDS.forEach(function (id) { el[id] = document.getElementById(id); });

  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null) return;
      if (k === "text") n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function link(href, text) { return h("a", { href: href, rel: "noopener" }, [text]); }
  var M = B.formatMoney, PC = B.formatPct;
  var NAME = { comp: "Composition", reg: "Regular GST" };

  // ---- the questions (rebuilt when the category changes) ------------------------------------
  var answers = {};
  function renderQuestions() {
    var box = document.getElementById("questions");
    box.textContent = "";
    var qs = B.questions(el.category.value);
    if (!qs.length) { box.appendChild(h("p", { class: "hint-p", text: "Choose your kind of business first." })); return; }
    qs.forEach(function (q) {
      var name = "q-" + q.id;
      var fs = h("fieldset", { class: "q" }, [
        h("legend", null, [q.text, " ", h("span", { class: "hint", text: "(" + q.rule + ")" })])
      ]);
      ["yes", "no"].forEach(function (v) {
        var id = name + "-" + v;
        var r = h("input", { type: "radio", name: name, id: id, value: v });
        if (answers[q.id] === v) r.checked = true;
        r.addEventListener("change", function () { answers[q.id] = v; update(); });
        fs.appendChild(h("label", { for: id, class: "radio" }, [r, v === "yes" ? " Yes" : " No"]));
      });
      box.appendChild(fs);
    });
  }

  // ---- fields that depend on the category / State (trap: a value outliving its context) -------
  function applyCategory(reset) {
    var cat = B.category(el.category.value);
    document.getElementById("f-exemptInputGst").hidden = !(cat && cat.credit === "full");
    document.getElementById("f-restaurantCredit").hidden = !(cat && cat.credit === "restaurant");
    document.getElementById("f-stateGroup").hidden = !!(cat && !cat.lowLimit);
    document.getElementById("rate-src").textContent = "";
    document.getElementById("limit-src").textContent = "";
    if (cat) {
      document.getElementById("rate-src").appendChild(h("span", null, ["Prefilled from ", link(cat.rateSrc, cat.rateRule), ", checked " + RULES.checked + "."]));
      document.getElementById("limit-src").appendChild(h("span", null, ["Prefilled from ", link(cat.limitSrc, cat.limitRule), ", checked " + RULES.checked + ". Applies to last year's aggregate turnover on your PAN."]));
    }
    if (!reset) return;
    el.compRate.value = cat ? cat.compRate : "";
    el.limit.value = cat ? B.defaultLimit(el.category.value, el.stateGroup.value) : "";
    el.outRate.value = cat && cat.regularRate ? cat.regularRate : "";
    el.exemptInputGst.value = "";
    el.restaurantCredit.value = "";
    if (cat && !cat.lowLimit) el.stateGroup.value = "";
    if (cat && el.category.value === "restaurant") el.b2b.value = "0";
    answers = {};
  }

  // ---- result ------------------------------------------------------------------------------
  function verdict(a) {
    var e = a.eligibility, box = h("div", { class: "verdict v-" + e.status });
    if (e.status === "closed") {
      box.appendChild(h("p", { class: "v-head", text: "Composition is not open to you on what you entered" }));
      box.appendChild(h("ul", null, e.closed.map(function (c) { return h("li", null, [c.text + " — " + c.rule]); })));
      box.appendChild(h("p", { class: "v-sub", text: "Regular GST applies. The composition column below is for reference only." }));
      return box;
    }
    var lead = a.leader === "tie" ? "The two come out exactly equal" :
      a.close ? "Too close to call: " + NAME[a.leader] + " leads by " + M(a.advantage) + " a year" :
      NAME[a.leader] + " leaves you " + M(a.advantage) + " more a year";
    if (e.status === "unconfirmed") box.appendChild(h("p", { class: "stamp", text: "DRAFT — eligibility not confirmed" }));
    box.appendChild(h("p", { class: "v-head", text: "On these figures: " + lead }));
    if (a.close) box.appendChild(h("p", { class: "v-sub", text: "The difference is within 0.5% of your turnover (this tool's own threshold). A small change in margin, prices or costs flips it." }));
    if (e.status === "unconfirmed") {
      box.appendChild(h("p", { class: "v-sub", text: "Before this means anything, answer:" }));
      box.appendChild(h("ul", null, e.missing.map(function (m) { return h("li", null, [m]); })));
    } else {
      box.appendChild(h("p", { class: "v-sub", text: "Your answers raise no bar to composition. This is a comparison, not advice: the other conditions in s. 10 and rule 5 still apply." }));
    }
    return box;
  }

  function breakevens(a) {
    var dl = h("dl", { class: "be" });
    var m = a.margin, s = a.b2b;
    var mText = m.kind === "cross" ? "Composition leaves more at a gross margin of " + PC(m.value) + " or above; regular GST below it. Yours is " + PC(a.inputs.margin) + "." :
      m.kind === "always-comp" ? "None between 0% and 100%: composition leaves more at every margin, other figures held." :
      m.kind === "always-reg" ? "None between 0% and 100%: regular GST leaves more at every margin, other figures held." :
      m.kind === "no-purchases" ? "Not worked out: at a 100% margin there are no purchases to scale GST from." :
      "Margin does not change the answer here, because none of your purchase GST is claimable under regular GST.";
    var sText = s.kind === "cross" ? "Regular GST leaves more once " + PC(s.value) + " or more of your taxable sales go to buyers who claim the GST back. Yours is " + PC(a.inputs.b2b) + "." :
      s.kind === "always-comp" ? "None between 0% and 100%: composition leaves more whatever the share of B2B buyers." :
      s.kind === "always-reg" ? "None between 0% and 100%: regular GST leaves more whatever the share of B2B buyers." :
      "The share of B2B buyers does not change the answer on these figures.";
    dl.appendChild(h("dt", { text: "Breakeven margin" })); dl.appendChild(h("dd", { text: mText }));
    dl.appendChild(h("dt", { text: "Breakeven B2B share" })); dl.appendChild(h("dd", { text: sText }));
    return dl;
  }

  function table(a) {
    var c = a.result.comp, r = a.result.reg;
    var rows = [
      ["Sales, before GST", a.inputs.sales, a.inputs.sales, ""],
      ["Purchases, before GST (from your margin)", a.result.purchases, a.result.purchases, ""],
      ["GST charged on your purchases", c.inputGst, r.inputGst, ""],
      ["Composition tax, or GST you collect", c.taxPaid, r.outputTax, ""],
      ["Input credit set off", 0n, r.creditUsed, ""],
      ["Paid to the government in cash", c.taxPaid, r.taxPaid, "total"],
      ["Credit carried forward (not counted as money back)", 0n, r.carried, "sub"],
      ["GST carved out of consumer prices", 0n, r.absorbed, ""],
      ["Purchase GST you bear", c.unclaimed, r.unclaimed, ""],
      ["Tax cost to you", c.taxCost, r.taxCost, "total"],
      ["Compliance cost (your estimate)", c.compliance, r.compliance, ""],
      ["What you keep (sales − purchases − tax cost − compliance)", c.keep, r.keep, "total"]
    ];
    var t = h("table", { class: "breakdown stack" }, [
      h("caption", { text: "One year, in rupees" }),
      h("thead", null, [h("tr", null, [h("th", { scope: "col", text: "Line" }), h("th", { scope: "col", class: "num", text: NAME.comp }), h("th", { scope: "col", class: "num", text: NAME.reg })])])
    ]);
    var tb = h("tbody");
    rows.forEach(function (row) {
      tb.appendChild(h("tr", row[3] ? { class: row[3] } : null, [
        h("th", { scope: "row", text: row[0] }),
        h("td", { class: "num", "data-label": NAME.comp, text: M(row[1]) }),
        h("td", { class: "num", "data-label": NAME.reg, text: M(row[2]) })
      ]));
    });
    t.appendChild(tb);
    return t;
  }

  function loadTables(a) {
    var l = a.load, wrap = h("div", { class: "load" });
    function block(title, part, note) {
      if (!part) { wrap.appendChild(h("h3", { text: title })); wrap.appendChild(h("p", { class: "hint-p", text: note })); return; }
      wrap.appendChild(h("h3", { text: title + ": " + part.totals.returns + " filings (returns and challans), " + part.totals.payments + " tax payments a year" }));
      var t = h("table", { class: "breakdown stack" }, [h("thead", null, [h("tr", null, [
        h("th", { scope: "col", text: "Form" }), h("th", { scope: "col", text: "A year" }), h("th", { scope: "col", text: "Due (not moved for Sundays)" })])])]);
      var tb = h("tbody");
      part.rows.forEach(function (row) {
        tb.appendChild(h("tr", null, [
          h("th", { scope: "row" }, [row.form + " ", h("span", { class: "hint", text: row.what })]),
          h("td", { "data-label": "A year", text: String(row.times) }),
          h("td", { "data-label": "Due" }, [row.due + " (", link(row.src, row.rule), ")" + (row.extendedTo ? " — extended to " + row.extendedTo : "")])
        ]));
      });
      t.appendChild(tb);
      wrap.appendChild(t);
    }
    block("Composition", l.composition);
    block("Regular, monthly", l.monthly);
    block("Regular, quarterly (QRMP)", l.qrmp, "Not open: QRMP is for aggregate turnover up to Rs 5 crore.");
    wrap.appendChild(h("p", { class: "hint-p" }, [
      l.gstr9 === false ? "GSTR-9 is left out: aggregate turnover up to Rs 2 crore is exempt from it, " :
        l.gstr9 ? "GSTR-9 is counted: aggregate turnover is above Rs 2 crore. The exemption is " :
        "GSTR-9 is counted because last year's aggregate turnover is blank. Up to Rs 2 crore it is exempt, ",
      link(RULES.gstr9Src, RULES.gstr9Rule), ". No extension is recorded for any date: check the GST portal."
    ]));
    return wrap;
  }

  function notes(a) {
    var list = [];
    if (a.assumedZero.length) list.push("Left blank and counted as ₹0: " + a.assumedZero.join(", ") + ".");
    if (a.compRateChanged) list.push("You changed the composition rate from the sourced " + a.category.compRate + "%. The result uses your figure.");
    if (a.limitChanged) list.push("You changed the turnover limit from the sourced figure. The eligibility check uses your figure.");
    if (a.inputShare !== null) list.push("Your purchase GST is " + PC(a.inputShare) + " of the purchases your margin implies. GST charged by unregistered suppliers is nil: leave it out.");
    if (a.inputs.category === "restaurant") list.push(a.category.regularRule + ". Buyers mostly cannot claim GST on food (CGST Act s. 17(5)(b)), so count them as consumers, not B2B.");
    if (a.inputs.pass === B.HUNDRED) list.push("100% pass-through assumes consumers pay the full GST on top and buy as much as before. That is rarely true.");
    return list.length ? h("ul", { class: "notes" }, list.map(function (t) { return h("li", null, [t]); })) : null;
  }

  function readRaw() {
    var raw = { answers: answers };
    FIELDS.forEach(function (id) { raw[id] = el[id].value; });
    return raw;
  }

  function update() {
    var raw = readRaw();
    try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch (e) { /* private mode: figures just are not kept */ }
    out.textContent = "";
    var a = B.analyse(raw);
    if (!a.ok) {
      var blank = !raw.sales.trim() && !raw.category;
      out.appendChild(h("div", { class: blank ? "empty" : "errors", role: blank ? null : "alert" }, blank ?
        [h("p", { text: "Enter your figures in the form. Nothing is worked out until every required field is filled in correctly." })] :
        [h("p", { class: "v-head", text: "No result yet — fix these first:" }), h("ul", null, a.errors.map(function (x) { return h("li", null, [x]); }))]));
      return;
    }
    out.appendChild(verdict(a));
    out.appendChild(h("h3", { text: "Breakeven" }));
    out.appendChild(breakevens(a));
    var tw = h("div", { class: "scroll", tabindex: "0", role: "region", "aria-label": "Both regimes, line by line" }, [table(a)]);
    out.appendChild(tw);
    var n = notes(a); if (n) out.appendChild(n);
    out.appendChild(h("h2", { text: "Compliance load" }));
    out.appendChild(loadTables(a));
  }

  // ---- events ------------------------------------------------------------------------------
  el.category.addEventListener("change", function () { applyCategory(true); renderQuestions(); update(); });
  el.stateGroup.addEventListener("change", function () {
    el.limit.value = B.defaultLimit(el.category.value, el.stateGroup.value); update();
  });
  form.addEventListener("input", function (e) { if (e.target.type !== "radio" && e.target.tagName !== "SELECT") update(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  document.getElementById("print").addEventListener("click", function () { window.print(); });
  document.getElementById("clear").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    FIELDS.forEach(function (id) { el[id].value = ""; });
    answers = {};
    applyCategory(false); renderQuestions(); update();
  });

  // ---- start: restore what this browser saved ---------------------------------------------
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { saved = null; }
  if (saved && typeof saved === "object") {
    FIELDS.forEach(function (id) { if (typeof saved[id] === "string") el[id].value = saved[id]; });
    if (saved.answers && typeof saved.answers === "object") answers = saved.answers;
    if (el.category.value && !B.category(el.category.value)) el.category.value = "";
  }
  applyCategory(false);
  renderQuestions();
  update();
})();
