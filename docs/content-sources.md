# Content sources

Where the data in `content/ph/` comes from, what each source's terms allow, and why it was chosen. Kept up to date by contributors; every source used in `content/ph/manifest.json` must be described here.

> This document records the project's reading of public terms. It is not legal advice.

## Reference prices (`prices.json`)

Status: **source chosen; one manual check and one legal follow-up open** (see "Open items" at the end). Spike date: 2026-12-21.

### Candidates

| Source | Publisher | What it covers | Frequency | Coverage | Format |
|---|---|---|---|---|---|
| **Weekly Average Retail Prices** | Department of Agriculture, Agribusiness and Marketing Assistance Service (DA-AMAS) | Agri-fishery commodities: rice, corn, fish, livestock and poultry, eggs, vegetables, spices, fruits, some basic goods | Weekly (latest listed: December 14-20, 2026) | Metro Manila (NCR) wet markets; about 27-29 markets in 2024 files | PDF per week on da.gov.ph/price-monitoring |
| Daily Price Index | DA | Same commodity groups, daily | Daily (latest listed: December 20, 2026) | NCR wet markets | PDF per day, about 8 pages |
| Retail Prices (OpenSTAT) | Philippine Statistics Authority (PSA) | Agricultural commodity retail prices, tables 2M4ARP01-11 (cereals to fish), from the CPI Retail Price Survey | Monthly survey; table update frequency not confirmed | National, regional and provincial | PX-Web tables, downloadable as CSV |
| Suggested Retail Price bulletin / e-Presyo | Department of Trade and Industry (DTI) | Basic necessities and prime commodities: canned fish, noodles, condiments, milk, coffee, bread and similar packaged goods | Irregular bulletins | National SRP (a ceiling, not an observed price) | Web page and PDF bulletin |

### Decision

1. **Primary: DA Weekly Average Retail Prices (NCR).** It covers the fresh ingredients the recipes depend on (vegetables, meat, fish, eggs, rice) at wet-market level, it is current, and weekly averages are steadier than single-day prices. Each `prices.json` entry cites the specific weekly file and uses the week's end date as `observed`.
2. **Packaged pantry items: DTI SRP bulletin.** For items DA does not monitor (soy sauce, vinegar, fish sauce, canned sardines, cooking oil if absent from DA). SRPs are ceilings, so these prices are marked as such in the source entry and lean high, which keeps estimates conservative.
3. **Cross-check only (not shipped): PSA OpenSTAT regional retail prices.** Used to sanity-check NCR prices and to plan regional collections later. Not used as a shipped source until its reuse terms are confirmed (see Open items).
4. **Fallback for gaps: community observation.** A contributor records a price they observed themselves, with the market or store type, city and date, and source `community-observation`. Allowed only for units no official source covers.

### Conversion rules

- Official prices are mostly per kilogram (or per piece for eggs). `prices.json` stores a price per purchasable unit, so a contributor converts: for example, a bundle of kangkong at about 250 g is priced from the per-kg figure times 0.25 unless the source lists bundles. The conversion and its assumptions go in the entry's `note`.
- Where a source gives a range, use the midpoint; where it gives a prevailing price, use that.
- Round to whole pesos. Store as integer centavos (design decision 8).

### Terms of reuse

- **Government works.** Republic Act 8293 (Intellectual Property Code), Section 176: no copyright subsists in works of the Government of the Philippines, but prior approval of the government agency or office where the work was created is required for **exploitation of such works for profit**.
- **What Hinay copies.** Individual price figures, which are facts, plus a citation. It does not reproduce the PDFs, their layout or their text. Hinay is free and open source and charges users nothing.
- **The CC BY-SA question.** CC BY-SA 4.0 lets downstream users reuse `content/` commercially. Our reading is that factual price figures from uncopyrighted government works can be compiled into a CC BY-SA collection, but a downstream party exploiting the data for profit may need the agency's approval under Section 176. This is stated in a notice in `content/ph/` (see Open items) rather than ignored.
- **DTI and PSA.** No separate terms-of-use page was found for DTI bulletins or PSA OpenSTAT during the spike. PSA's reuse terms must be confirmed before OpenSTAT becomes a shipped source.

### Known limitations

- **NCR bias.** All shipped reference prices reflect Metro Manila wet markets. Users elsewhere get estimates that may be off; the app labels totals "About", shows the price date and invites user prices (`food-prices` spec).
- **Staleness.** Prices move weekly. The app warns when a reference price is older than 180 days; maintainers should refresh `prices.json` at least every quarter.
- **Wet market vs supermarket.** DA prices are wet-market prices, usually lower than supermarket prices for fresh goods.

## Nutrition values (`ingredients.json`)

Not yet chosen; task 1.2.

## Open items

- [ ] Open one current DA Weekly Average Retail Prices PDF and record here its column headers, units (per kg, per piece) and whether it gives a prevailing price or a range. The spike could not extract text from the PDF automatically.
- [ ] Read the official text of RA 8293 Section 176 (IPOPHL or the Official Gazette) and quote it here verbatim.
- [ ] Ask DA-AMAS, by email, for written acknowledgment that Hinay may reproduce weekly average price figures, with attribution, in an openly licensed (CC BY-SA 4.0) collection. Record the reply here. Until a reply arrives, add a notice to `content/ph/` that price figures are derived from DA data and that commercial reusers may need the agency's approval.
- [ ] Find PSA's terms of use for OpenSTAT before using it as a shipped source.

## Sources consulted

- Department of Agriculture, Price Monitoring: https://www.da.gov.ph/price-monitoring/
- DA Daily Price Index, October 20, 2026 (example file): https://www.da.gov.ph/wp-content/uploads/2026/10/Daily-Price-Index-October-20-2026.pdf
- DA Weekly Average Prices, June 24-29, 2024 (example file): https://da.gov.ph/wp-content/uploads/2024/07/Weekly-Average-Prices-June-24-29-2024.pdf
- PSA OpenSTAT, Retail Prices: https://openstat.psa.gov.ph/Database/Prices/Retail-Prices
- DTI, Latest SRPs of Basic Necessities and Prime Commodities: https://dti.gov.ph/konsyumer/latest-srps-basic-necessities-prime-commoditie
- DTI e-Presyo: https://dti.gov.ph/epresyo
- Copyright law of the Philippines (summary of RA 8293 Section 176): https://en.wikipedia.org/wiki/Copyright_law_of_the_Philippines
- WIPO Lex, Intellectual Property Code of the Philippines: https://www.wipo.int/wipolex/es/text/129342
