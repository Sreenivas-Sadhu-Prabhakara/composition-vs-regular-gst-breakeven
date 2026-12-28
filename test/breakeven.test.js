"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("../assets/breakeven.js");

const R = (s) => B.parseMoney(s).value; // rupee string -> paise
const P = (s) => B.parsePct(s).value;

// A made-up trader: the worked example printed on the page.
function raw(over) {
  return Object.assign({
    category: "trader", stateGroup: "other", sales: "60,00,000", exempt: "", margin: "15",
    inputGst: "4,59,000", exemptInputGst: "", restaurantCredit: "", outRate: "18", b2b: "30", pass: "0",
    compRate: "1", limit: "1,50,00,000", lastYear: "55,00,000", costComp: "6,000", costReg: "18,000",
    answers: { interstate: "no", nongst: "no", casual: "no", services: "no" }
  }, over || {});
}

// ---- 1. Wrong number read from what was typed (trap 25) ----------------------------------------
test("commas are accepted only as Indian or international grouping", () => {
  assert.equal(R("1,50,00,000"), 1500000000n);
  assert.equal(R("15,000,000"), 1500000000n);
  assert.equal(R("1,500"), 150000n);
  assert.equal(R("₹ 12,50,000.5"), 125000050n);
  for (const bad of ["1,5", "80,50", "1,00,00", "1250,50", "12,5,000", ",500", "1.234", "12a", "-5"]) {
    const r = B.parseMoney(bad);
    assert.equal(r.value, null, bad);
    assert.ok(r.error && r.error.includes(bad.replace(/^₹\s*/, "")), "error names what was typed: " + bad);
  }
  assert.deepEqual(B.parseMoney("  "), { value: null, error: null });
});

test("percentages refuse a decimal comma and anything above 100", () => {
  assert.equal(P("18"), 18000n);
  assert.equal(P("12.5%"), 12500n);
  assert.equal(P("0.001"), 1n);
  for (const bad of ["18,5", "100.001", "101", "1.2345", "abc"]) assert.equal(B.parsePct(bad).value, null, bad);
});

test("a bad field gives no result at all, never a partial one", () => {
  const a = B.analyse(raw({ sales: "60,0000" }));
  assert.equal(a.ok, false);
  assert.match(a.errors[0], /This year's turnover/);
  assert.equal(B.analyse(raw({ pass: "" })).ok, false, "pass-through must be stated, 0 is allowed");
  assert.equal(B.analyse(raw({ category: "" })).ok, false);
});

test("input GST larger than the purchases the margin implies is refused", () => {
  const a = B.analyse(raw({ margin: "95", inputGst: "4,59,000" })); // purchases 3,00,000
  assert.equal(a.ok, false);
  assert.match(a.errors.join(" "), /more than the purchases your margin implies/);
});

// ---- 2. Comparing cash paid instead of money kept --------------------------------------------
test("worked example matches the hand calculation", () => {
  const a = B.analyse(raw());
  assert.equal(a.ok, true);
  const { comp, reg, purchases } = a.result;
  assert.equal(purchases, R("51,00,000"));
  assert.equal(comp.taxPaid, R("60,000"));
  assert.equal(comp.keep, R("3,75,000"));
  assert.equal(reg.b2bTax, R("3,24,000"));
  assert.equal(reg.b2cNet, R("35,59,322.03"));   // 42,00,000 x 100/118
  assert.equal(reg.absorbed, R("6,40,677.97"));
  assert.equal(reg.outputTax, R("9,64,677.97"));
  assert.equal(reg.creditUsed, R("4,59,000"));
  assert.equal(reg.taxPaid, R("5,05,677.97"));
  assert.equal(reg.keep, R("2,41,322.03"));
  assert.equal(a.leader, "comp");
  assert.equal(a.advantage, R("1,33,677.97"));
});

test("GST charged to B2B buyers on top is not a cost to the seller", () => {
  const all = B.analyse(raw({ b2b: "100" })).result;
  assert.equal(all.reg.absorbed, 0n);
  assert.equal(all.reg.taxPaid, R("10,80,000") - R("4,59,000")); // cash to government is large ...
  assert.equal(all.reg.keep, R("60,00,000") - R("51,00,000") - R("18,000")); // ... but it is all collected
});

test("full pass-through to consumers removes the absorbed GST", () => {
  const r = B.analyse(raw({ pass: "100" })).result.reg;
  assert.equal(r.absorbed, 0n);
  assert.equal(r.b2cGross, R("49,56,000"));
});

// ---- 3. Wrong base or credit for the category --------------------------------------------------
test("a trader pays composition on taxable turnover only, a manufacturer on all of it", () => {
  const t = B.analyse(raw({ exempt: "20,00,000" })).result;
  assert.equal(t.comp.taxPaid, R("40,000"));
  const m = B.analyse(raw({ category: "manufacturer", exempt: "20,00,000", answers: Object.assign({ notified: "no" }, raw().answers) })).result;
  assert.equal(m.comp.taxPaid, R("60,000"));
});

test("GST on purchases used for exempt sales is not credited under regular", () => {
  const r = B.analyse(raw({ exempt: "20,00,000", exemptInputGst: "1,00,000" })).result.reg;
  assert.equal(r.creditable, R("3,59,000"));
  assert.equal(r.unclaimed, R("1,00,000"));
  assert.equal(B.analyse(raw({ exemptInputGst: "1,000" })).ok, false, "exempt input with no exempt sales is refused");
});

test("a restaurant gets no regular credit except restaurant service bought in", () => {
  const base = { category: "restaurant", outRate: "5", compRate: "5", b2b: "0",
    answers: { interstate: "no", nongst: "no", casual: "no", services: "no" } };
  const none = B.analyse(raw(base)).result;
  assert.equal(none.reg.creditUsed, 0n);
  assert.equal(none.reg.unclaimed, R("4,59,000"));
  assert.equal(none.comp.taxPaid, R("3,00,000"));
  const some = B.analyse(raw(Object.assign({ restaurantCredit: "20,000" }, base))).result;
  assert.equal(some.reg.creditUsed, R("20,000"));
  // margin changes nothing when no credit is claimable: say so, do not invent a breakeven
  assert.equal(B.analyse(raw(base)).margin.kind, "no-effect");
});

test("a service provider pays 6% on all turnover and has a Rs 50 lakh limit", () => {
  const a = B.analyse(raw({ category: "services", compRate: "6", limit: "50,00,000", sales: "50,00,000",
    lastYear: "40,00,000", inputGst: "1,00,000", answers: { interstate: "no", nongst: "no", casual: "no", eco: "no" } }));
  assert.equal(a.result.comp.taxPaid, R("3,00,000"));
  assert.equal(a.eligibility.status, "open");
  const over = B.analyse(raw({ category: "services", compRate: "6", limit: "50,00,000", sales: "50,00,000.01",
    lastYear: "40,00,000", inputGst: "1,00,000", answers: { interstate: "no", nongst: "no", casual: "no", eco: "no" } }));
  assert.equal(over.eligibility.status, "closed");
});

// ---- 4. Credit counted that never comes back --------------------------------------------------
test("credit above the year's output GST is carried forward, not counted as money back", () => {
  const r = B.analyse(raw({ margin: "2", inputGst: "9,00,000", b2b: "0", outRate: "5" })).result.reg;
  // output tax = 60,00,000 x 5/105 = 2,85,714.29
  assert.equal(r.outputTax, R("2,85,714.29"));
  assert.equal(r.creditUsed, R("2,85,714.29"));
  assert.equal(r.carried, R("6,14,285.71"));
  assert.equal(r.taxPaid, 0n);
  assert.equal(r.unclaimed, R("6,14,285.71"));
});

// ---- 5. A verdict for someone who cannot use the scheme ----------------------------------------
test("no 'open' verdict while a question is unanswered or last year is blank", () => {
  assert.equal(B.analyse(raw({ answers: {} })).eligibility.status, "unconfirmed");
  assert.equal(B.analyse(raw({ lastYear: "" })).eligibility.status, "unconfirmed");
  assert.equal(B.analyse(raw({ stateGroup: "" })).eligibility.status, "unconfirmed");
  assert.equal(B.analyse(raw()).eligibility.status, "open");
  const closed = B.analyse(raw({ answers: Object.assign({}, raw().answers, { interstate: "yes" }) })).eligibility;
  assert.equal(closed.status, "closed");
  assert.equal(closed.closed[0].rule, "CGST Act s. 10(2)(c)");
});

test("the turnover limit, at the boundary and in the eight States", () => {
  const at = (lastYear, stateGroup, limit) => B.analyse(raw({ lastYear, stateGroup, limit,
    sales: "70,00,000" })).eligibility.status;
  assert.equal(at("1,50,00,000", "other", "1,50,00,000"), "open");
  assert.equal(at("1,50,00,000.01", "other", "1,50,00,000"), "closed");
  assert.equal(B.defaultLimit("trader", "low"), "75,00,000");
  assert.equal(at("75,00,000", "low", "75,00,000"), "open");
  assert.equal(at("75,00,000.01", "low", "75,00,000"), "closed");
  assert.equal(B.defaultLimit("services", "low"), "50,00,000");
  // this year crossing the limit makes the option lapse (s. 10(3))
  const lapse = B.analyse(raw({ sales: "1,60,00,000", inputGst: "4,00,000" })).eligibility;
  assert.equal(lapse.status, "closed");
  assert.ok(lapse.closed.some((c) => c.rule === "CGST Act s. 10(3)"));
});

test("questions depend on the category", () => {
  const ids = (c) => B.questions(c).map((q) => q.id).sort().join(",");
  assert.equal(ids("trader"), "casual,interstate,nongst,services");
  assert.equal(ids("manufacturer"), "casual,interstate,nongst,notified,services");
  assert.equal(ids("services"), "casual,eco,interstate,nongst");
  assert.equal(B.questions("services").find((q) => q.id === "interstate").rule, "CGST Act s. 10(2A)(b)");
});

test("an edited sourced figure is flagged", () => {
  assert.equal(B.analyse(raw()).compRateChanged, false);
  assert.equal(B.analyse(raw({ compRate: "0.5" })).compRateChanged, true);
  assert.equal(B.analyse(raw({ limit: "2,00,00,000" })).limitChanged, true);
});

// ---- 6. A breakeven that is wrong, or reads as a verdict when there is none --------------------
test("B2B breakeven matches the hand calculation and the gap changes sign there", () => {
  const inp = B.parseInputs(raw()).value;
  const be = B.breakevenB2b(inp);
  assert.equal(be.kind, "cross");
  // gap = 60,000 + 4,59,000 - 12,000 - (1 - s) x 9,15,254.24 = 0  ->  s = 44.605%
  assert.ok(be.value >= 44600n && be.value <= 44610n, String(be.value));
  const gap = (s) => B.compute(Object.assign({}, inp, { b2b: s })).gap;
  assert.ok(gap(be.value) >= 0n);
  assert.ok(gap(be.value - 1n) < 0n);
});

test("margin breakeven: crosses where expected, and says when it never crosses", () => {
  // At 30% B2B the trader is better on composition at every margin (hand calc: gap(0%) < 0)
  assert.equal(B.breakevenMargin(B.parseInputs(raw()).value).kind, "always-comp");
  const inp = B.parseInputs(raw({ b2b: "60" })).value;
  const be = B.breakevenMargin(inp);
  assert.equal(be.kind, "cross");
  assert.ok(B.gapAtMargin(inp, be.value) <= 0n);
  assert.ok(B.gapAtMargin(inp, be.value - 1n) > 0n);
  // hand calc at 60% B2B: absorbed = 24,00,000 x 18/118 = 3,66,101.69; gap = 48,000 + I(m) - 3,66,101.69
  // I(m) = 4,59,000 x (100 - m)/85 = 3,18,101.69 -> m = 41.09%
  assert.ok(be.value >= 41080n && be.value <= 41100n, String(be.value));
  assert.equal(B.breakevenMargin(B.parseInputs(raw({ b2b: "100" })).value).kind, "always-reg");
  assert.equal(B.breakevenMargin(B.parseInputs(raw({ margin: "100", inputGst: "" })).value).kind, "no-purchases");
});

test("gap is monotone in margin and B2B share (the search relies on it)", () => {
  for (const over of [{}, { pass: "50" }, { exempt: "10,00,000", exemptInputGst: "50,000" }, { margin: "3", inputGst: "9,00,000", outRate: "5" }]) {
    const inp = B.parseInputs(raw(over)).value;
    let lastM = null, lastS = null;
    for (let k = 0n; k <= 100000n; k += 2500n) {
      const gm = B.gapAtMargin(inp, k), gs = B.compute(Object.assign({}, inp, { b2b: k })).gap;
      if (lastM !== null) assert.ok(gm <= lastM, "margin " + k);
      if (lastS !== null) assert.ok(gs >= lastS, "b2b " + k);
      lastM = gm; lastS = gs;
    }
  }
});

test("too close to call within 0.5% of sales", () => {
  const inp = B.parseInputs(raw()).value;
  const s = B.breakevenB2b(inp).value;
  const a = B.analyse(raw({ b2b: B.formatPct(s).replace("%", "") }));
  assert.equal(a.close, true);
  assert.equal(B.analyse(raw()).close, false);
});

// ---- compliance load ---------------------------------------------------------------------------
test("filings a year under each regime", () => {
  const l = B.complianceLoad(R("55,00,000"));
  assert.deepEqual(l.composition.totals, { returns: 5, payments: 4 });
  assert.deepEqual(l.monthly.totals, { returns: 24, payments: 12 });
  assert.deepEqual(l.qrmp.totals, { returns: 16, payments: 12 });
  assert.equal(l.gstr9, false);
  const big = B.complianceLoad(R("2,00,00,000.01"));
  assert.equal(big.gstr9, true);
  assert.equal(big.monthly.totals.returns, 25);
  assert.equal(B.complianceLoad(null).gstr9, null, "unknown turnover: GSTR-9 is counted, not assumed away");
  assert.equal(B.complianceLoad(null).monthly.totals.returns, 25);
  assert.equal(B.complianceLoad(R("5,00,00,000.01")).qrmp, null);
});

test("blank optional amounts are reported as counted at zero", () => {
  const a = B.analyse(raw({ costComp: "", costReg: "" }));
  assert.deepEqual(a.assumedZero.filter((x) => /Compliance/.test(x)).length, 2);
});

test("formatting uses Indian grouping and paise", () => {
  assert.equal(B.formatMoney(R("1,50,00,000.5")), "₹1,50,00,000.50");
  assert.equal(B.formatMoney(-R("999")), "−₹999.00");
  assert.equal(B.formatPct(44605n), "44.605%");
});

// ---- Review fixes ------------------------------------------------------------------------------
test("GSTR-9 turns on this year's turnover too, not only last year's", () => {
  // Review fix: last year Rs 1.2 crore, this year Rs 2.1 crore. The page said GSTR-9 was left out,
  // but the exemption is for aggregate turnover of the year the return is for.
  const a = B.analyse(raw({ lastYear: "1,20,00,000", sales: "2,10,00,000" }));
  assert.equal(a.ok, true);
  assert.equal(a.load.gstr9, true);
  assert.equal(a.load.monthly.totals.returns, 25);
  assert.equal(B.complianceLoad(R("1,20,00,000"), R("2,00,00,000")).gstr9, false, "exactly Rs 2 crore is exempt");
  assert.equal(B.complianceLoad(R("1,20,00,000"), R("2,00,00,000.01")).gstr9, true);
});

test("a category change clears what the tool filled in for the old one", () => {
  // Review fix: a restaurant's prefilled 0% B2B share stayed when the user switched to trader,
  // and the trader's verdict was worked out at 0% B2B the user never typed.
  assert.equal(B.prefill("restaurant", "other").b2b, "0");
  assert.equal(B.prefill("restaurant", "other").outRate, "5");
  const t = B.prefill("trader", "other");
  assert.equal(t.b2b, "", "B2B share must be entered again");
  assert.equal(t.outRate, "");
  assert.equal(t.compRate, "1");
  assert.equal(t.limit, "1,50,00,000");
  assert.equal(B.prefill("trader", "low").limit, "75,00,000");
  assert.equal(B.prefill("services", "low").limit, "50,00,000");
  assert.equal(B.analyse(raw({ b2b: t.b2b })).ok, false, "no result until the share is entered");
});
