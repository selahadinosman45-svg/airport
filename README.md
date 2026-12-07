# Airport Briefings — GitHub Pages weather-only edition

This edition removes the NOTAM section, NOTAM provider integration, and all Gemini/AI translation or explanation controls. No NOTAM API key or Gemini API key is required.

## Weather briefings

The airport weather panel separates **observed METAR reports / TAF forecasts** from the **Open-Meteo model forecast**. METAR data is shown with its observation time and raw report; TAF data is shown with its issue time and raw forecast. Open-Meteo remains available as a clearly labelled model forecast and is not presented as an airport observation.

GitHub Actions refreshes the public Aviation Weather Center (AWC) METAR/TAF snapshot every 15 minutes. The refresh script queries stations in batches (using a six-hour METAR lookback), records the latest reports available, and publishes `live-briefings.json`. If a station is temporarily missing from a successful response or a batch request fails, the previous report is retained with its original observation time so the page can warn that it is old rather than replacing it with blank data. AWC's API does not permit browser cross-origin requests, so the site reads the scheduled same-origin snapshot instead of calling AWC directly from the browser. A station may have no report in the latest snapshot; in that case the site says so rather than substituting model values for an observation.

A report may be older than the latest snapshot or absent for a station. The UI shows the METAR observation time separately from the snapshot time, flags METAR observations older than 90 minutes, and flags expired TAFs. Open the linked official AWC METAR/TAF page and check current approved sources before flight.

## GitHub Pages setup

1. Upload the contents of this folder to the repository that publishes the website.
2. In **Settings → Actions → General → Workflow permissions**, enable **Read and write permissions** so the workflow can commit the refreshed weather snapshot.
3. Ensure GitHub Pages publishes from the branch/folder containing `index.html`.
4. Run **Actions → Refresh airport weather briefings → Run workflow** once to create the initial `live-briefings.json`.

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
