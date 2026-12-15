# Airport Briefings — GitHub Pages weather-only edition

This edition removes the NOTAM section, NOTAM provider integration, and all Gemini/AI translation or explanation controls. No NOTAM API key or Gemini API key is required.

## Weather briefings

The airport weather panel displays timestamped observed METAR reports and TAF forecasts from the Aviation Weather Center snapshot. Model-based weather displays have been removed to avoid presenting an inaccurate forecast as airport conditions. METAR observation time and TAF issue/validity times are shown where available.

GitHub Actions refreshes the public Aviation Weather Center (AWC) METAR/TAF snapshot every 15 minutes. The refresh script queries stations in batches (using a six-hour METAR lookback), records the latest reports available, and publishes `live-briefings.json`. If a station is temporarily missing from a successful response or a batch request fails, the previous report is retained with its original observation time so the page can warn that it is old rather than replacing it with blank data. AWC's API does not permit browser cross-origin requests, so the site reads the scheduled same-origin snapshot instead of calling AWC directly from the browser. A station may have no report in the latest snapshot; in that case the site says so rather than substituting model values for an observation.

A report may be older than the latest snapshot or absent for a station. The UI shows the METAR observation time separately from the snapshot time, flags METAR observations older than 90 minutes, and flags expired TAFs. Open the linked official AWC METAR/TAF page and check current approved sources before flight.

No repository secrets are needed. The site now defaults to dark mode while preserving a saved light/dark preference. GitHub Pages is static hosting, so weather is published as a scheduled snapshot and may be delayed by Actions queue/runtime time. METAR/TAF availability depends on upstream coverage for each airport. Always consult official operational sources and current approved documentation.

## Domestic briefing cards and escape-route reference

- Domestic Briefing airports are shown individually and now use a structured, rounded briefing card rather than the generic SOURCE / RWY placeholder tiles.
- Each domestic card is populated from the supplied *Airport Information* PDF dated 09 September 2024, with runway/minima, MSA/MAP/frequencies, elevation data, route procedures and depressurization escape-route text grouped into readable panels.
- Every international airport page retains an Escape Routes pop-up. Where a complete airport-specific escape route exists in the supplied records, it is shown. Where only an exit point is available, the pop-up identifies that exit point and explicitly states that the full route was not supplied; no route is invented from an exit fix alone.
- Buttons use the original soft, rounded neutral styling in light and dark themes.
- All source procedures are historical operational references and must be checked against current approved charts and company documentation before use.

## Exit-point escape routes

Airport escape-route pop-ups now include the user-supplied procedures for KONET, TORBA/LAKBE, ALEMU, RUDOL, EKBUL, DAGAP, BRO and ALRAP. Routes are assigned to airport destinations using the recorded EXIT point (including LAKBE→TORBA and MVA→MAV aliases). ARSHI→ASOLE and MAV→ALEMU are shown only as supplied exit-point references because no further routing was provided. EGBIM is likewise identified as an exit point without inventing a route. These are historical/user-supplied operational references and must be checked against current approved company procedures and charts.


## Route direction convention
- Inbound routes are destination-to-Addis Ababa (HAAB), where the route title identifies HAAB as the destination.
- Outbound routes are Addis Ababa (HAAB)-to-destination, where the route title starts at HAAB.
- Other non-Addis route segments and generic arrival/departure notes retain their original grouping.


## Airport merge and runway inventory

- Integrated the ten previously missing airport records from the update ZIP: ATH, BGF, DLA, EDL, JED, LLW, NBO, OUD, RUH and WDH. Added ADD / HAAB as the home-airport record so the home weather panel is included in the airport dataset.
- Added normalized runway pairs and runway ends for all 86 airport records, including the 26 domestic briefing airports. The runway source label is shown on each airport page.
- Linked 62 airport update source files (PDFs and text addenda) from the airport pages so the original supplied briefing material remains accessible. Existing airport notes and route information are retained while the updated core details are merged.
- Source conflicts are deliberately flagged rather than hidden: ATH includes runway-use restrictions in the supplied note; EDL's supplied text refers to RWY 12 while the runway reference is 08/26; NDJ's update text refers to RWY 04/22 while the existing airport record lists 05/23. Confirm these and all runway information against the current State AIP, NOTAMs and ATC before operational use.

Runway designators in this application are static reference data, not a runway-in-use indicator. They do not reflect temporary closures, restrictions, work, lighting outages or the runway assigned by ATC.


Domestic airport information is rendered as in-app HTML tables transcribed from the supplied Airport Information document (09 Sep 2024); no airport page opens a scanned image. Addis Ababa Bole is highlighted on the home page with its selectable airport briefing and the supplied UTC active-runway schedule (07R/L 05:30–02:00 UTC; 25L/R 02:00–05:30 UTC). HAAB wind remains sourced from the timestamped observed METAR snapshot; the observation time and stale-data warning are displayed. The interface uses the native system UI font stack.


### Clearance Delivery status
The homepage displays Addis Clearance Delivery frequency 123.7 MHz and calculates availability from the device's current UTC clock. The published availability windows are 0500–0800, 1130–1330 and 1900–2200 UTC (end times exclusive). The display refreshes every 15 seconds. This is a schedule-based indication only, not confirmation of live ATC staffing or service; verify operational availability through approved ATC/company channels.


## Crew reference library

The 737 FCOM Bulletin summary is available as a separate expandable crew-reference category. The 737 Bulletin, General Notice, 737 Notice and 737 NNC Memory Items are presented as expandable sections using the application system font. The Addis Clearance Delivery 123.7 MHz schedule is shown on both the homepage and HAAB briefing overview.

## iPhone Apple Notes update intake

An optional repository-dispatch workflow can receive a snapshot from an iPhone Shortcut and save it for review in `pending-airport-note-updates/`. It never removes or directly overwrites live airport briefing records. See [`docs/IPHONE-APPLE-NOTES-SYNC.md`](docs/IPHONE-APPLE-NOTES-SYNC.md) for setup. The iPhone Shortcut and two 06:00 / 18:00 Addis-time automations must be created by the user on the device; this repository cannot install them remotely.

## Route labels and domestic briefing layout (v17)

- Route tabs, route counters, step labels and empty-state labels use the airport's three-letter briefing code (`code`) rather than the four-letter ICAO station identifier (`icao`). ICAO identifiers remain in use for METAR/TAF station lookups. The supplied inbound (`inb`) and outbound (`out`) route records are not swapped or rewritten by the display layer.
- Domestic airport information is presented in a responsive source-sheet-style layout: runway and approach minima, MSA/frequencies/MAP/runway information, elevation and transition data, route procedures, FIX/ETP PNR, depressurization escape route/fire data, notes and any additional source rows.
- The matching supplied runway diagram is displayed in the briefing, with the original airport information page available in an expandable source reference. The 26 source scans and 26 diagram crops are included in the offline asset cache.
- The service-worker cache is version 17.


## Latest archive briefing integration

- The supplied latest airport archive PDFs are integrated for every matching airport record. Direction-specific ADD outbound and airport-to-ADD inbound procedures are placed in their respective tabs; numbered and named alternatives (for example RTE 1 / RTE 2, ARSHI / TORBA, and via-route options) remain separate expandable route groups.
- Airport overview notes and clear airport-data fields are shown in the Overview tab. Other airport-pair route references are retained as separate expandable references. Previous saved notes are preserved in a collapsed legacy section where an archive update exists.
- Domestic airport pages now show a Google Maps satellite-view embed and a direct open-in-Maps link instead of a generated runway-diagram image that may not load. Satellite imagery is a visual reference only and is not an approved airport diagram or substitute for current operational charts. The original supplied airport information sheet remains available in its expandable section.
- The map requires an internet connection.
