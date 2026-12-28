/* Composition vs Regular GST Breakeven — every statutory figure the tool uses, in ONE file.
   Each figure carries the rule it comes from, a source URL and the date it was checked.
   The page prefills its editable fields from here; edit this file (or the fields) when a rule changes.
   Money is written as an Indian-grouped rupee string and parsed by breakeven.js.
   Works as a browser global (window.GSTRules) and a CommonJS module. */
(function (root) {
  "use strict";

  var RULE7 = "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter2/rule7_v1.00.html";
  var S10 = "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter3/section10_v1.00.html";
  var LIMITS = "https://www.caclubindia.com/articles/composition-scheme-under-gst-legal-framework-eligibility-rates-and-compliance-for-fy-202627-55901.asp";
  var RULE62 = "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter8/rule62_v1.00.html";
  var DATES = "https://taxgst.in/november-gstr-3b-due-20-december-2026/";
  var RULE59 = "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter8/rule59_v1.00.html";
  var PMT06 = "https://cleartax.in/s/quarterly-return-monthly-payment-qrmp-scheme-gst";
  var GSTR9 = "https://www.caclubindia.com/news/cbic-exempts-small-taxpayers-from-filing-gst-annual-return-for-fy-2024-25-onwards-25469.asp";
  var RESTO = "https://taxguru.in/goods-and-service-tax/decoding-gst-dinning-bills-01st-november-2026.html";

  var RULES = {
    checked: "22 December 2026",

    // Composition rate (CGST Rules r. 7), its turnover base, and the turnover limit (CGST Act s. 10).
    // base "taxable": a trader pays on taxable turnover in the State only; "all": all turnover in the State.
    // credit: what regular GST lets this business claim. "full" less GST on purchases used for exempt
    // sales (s. 17(2)); "restaurant": a restaurant outside specified premises at 5% claims none, except,
    // from 1 November 2026, GST on restaurant service bought from another such restaurant.
    categories: {
      trader: {
        label: "Trader (buys and resells goods)", compRate: "1", base: "taxable",
        limit: "1,50,00,000", lowLimit: "75,00,000", credit: "full",
        rateRule: "CGST Rules r. 7: 1% of taxable turnover in the State", rateSrc: RULE7,
        limitRule: "CGST Act s. 10(1), first proviso, as notified", limitSrc: LIMITS,
        servicesAllowance: true, notifiedGoods: false, interstateRule: "s. 10(2)(c)"
      },
      manufacturer: {
        label: "Manufacturer", compRate: "1", base: "all",
        limit: "1,50,00,000", lowLimit: "75,00,000", credit: "full",
        rateRule: "CGST Rules r. 7: 1% of turnover in the State (0.5% CGST + 0.5% SGST)", rateSrc: RULE7,
        limitRule: "CGST Act s. 10(1), first proviso, as notified", limitSrc: LIMITS,
        servicesAllowance: true, notifiedGoods: true, interstateRule: "s. 10(2)(c)"
      },
      restaurant: {
        label: "Restaurant (no alcohol, not in a hotel with specified premises)", compRate: "5", base: "all",
        limit: "1,50,00,000", lowLimit: "75,00,000", credit: "restaurant", regularRate: "5",
        rateRule: "CGST Rules r. 7: 5% of turnover in the State (2.5% CGST + 2.5% SGST)", rateSrc: RULE7,
        limitRule: "CGST Act s. 10(1), first proviso, as notified", limitSrc: LIMITS,
        regularRule: "Regular GST on restaurant service outside specified premises: 5% without input credit " +
          "(Notification 11/2017-Central Tax (Rate)); from 1 November 2026 credit is allowed only on restaurant " +
          "service bought from another restaurant not at specified premises (Notification 06/2026-Central Tax (Rate))",
        regularSrc: RESTO,
        servicesAllowance: true, notifiedGoods: false, interstateRule: "s. 10(2)(c)"
      },
      services: {
        label: "Service provider or mixed supplier (s. 10(2A))", compRate: "6", base: "all",
        limit: "50,00,000", lowLimit: null, credit: "full",
        rateRule: "CGST Act s. 10(2A): 6% (3% CGST + 3% SGST)", rateSrc: LIMITS,
        limitRule: "CGST Act s. 10(2A): Rs 50 lakh, every State", limitSrc: S10,
        servicesAllowance: false, notifiedGoods: false, interstateRule: "s. 10(2A)(b)"
      }
    },

    // The eight States with the lower Rs 75 lakh limit for goods and restaurants (from 1 April 2019).
    lowStates: ["Arunachal Pradesh", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Sikkim", "Tripura", "Uttarakhand"],
    lowStatesSrc: LIMITS,

    // Regular-GST filing thresholds.
    gstr9Above: "2,00,00,000", // GSTR-9 not required up to Rs 2 crore aggregate turnover, FY 2024-25 onwards
    gstr9Rule: "Notification 15/2025-Central Tax, 17 September 2025 (reported by one secondary source; check)",
    gstr9Src: GSTR9,
    qrmpUpTo: "5,00,00,000",   // QRMP (quarterly GSTR-1 and GSTR-3B) open up to Rs 5 crore aggregate turnover
    qrmpSrc: PMT06,

    // What each regime has to file in a year. Due dates are NOT moved for Sundays or holidays; an
    // extension applies only when notified: record it in extendedTo.
    // returns: filings a year. payments: tax deposits a year.
    filings: {
      composition: [
        { form: "CMP-08", what: "Quarterly statement and payment of composition tax", times: 4, payments: 4,
          due: "18th of the month after the quarter", rule: "CGST Rules r. 62", src: RULE62, extendedTo: null },
        { form: "GSTR-4", what: "Annual return", times: 1, payments: 0,
          due: "30 June after the financial year", rule: "CGST Rules r. 62", src: RULE62, extendedTo: null }
      ],
      monthly: [
        { form: "GSTR-1", what: "Outward supplies, every month", times: 12, payments: 0,
          due: "11th of the next month", rule: "CGST Rules r. 59", src: DATES, extendedTo: null },
        { form: "GSTR-3B", what: "Summary return and payment, every month", times: 12, payments: 12,
          due: "20th of the next month", rule: "CGST Rules r. 61", src: DATES, extendedTo: null }
      ],
      qrmp: [
        { form: "GSTR-1", what: "Outward supplies, every quarter (IFF optional in months 1 and 2)", times: 4, payments: 0,
          due: "13th of the month after the quarter", rule: "CGST Rules r. 59(2)", src: RULE59, extendedTo: null },
        { form: "GSTR-3B", what: "Summary return and payment, every quarter", times: 4, payments: 4,
          due: "22nd or 24th of the month after the quarter, by State group", rule: "CGST Rules r. 61", src: DATES, extendedTo: null },
        { form: "PMT-06", what: "Tax payment for months 1 and 2 of each quarter", times: 8, payments: 8,
          due: "25th of the next month", rule: "QRMP monthly payment (secondary source; check)", src: PMT06, extendedTo: null }
      ],
      annual: { form: "GSTR-9", what: "Annual return (regular)", times: 1, payments: 0,
        due: "31 December after the financial year", rule: "CGST Act s. 44", src: "https://www.smfgindiacredit.com/knowledge-center/gst-return-late-fees.aspx", extendedTo: null }
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = RULES;
  else root.GSTRules = RULES;
})(typeof globalThis !== "undefined" ? globalThis : this);
