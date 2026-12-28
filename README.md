# Composition vs Regular GST Breakeven

Enter your turnover, gross margin, share of sales to GST-registered buyers and the GST on your
purchases. The tool works out, for one year, the net tax and the money you keep under the GST
**composition scheme** and under **regular GST**, the filings each needs, and the **breakeven**:
the margin and the B2B share at which the two come out equal.

Part of [Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/) — open-source software
for micro and small businesses in India and the Philippines.

## What it does

- Compares the two on **what you keep** (sales − purchases − tax cost − compliance cost), not on the
  tax paid in cash. Under regular GST the GST on a sale to a registered buyer is added on top and
  passed on; on a sale to a consumer, the part of the GST you cannot add to the shelf price comes
  out of your revenue. You say how much you could add (0% to 100%).
- Composition: the rate on the right base for your kind of business (a trader on taxable turnover
  only, a manufacturer, restaurant or service provider on all turnover in the State), no input
  credit, so all purchase GST is a cost.
- Regular: output GST less input credit. Credit above the year's output GST is carried forward and
  shown, but **not** counted as money back. GST on purchases used only for exempt sales is not
  credited. A restaurant outside specified premises charges 5% with no credit, except GST on
  restaurant service bought from another restaurant since 1 November 2026.
- **Breakeven margin** (purchase GST scaled with purchases, other figures held) and **breakeven
  B2B share**, each found to 0.001%, or a plain statement that there is none between 0% and 100%,
  or that the figure does not change the answer.
- **Compliance load**: returns and payments a year under composition, regular monthly and regular
  quarterly (QRMP), with due dates and the rule each comes from, plus your own compliance-cost
  estimate in the comparison.
- **Eligibility first**: last year's aggregate turnover against the limit (lower in eight States),
  this year's turnover (the option lapses when crossed) and yes/no questions on inter-State sales,
  non-GST supplies, casual/non-resident registration, notified goods and the services allowance.
  Until every question is answered the result is stamped **DRAFT — eligibility not confirmed**; a
  yes shows "Composition is not open to you" with the rule.
- Within 0.5% of turnover (this tool's own threshold) it says **too close to call**.

Money is exact integer paise (BigInt), rounded half away from zero at each step. Commas are accepted
only as well-formed Indian (1,50,00,000) or international (15,000,000) grouping; `1,5`, `80,50` or
`1,00,00` are refused with a message, never read as another number. Any bad field means no result.

## Who it's for

Traders, manufacturers, restaurants and small service providers under the composition limit who
want to see, on their own figures, whether composition or regular GST leaves them more, and how far
they are from the point where the answer flips.

## The named rules it implements

Every figure is in one file, [`assets/rules.js`](assets/rules.js), with its source. Rates and limits
are editable fields on the page, prefilled from that file and labelled *check current rules*; a
changed figure is flagged in the result. Sources were checked on 22 December 2026 unless stated.

| Rule | What the tool does | Figure | Source |
|---|---|---|---|
| CGST Act s. 10(1), CGST Rules r. 7 | Composition rate and base | Trader 1% of taxable turnover in the State; manufacturer 1% of turnover in the State; restaurant 5% | [CBIC rule 7](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter2/rule7_v1.00.html) |
| CGST Act s. 10(2A) | Service provider / mixed supplier rate and limit | 6%; Rs 50 lakh, every State | [caclubindia, FY 2026-27](https://www.caclubindia.com/articles/composition-scheme-under-gst-legal-framework-eligibility-rates-and-compliance-for-fy-202627-55901.asp), [CBIC s. 10](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter3/section10_v1.00.html) |
| CGST Act s. 10(1), first proviso, as notified | Turnover limit on last year's aggregate turnover | Rs 1.5 crore; Rs 75 lakh in Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim, Tripura, Uttarakhand (from 1 April 2019) | [caclubindia](https://www.caclubindia.com/articles/composition-scheme-under-gst-legal-framework-eligibility-rates-and-compliance-for-fy-202627-55901.asp) |
| CGST Act s. 10(1), second proviso | Question: services above 10% of last year's State turnover or Rs 5 lakh, whichever is higher | — | [CBIC s. 10](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter3/section10_v1.00.html) |
| CGST Act s. 10(2)(b), (c), (e), (f); s. 10(2A)(a), (b), (c), (e) | Questions: non-GST supplies, inter-State supplies, notified goods (ice cream, pan masala, tobacco, aerated water, bricks/roofing tiles), casual/non-resident, e-commerce for services | — | [CBIC s. 10](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter3/section10_v1.00.html) |
| CGST Act s. 10(3) | This year's turnover above the limit closes the option | — | CBIC s. 10 |
| CGST Act s. 10(4) | No tax collected, no input credit under composition | — | CBIC s. 10 |
| CGST Act s. 17(2) | GST on purchases used for exempt sales not credited | — | CGST Act |
| CGST Act s. 17(5)(b) | Restaurant buyers mostly cannot claim GST on food: count them as consumers | — | CGST Act |
| Notification 11/2017-CT(Rate); Notification 06/2026-CT(Rate), 27 October 2026 | Restaurant outside specified premises under regular GST: 5% without credit; from 1 November 2026, credit only on restaurant service bought from another such restaurant | 5% | [TaxGuru, 22 December 2026](https://taxguru.in/goods-and-service-tax/decoding-gst-dinning-bills-01st-november-2026.html) |
| CGST Rules r. 62 | CMP-08 quarterly, GSTR-4 annual | 18th after the quarter; 30 June after the year | [CBIC rule 62](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter8/rule62_v1.00.html) |
| CGST Rules r. 59, r. 61 | GSTR-1 and GSTR-3B, monthly | 11th / 20th of the next month | [taxgst.in](https://taxgst.in/november-gstr-3b-due-20-december-2026/) |
| CGST Rules r. 59(2), r. 61 (QRMP, up to Rs 5 crore) | GSTR-1 and GSTR-3B quarterly | 13th; 22nd or 24th by State group | [CBIC rule 59](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter8/rule59_v1.00.html) (searched 29 December 2026), [taxgst.in](https://taxgst.in/november-gstr-3b-due-20-december-2026/) |
| QRMP monthly payment | PMT-06 for months 1 and 2 of each quarter | 25th of the next month | [ClearTax](https://cleartax.in/s/quarterly-return-monthly-payment-qrmp-scheme-gst) (secondary, searched 29 December 2026) |
| CGST Act s. 44; Notification 15/2025-CT, 17 September 2025 | GSTR-9 annual return, not required up to Rs 2 crore aggregate turnover from FY 2024-25 | 31 December after the year | [caclubindia](https://www.caclubindia.com/news/cbic-exempts-small-taxpayers-from-filing-gst-annual-return-for-fy-2024-25-onwards-25469.asp) (secondary, searched 29 December 2026), [SMFG](https://www.smfgindiacredit.com/knowledge-center/gst-return-late-fees.aspx) |

Due dates are not moved for Sundays or holidays. Each has an `extendedTo` field in `rules.js`, empty
because no extension is recorded. The CGST Amendment Bill 2026 (introduced 21 December 2026) is not
law and is not applied.

## Install and run

A static page: no build step, no dependencies, no network calls.

```sh
python3 -m http.server 8466   # then open http://localhost:8466/
node --test                   # the logic tests (Node 20 or later)
```

Your figures are kept in this browser's local storage on this device, readable by anyone who uses
this browser profile. They are never sent anywhere and do not reach other devices or browsers.
"Clear my figures" removes them.

## Scope and accuracy

- A comparison on your figures, not advice. It does not make anyone eligible or compliant. Other
  conditions (all registrations on one PAN must opt together, CGST Rules r. 5) are yours to check.
- One average GST rate for your sales; it looks up no rates. Not modelled: credit shared between
  taxable and exempt sales (r. 42), hotels with specified premises, food-delivery apps, reverse
  charge, interest and late fees, and how buyers react to a bill of supply.
- The composition base for a s. 10(2A) service provider with exempt sales is taken as all turnover
  in the State, as the Act's text reads; check this if you have exempt sales.
- Compliance cost is your own estimate; the filing count is from the rules above.
- Composition rates, limits and dates were checked against the sources above on the dates given.
  Confirm them before you opt in or out.

MIT licensed.
