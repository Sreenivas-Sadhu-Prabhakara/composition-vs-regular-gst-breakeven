/* Composition vs Regular GST Breakeven — pure logic, no DOM, no network.
   Money is BigInt paise. Percentages are BigInt thousandths of a percent (PCT per 1%), so 18% is
   18000n and 100% is HUNDRED. Every money figure is rounded half away from zero to a whole paisa.
   Works as a browser global (window.Breakeven) and a CommonJS module. */
(function (root, RULES) {
  "use strict";

  var PCT = 1000n, HUNDRED = 100n * PCT;
  var MAX_MONEY = 10n ** 15n;   // Rs 10 lakh crore: far beyond any business this tool is for
  var CLOSE_DIVISOR = 200n;     // this tool's own "too close to call": gap within 0.5% of sales

  // ---- parsing -----------------------------------------------------------------------------
  // Commas are accepted ONLY as well-formed thousands grouping: Indian (1,50,00,000) or
  // international (15,000,000). "1,5", "80,50" and "1,00,00" are refused, never read as 15 or 8050.
  var INDIAN = /^\d{1,2}(,\d{2})*,\d{3}$/, INTL = /^\d{1,3}(,\d{3})+$/;

  // -> { value: BigInt paise | null (blank), error: string | null }
  function parseMoney(text) {
    var t = String(text == null ? "" : text).trim().replace(/^(₹|rs\.?)\s*/i, "");
    if (t === "") return { value: null, error: null };
    var m = /^([\d,]+)(?:\.(\d*))?$/.exec(t);
    if (!m) return { value: null, error: "“" + t + "” is not an amount. Use digits, such as 12,50,000 or 1250000.50" };
    var whole = m[1], frac = m[2] || "";
    if (whole.indexOf(",") >= 0 && !INDIAN.test(whole) && !INTL.test(whole)) {
      return { value: null, error: "“" + t + "” has a comma in the wrong place. Write 12,50,000 or 1250000; use a point for paise" };
    }
    if (frac.length > 2) return { value: null, error: "“" + t + "” has more than two digits after the point (paise)" };
    var v = BigInt(whole.replace(/,/g, "")) * 100n + BigInt((frac + "00").slice(0, 2));
    if (v > MAX_MONEY) return { value: null, error: "“" + t + "” is too large" };
    return { value: v, error: null };
  }

  // -> { value: BigInt thousandths of a percent | null (blank), error }
  function parsePct(text) {
    var t = String(text == null ? "" : text).trim().replace(/\s*%$/, "");
    if (t === "") return { value: null, error: null };
    if (t.indexOf(",") >= 0) return { value: null, error: "“" + t + "” uses a comma. Write a percentage with a point, such as 18 or 12.5" };
    var m = /^(\d+)(?:\.(\d{0,3}))?$/.exec(t);
    if (!m) return { value: null, error: "“" + t + "” is not a percentage from 0 to 100 (at most 3 decimals)" };
    var v = BigInt(m[1]) * PCT + BigInt(((m[2] || "") + "000").slice(0, 3));
    if (v > HUNDRED) return { value: null, error: "“" + t + "” is more than 100%" };
    return { value: v, error: null };
  }

  // ---- arithmetic --------------------------------------------------------------------------
  function divRound(n, d) { // half away from zero, d > 0
    var neg = n < 0n, a = neg ? -n : n, q = (2n * a + d) / (2n * d);
    return neg ? -q : q;
  }
  function pct(amount, rate) { return divRound(amount * rate, HUNDRED); }
  function min(a, b) { return a < b ? a : b; }

  function group(digits) { // Indian grouping
    if (digits.length <= 3) return digits;
    return digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + digits.slice(-3);
  }
  function formatMoney(p) {
    var neg = p < 0n, a = neg ? -p : p;
    return (neg ? "−" : "") + "₹" + group((a / 100n).toString()) + "." + (a % 100n).toString().padStart(2, "0");
  }
  function formatPct(r) {
    var neg = r < 0n, a = neg ? -r : r, f = (a % PCT).toString().padStart(3, "0").replace(/0+$/, "");
    return (neg ? "−" : "") + (a / PCT).toString() + (f ? "." + f : "") + "%";
  }
  function rupees(s) { return parseMoney(s).value; } // for the sourced strings in rules.js

  function category(key) { return RULES.categories[key] || null; }

  // ---- the two regimes for one year ---------------------------------------------------------
  /* `sales` is this year's turnover in the State at the prices customers pay you with no GST on
     the bill; `exempt` the exempt or nil-rated part of it. Purchases = sales x (100% - margin).
     Composition: bill the same, pay compRate on the category's base out of your own pocket, claim
     no input credit (s. 10(4)), so all input GST is a cost.
     Regular: B2B buyers (who claim credit) pay GST on top, so your pre-tax price holds. Consumers
     pay the shelf price plus `pass` of the GST: whatever you cannot add on top comes out of your
     revenue. Input GST is set off against output GST; credit above the year's output GST is
     carried forward and NOT counted as money back. */
  function compute(inp) {
    var cat = category(inp.category);
    var sales = inp.sales, exempt = inp.exempt, taxable = sales - exempt;
    var purchases = divRound(sales * (HUNDRED - inp.margin), HUNDRED);
    var inputGst = inp.inputGst;
    var creditable = cat.credit === "restaurant" ? inp.restaurantCredit : inputGst - inp.exemptInputGst;

    var base = cat.base === "taxable" ? taxable : sales;
    var compTax = pct(base, inp.compRate);
    var comp = {
      base: base, taxPaid: compTax, outputTax: 0n, creditUsed: 0n, carried: 0n,
      inputGst: inputGst, unclaimed: inputGst, absorbed: 0n, compliance: inp.costComp,
      taxCost: compTax + inputGst
    };
    comp.keep = sales - purchases - comp.taxCost - comp.compliance;

    var b2b = pct(taxable, inp.b2b), b2c = taxable - b2b;
    var b2bTax = pct(b2b, inp.outRate);
    var b2cGross = b2c + pct(pct(b2c, inp.outRate), inp.pass);             // what consumers pay
    var b2cNet = divRound(b2cGross * HUNDRED, HUNDRED + inp.outRate);       // tax-inclusive -> pre-tax
    var outputTax = b2bTax + (b2cGross - b2cNet);
    var creditUsed = min(creditable, outputTax);
    var reg = {
      b2b: b2b, b2c: b2c, b2bTax: b2bTax, b2cGross: b2cGross, b2cNet: b2cNet,
      outputTax: outputTax, creditable: creditable, creditUsed: creditUsed, carried: creditable - creditUsed,
      taxPaid: outputTax - creditUsed, inputGst: inputGst, unclaimed: inputGst - creditUsed,
      absorbed: b2c - b2cNet, compliance: inp.costReg
    };
    reg.taxCost = reg.absorbed + reg.unclaimed;
    reg.keep = sales - purchases - reg.taxCost - reg.compliance;

    return { purchases: purchases, taxable: taxable, comp: comp, reg: reg, gap: reg.keep - comp.keep };
  }

  // Regular minus composition, with the purchases-linked figures rescaled to margin m.
  function gapAtMargin(inp, m) {
    var keep = HUNDRED - inp.margin, now = HUNDRED - m;
    function scale(x) { return divRound(x * now, keep); }
    return compute(Object.assign({}, inp, {
      margin: m, inputGst: scale(inp.inputGst), exemptInputGst: scale(inp.exemptInputGst),
      restaurantCredit: scale(inp.restaurantCredit)
    })).gap;
  }
  function gapAtB2b(inp, s) { return compute(Object.assign({}, inp, { b2b: s })).gap; }

  /* Breakeven by search over 0%..100% in steps of 0.001%. `better` says which regime the gap
     favours as the variable rises; the gap is monotone in both margin (falls) and B2B share (rises).
     kind: "cross" (value = first point where `rising` wins or ties), "always-comp", "always-reg",
     "no-effect" (the variable does not change the gap). */
  function search(gapAt, rising) { // rising: "comp" for margin, "reg" for B2B share
    var g0 = gapAt(0n), g1 = gapAt(HUNDRED);
    if (g0 === g1) return { kind: "no-effect", value: null, side: g0 > 0n ? "reg" : g0 < 0n ? "comp" : "tie" };
    function wins(g) { return rising === "comp" ? g <= 0n : g >= 0n; }
    if (wins(g0)) return { kind: rising === "comp" ? "always-comp" : "always-reg", value: null };
    if (!wins(g1)) return { kind: rising === "comp" ? "always-reg" : "always-comp", value: null };
    var lo = 0n, hi = HUNDRED; // !wins(lo), wins(hi)
    while (hi - lo > 1n) {
      var mid = (lo + hi) / 2n;
      if (wins(gapAt(mid))) hi = mid; else lo = mid;
    }
    return { kind: "cross", value: hi };
  }
  function breakevenMargin(inp) {
    if (inp.margin === HUNDRED) return { kind: "no-purchases", value: null };
    return search(function (m) { return gapAtMargin(inp, m); }, "comp");
  }
  function breakevenB2b(inp) {
    return search(function (s) { return gapAtB2b(inp, s); }, "reg");
  }

  // ---- eligibility -------------------------------------------------------------------------
  /* The questions a user must answer before any verdict. Each has a yes that closes the scheme.
     Returns only the ones that apply to the category. */
  function questions(catKey) {
    var cat = category(catKey);
    if (!cat) return [];
    var q = [
      { id: "interstate", text: "Do you make any inter-State outward supplies (sales to buyers in another State)?",
        rule: "CGST Act " + cat.interstateRule },
      { id: "nongst", text: "Do you supply anything not taxed under GST, such as alcohol for drinking or petrol and diesel?",
        rule: catKey === "services" ? "CGST Act s. 10(2A)(a)" : "CGST Act s. 10(2)(b)" },
      { id: "casual", text: "Are you registered as a casual or non-resident taxable person?",
        rule: catKey === "services" ? "CGST Act s. 10(2A)(e)" : "CGST Act s. 10(2)(f)" }
    ];
    if (cat.notifiedGoods) q.push({ id: "notified", rule: "CGST Act s. 10(2)(e)",
      text: "Do you make ice cream, pan masala, tobacco products, aerated water, or bricks or roofing tiles?" });
    if (cat.servicesAllowance) q.push({ id: "services", rule: "CGST Act s. 10(1), second proviso",
      text: "Will you supply services (other than restaurant service) worth more than 10% of last year's turnover in the State or Rs 5 lakh, whichever is higher?" });
    if (catKey === "services") q.push({ id: "eco", rule: "CGST Act s. 10(2A)(c)",
      text: "Do you supply through an e-commerce operator that collects tax at source (s. 52)?" });
    return q;
  }

  /* -> { status: "open" | "closed" | "unconfirmed", closed: [{text, rule}], missing: [text] }
     Never "open" while anything is unanswered. */
  function eligibility(inp, answers, stateGroup) {
    var cat = category(inp.category), closed = [], missing = [];
    if (cat.lowLimit && stateGroup !== "low" && stateGroup !== "other") missing.push("Choose your State: the limit is lower in eight States");
    if (inp.lastYear === null) missing.push("Enter last year's aggregate turnover (all registrations on your PAN)");
    else if (inp.lastYear > inp.limit) closed.push({ text: "Last year's aggregate turnover " + formatMoney(inp.lastYear) + " is above the limit of " + formatMoney(inp.limit), rule: cat.limitRule });
    if (inp.sales > inp.limit) closed.push({ text: "This year's turnover " + formatMoney(inp.sales) + " is above the limit of " + formatMoney(inp.limit) + ": the option lapses from the day it is crossed", rule: "CGST Act s. 10(3)" });
    questions(inp.category).forEach(function (q) {
      var a = answers[q.id];
      if (a === "yes") closed.push({ text: q.text.replace(/\?$/, "") + ": yes", rule: q.rule });
      else if (a !== "no") missing.push("Answer: " + q.text);
    });
    return { status: closed.length ? "closed" : missing.length ? "unconfirmed" : "open", closed: closed, missing: missing };
  }

  // The prefilled limit for a category and State group (the lower one only in the eight States).
  function defaultLimit(catKey, stateGroup) {
    var cat = category(catKey);
    if (!cat) return "";
    return stateGroup === "low" && cat.lowLimit ? cat.lowLimit : cat.limit;
  }

  /* What a change of category puts in the form. Nothing the tool filled in for the old category
     stays: a restaurant's 0% B2B share must not become a trader's. */
  function prefill(catKey, stateGroup) {
    var cat = category(catKey);
    return {
      compRate: cat ? cat.compRate : "", limit: cat ? defaultLimit(catKey, stateGroup) : "",
      outRate: cat && cat.regularRate ? cat.regularRate : "", b2b: catKey === "restaurant" ? "0" : "",
      exemptInputGst: "", restaurantCredit: ""
    };
  }

  // ---- compliance load ---------------------------------------------------------------------
  function sumRows(rows) {
    return rows.reduce(function (a, r) { return { returns: a.returns + r.times, payments: a.payments + r.payments }; }, { returns: 0, payments: 0 });
  }
  /* Filings in a year under each regime. GSTR-9 joins regular only above its threshold; QRMP is
     offered only up to its limit. aggregate: last year's aggregate turnover (null = unknown);
     sales: this year's turnover. GSTR-9 turns on the year's own turnover, so this year above the
     threshold counts it whatever last year was. */
  function complianceLoad(aggregate, sales) {
    var f = RULES.filings, two = rupees(RULES.gstr9Above);
    var needs9 = sales != null && sales > two ? true : aggregate === null ? null : aggregate > two;
    var monthly = f.monthly.slice(), qrmp = f.qrmp.slice();
    if (needs9 !== false) { monthly.push(f.annual); qrmp.push(f.annual); }
    var out = {
      composition: { rows: f.composition, totals: sumRows(f.composition) },
      monthly: { rows: monthly, totals: sumRows(monthly) },
      qrmp: aggregate !== null && aggregate > rupees(RULES.qrmpUpTo) ? null : { rows: qrmp, totals: sumRows(qrmp) },
      gstr9: needs9
    };
    return out;
  }

  // ---- form -> inputs ----------------------------------------------------------------------
  /* raw: strings from the form. -> { value, errors }; value is null when any error exists.
     Blank optional amounts count as zero and are listed in `assumedZero`, so the page can say so. */
  function parseInputs(raw) {
    var errors = [], assumedZero = [];
    var cat = category(raw.category);
    if (!cat) return { value: null, errors: ["Choose what kind of business you are"], assumedZero: [] };
    function money(key, label, opt) {
      var r = parseMoney(raw[key]);
      if (r.error) { errors.push(label + ": " + r.error); return 0n; }
      if (r.value === null) {
        if (opt === "null") return null;
        if (opt === "zero") { assumedZero.push(label); return 0n; }
        errors.push(label + ": enter an amount"); return 0n;
      }
      return r.value;
    }
    function rate(key, label) {
      var r = parsePct(raw[key]);
      if (r.error) { errors.push(label + ": " + r.error); return 0n; }
      if (r.value === null) { errors.push(label + ": enter a percentage (0 is allowed)"); return 0n; }
      return r.value;
    }
    var v = {
      category: raw.category,
      sales: money("sales", "This year's turnover"),
      exempt: money("exempt", "Exempt or nil-rated sales", "zero"),
      margin: rate("margin", "Gross margin"),
      inputGst: money("inputGst", "GST on your purchases", "zero"),
      exemptInputGst: cat.credit === "full" ? money("exemptInputGst", "GST on purchases used for exempt sales", "zero") : 0n,
      restaurantCredit: cat.credit === "restaurant" ? money("restaurantCredit", "GST on restaurant service bought in", "zero") : 0n,
      outRate: rate("outRate", "GST rate on your sales (regular)"),
      b2b: rate("b2b", "Share of sales to buyers who claim credit"),
      pass: rate("pass", "GST you could add to consumer prices"),
      compRate: rate("compRate", "Composition rate"),
      limit: money("limit", "Turnover limit"),
      lastYear: money("lastYear", "Last year's aggregate turnover", "null"),
      costComp: money("costComp", "Compliance cost, composition", "zero"),
      costReg: money("costReg", "Compliance cost, regular", "zero")
    };
    if (errors.length === 0) {
      if (v.sales === 0n) errors.push("This year's turnover: enter an amount above zero");
      if (v.exempt > v.sales) errors.push("Exempt or nil-rated sales cannot be more than this year's turnover");
      var purchases = divRound(v.sales * (HUNDRED - v.margin), HUNDRED);
      if (v.inputGst > purchases) errors.push("GST on your purchases (" + formatMoney(v.inputGst) + ") is more than the purchases your margin implies (" + formatMoney(purchases) + "). Check the margin, or that you entered the GST and not the purchases");
      if (v.exemptInputGst > v.inputGst) errors.push("GST on purchases used for exempt sales cannot be more than the GST on all your purchases");
      if (v.restaurantCredit > v.inputGst) errors.push("GST on restaurant service bought in cannot be more than the GST on all your purchases");
      if (v.exempt === 0n && v.exemptInputGst > 0n) errors.push("GST on purchases used for exempt sales is entered, but there are no exempt sales");
    }
    return { value: errors.length ? null : v, errors: errors, assumedZero: assumedZero };
  }

  /* Everything the page shows, from raw form strings. */
  function analyse(raw) {
    var p = parseInputs(raw);
    if (!p.value) return { ok: false, errors: p.errors };
    var inp = p.value, cat = category(inp.category), r = compute(inp);
    var abs = r.gap < 0n ? -r.gap : r.gap;
    return {
      ok: true, inputs: inp, category: cat, assumedZero: p.assumedZero,
      result: r,
      leader: r.gap > 0n ? "reg" : r.gap < 0n ? "comp" : "tie",
      advantage: abs,
      close: abs * CLOSE_DIVISOR <= inp.sales,
      margin: breakevenMargin(inp),
      b2b: breakevenB2b(inp),
      eligibility: eligibility(inp, raw.answers || {}, raw.stateGroup),
      load: complianceLoad(inp.lastYear, inp.sales),
      compRateChanged: inp.compRate !== parsePct(cat.compRate).value,
      limitChanged: inp.limit !== rupees(defaultLimit(inp.category, raw.stateGroup)),
      inputShare: r.purchases > 0n ? divRound(inp.inputGst * HUNDRED, r.purchases) : null
    };
  }

  var api = {
    PCT: PCT, HUNDRED: HUNDRED, RULES: RULES,
    parseMoney: parseMoney, parsePct: parsePct, divRound: divRound, pct: pct,
    formatMoney: formatMoney, formatPct: formatPct, category: category,
    compute: compute, gapAtMargin: gapAtMargin, breakevenMargin: breakevenMargin, breakevenB2b: breakevenB2b,
    questions: questions, eligibility: eligibility, defaultLimit: defaultLimit, prefill: prefill,
    complianceLoad: complianceLoad,
    parseInputs: parseInputs, analyse: analyse
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Breakeven = api;
})(typeof globalThis !== "undefined" ? globalThis : this,
   typeof module !== "undefined" && module.exports ? require("./rules.js") : globalThis.GSTRules);
