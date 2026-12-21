# Content sources

Where the data in `content/ph/` comes from, what each source's terms allow, and why it was chosen. Kept up to date by contributors; every source used in `content/ph/manifest.json` must be described here.

> This document records the project's reading of public terms. It is not legal advice.

## Reference prices (`prices.json`)

Status: **source chosen; one manual check and one legal follow-up open** (see "Open items" at the end). Spike date: 2026-12-21.

### Candidates

| Source                                     | Publisher                                                                          | What it covers                                                                                                            | Frequency                                            | Coverage                                                          | Format                                     |
| ------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| **Weekly Average Retail Prices**           | Department of Agriculture, Agribusiness and Marketing Assistance Service (DA-AMAS) | Agri-fishery commodities: rice, corn, fish, livestock and poultry, eggs, vegetables, spices, fruits, some basic goods     | Weekly (latest listed: December 14-20, 2026)         | Metro Manila (NCR) wet markets; about 27-29 markets in 2024 files | PDF per week on da.gov.ph/price-monitoring |
| Daily Price Index                          | DA                                                                                 | Same commodity groups, daily                                                                                              | Daily (latest listed: December 20, 2026)             | NCR wet markets                                                   | PDF per day, about 8 pages                 |
| Retail Prices (OpenSTAT)                   | Philippine Statistics Authority (PSA)                                              | Agricultural commodity retail prices, tables 2M4ARP01-11 (cereals to fish), from the CPI Retail Price Survey              | Monthly survey; table update frequency not confirmed | National, regional and provincial                                 | PX-Web tables, downloadable as CSV         |
| Suggested Retail Price bulletin / e-Presyo | Department of Trade and Industry (DTI)                                             | Basic necessities and prime commodities: canned fish, noodles, condiments, milk, coffee, bread and similar packaged goods | Irregular bulletins                                  | National SRP (a ceiling, not an observed price)                   | Web page and PDF bulletin                  |

### Decision

1. **Primary: DA Weekly Average Retail Prices (NCR).** It covers the fresh ingredients the recipes depend on (vegetables, meat, fish, eggs, rice) at wet-market level, it is current, and weekly averages are steadier than single-day prices. Each `prices.json` entry cites the specific weekly file and uses the week's end date as `observed`.
2. **Packaged pantry items: DTI SRP bulletin.** For items DA does not monitor (soy sauce, vinegar, fish sauce, canned sardines, cooking oil if absent from DA). SRPs are ceilings, so these prices are marked as such in the source entry and lean high, which keeps estimates conservative.
3. **Cross-check only (not shipped): PSA OpenSTAT regional retail prices.** Used to sanity-check NCR prices and to plan regional collections later. Not used as a shipped source until its reuse terms are confirmed (see Open items).
4. **Fallback for gaps: community observation.** A contributor records a price they observed themselves, with the market or store type, city and date, and source `community-observation`. Allowed only for units no official source covers.

### What the first collection uses (2026-12-21)

- **DA weekly average, December 14-20, 2026** (`da-weekly-ncr`): rice, glutinous rice, mung beans, eggs, chicken, pork kasim, beef brisket and rump, milkfish, galunggong, tilapia, eggplant, squash, string beans, bitter gourd, pechay, cabbage, carrots, chayote, potatoes, tomatoes, red onion, garlic, ginger, calamansi, sugar and palm cooking oil.
- **DTI SRP bulletin effective 11 May 2026** (`dti-srp`): canned sardines (median of the 11 listed 155 g brands), soy sauce, vinegar and pandesal.
- **Not covered by either source:** tofu, malunggay, kangkong, labanos, tamarind, coconut milk, misua, okra, longganisa and cocoa. No prices were invented: the first recipes avoid these ingredients (for example sinigang is soured with tomato and calamansi, and pechay replaces kangkong and malunggay). Add them back once a source or a community observation with a date and place exists.
- **Edible share:** a unit's `grams` is the edible part of what is bought, estimated where the source gives whole-item prices (for example about 50-60% for whole fish and 70% for whole chicken). Each estimate is stated in the price's `note`.
- The DTI bulletin is older than 180 days, so lists that use these items show the stale-price notice until a newer bulletin is used.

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

Status: **source chosen**. Spike date: 2026-12-21.

### Candidates

| Source                                             | Publisher                                                   | Filipino coverage                                                                                                                                                                                                     | Access                                                                                      | Terms                                                                       |
| -------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **FoodData Central (SR Legacy, Foundation Foods)** | US Department of Agriculture, Agricultural Research Service | Most staples, under English names: swamp cabbage (kangkong), drumstick leaves (malunggay), milkfish (bangus), mung beans (monggo), tofu (tokwa), yardlong beans (sitaw), squash (kalabasa), rice, eggs, chicken, pork | Free, no login; full CSV and JSON downloads and an API                                      | Listed as public domain / CC0 on data.gov; attribution requested            |
| Philippine Food Composition Tables (PhilFCT)       | Food and Nutrition Research Institute (FNRI-DOST)           | Best: about 1,500-1,600 foods eaten in the Philippines, including local fish and dishes                                                                                                                               | Online database; the host could not be reached during the spike, and a login page is listed | Not found; government work, so RA 8293 Section 176 applies as for DA prices |
| ASEAN Food Composition Database                    | Institute of Nutrition, Mahidol University (INMU)           | Philippine data compiled from PhilFCT 1997                                                                                                                                                                            | Online                                                                                      | Not found; last updated 2014                                                |

### Decision

1. **Primary: FoodData Central.** Prefer SR Legacy (stable, final release April 2018) and use Foundation Foods where it has the item. Each ingredient's `nutritionSource` records the FDC data type and FDC ID, for example `{ "name": "USDA FoodData Central, SR Legacy", "fdcId": <FDC ID of the entry used>, "retrieved": "2026-12-21" }`. Public domain data fits the CC BY-SA collection without extra conditions.
2. **Gaps: closest equivalent, stated.** When FDC lacks a Filipino item (likely galunggong and some local vegetables), use the closest equivalent by species or food type, and say so in the ingredient's `note` (for example "values for a comparable scad species"). This keeps every number traceable.
3. **Later: PhilFCT for local items.** Switch Filipino-specific items to PhilFCT once FNRI confirms its reuse terms (see Open items). PhilFCT is the better source for local foods. The only thing blocking it is the terms.

### Rules for contributors

- Use values for the **raw, edible portion per 100 g**. Recipes list raw ingredient weights, and recipe nutrition is computed from them (design decision 1), so cooked-dish values are never entered by hand.
- Record energy (kcal), protein, carbohydrate and fat. Use FDC's "Energy" in kcal. Where only kJ is given, divide by 4.184.
- Use the cooked-rice entry only for rice portions shown to users. The grocery list converts to dry rice with a single factor recorded in the rice ingredient's `note`.

### Version and retrieval

- FoodData Central SR Legacy, final release (April 2018), retrieved 2026-12-21 from https://fdc.nal.usda.gov/download-datasets.
- Suggested citation: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov.

## Open items

- [x] Record the DA weekly file's format: columns are commodity, specification, unit and weekly average price; units are kg, piece (eggs) and liter (cooking oil); each row is a single weekly average across the NCR markets covered (36 markets in the December 14-20, 2026 file), with "-" where an item was not sold.
- [ ] Read the official text of RA 8293 Section 176 (IPOPHL or the Official Gazette) and quote it here verbatim.
- [ ] Ask DA-AMAS, by email, for written acknowledgment that Hinay may reproduce weekly average price figures, with attribution, in an openly licensed (CC BY-SA 4.0) collection. Record the reply here. Until a reply arrives, add a notice to `content/ph/` that price figures are derived from DA data and that commercial reusers may need the agency's approval.
- [ ] Find PSA's terms of use for OpenSTAT before using it as a shipped source.
- [ ] Quote FoodData Central's license statement verbatim. The data.gov catalog lists it as public domain / CC0, but the FDC pages read during the spike (About, FAQ, Download) had no license sentence.
- [ ] Email FNRI (philfct@fnri.dost.gov.ph) asking whether PhilFCT values may be reproduced, with attribution, in a CC BY-SA 4.0 collection. Record the reply here. If yes, move Filipino-specific ingredients to PhilFCT.

## Sources consulted

- Department of Agriculture, Price Monitoring: https://www.da.gov.ph/price-monitoring/
- DA Daily Price Index, October 20, 2026 (example file): https://www.da.gov.ph/wp-content/uploads/2026/10/Daily-Price-Index-October-20-2026.pdf
- DA Weekly Average Prices, June 24-29, 2024 (example file): https://da.gov.ph/wp-content/uploads/2024/07/Weekly-Average-Prices-June-24-29-2024.pdf
- PSA OpenSTAT, Retail Prices: https://openstat.psa.gov.ph/Database/Prices/Retail-Prices
- DTI, Latest SRPs of Basic Necessities and Prime Commodities: https://dti.gov.ph/konsyumer/latest-srps-basic-necessities-prime-commoditie
- DTI e-Presyo: https://dti.gov.ph/epresyo
- Copyright law of the Philippines (summary of RA 8293 Section 176): https://en.wikipedia.org/wiki/Copyright_law_of_the_Philippines
- WIPO Lex, Intellectual Property Code of the Philippines: https://www.wipo.int/wipolex/es/text/129342
- USDA FoodData Central, Download Datasets: https://fdc.nal.usda.gov/download-datasets
- data.gov catalog, FoodData Central: https://catalog.data.gov/dataset/fooddata-central
- data.gov catalog, SR Legacy: https://catalog.data.gov/dataset/usda-national-nutrient-database-for-standard-reference-legacy-release-d1570
- FNRI, PhilFCT library (unreachable during the spike): https://i.fnri.dost.gov.ph/fct/library
- FAO INFOODS, Philippines tables: https://www.fao.org/infoods/infoods/tables-and-databases/phillipians/en
- INMU, Electronic ASEAN Food Composition Database: https://inmu.mahidol.ac.th/aseanfoods/composition_data.html
