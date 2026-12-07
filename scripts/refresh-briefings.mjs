import fs from 'node:fs/promises';

// Public, worldwide METAR/TAF snapshot from the Aviation Weather Center (AWC).
// This runs in GitHub Actions because AWC's browser API does not permit CORS.
const source = await fs.readFile(new URL('../data.js', import.meta.url), 'utf8');
const airports = [...new Set([...source.matchAll(/"icao"\s*:\s*"([A-Z0-9]{4})"/g)].map(m => m[1]))].sort();
const outputPath = new URL('../live-briefings.json', import.meta.url);
let previous = {};
try { previous = JSON.parse(await fs.readFile(outputPath, 'utf8')); } catch {}

const output = {
  generatedAt: new Date().toISOString(),
  refreshIntervalMinutes: 15,
  source: 'NOAA Aviation Weather Center Data API',
  sourceUrl: 'https://aviationweather.gov/data/api/',
  stationCount: airports.length,
  airports: Object.fromEntries(airports.map(icao => [icao, {
    icao,
    metar: previous.airports?.[icao]?.metar || null,
    taf: previous.airports?.[icao]?.taf || null,
    fetchedAt: previous.airports?.[icao]?.fetchedAt || null,
    errors: []
  }]))
};

const chunks = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

async function fetchJson(endpoint, ids, params = {}) {
  const url = new URL(`https://aviationweather.gov/api/data/${endpoint}`);
  url.searchParams.set('ids', ids.join(','));
  url.searchParams.set('format', 'json');
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'AirportBriefings/1.0 (scheduled public METAR/TAF snapshot)'
        },
        signal: AbortSignal.timeout(30000)
      });
      if (response.status === 204) return [];
      if (!response.ok) throw new Error(`${endpoint.toUpperCase()} HTTP ${response.status}`);
      const body = await response.text();
      let payload;
      try { payload = JSON.parse(body); }
      catch { throw new Error(`${endpoint.toUpperCase()} response was not valid JSON`); }
      if (!Array.isArray(payload)) throw new Error(`${endpoint.toUpperCase()} response had an unexpected format`);
      return payload;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 1800));
    }
  }
  throw lastError || new Error(`${endpoint.toUpperCase()} request failed`);
}

function latestByStation(records, timeField) {
  const selected = new Map();
  for (const item of records) {
    const icao = String(item?.icaoId || item?.stationId || '').toUpperCase();
    if (!output.airports[icao]) continue;
    const currentTime = Number(item?.[timeField]) || Date.parse(item?.reportTime || item?.issueTime || '') || 0;
    const old = selected.get(icao);
    const oldTime = old ? (Number(old?.[timeField]) || Date.parse(old?.reportTime || old?.issueTime || '') || 0) : -1;
    if (!old || currentTime >= oldTime) selected.set(icao, item);
  }
  return selected;
}

for (const batch of chunks(airports, 35)) {
  const fetchedAt = new Date().toISOString();
  try {
    const records = await fetchJson('metar', batch, { hours: 6 });
    for (const [icao, item] of latestByStation(records, 'obsTime')) {
      output.airports[icao].metar = {
        raw: item.rawOb || item.rawText || '',
        obsTime: item.obsTime ?? null,
        reportTime: item.reportTime || null,
        temperatureC: item.temp ?? null,
        dewpointC: item.dewp ?? null,
        windDirection: item.wdir ?? null,
        windSpeedKt: item.wspd ?? null,
        windGustKt: item.wgst ?? null,
        visibilitySM: item.visib ?? null,
        altimeterHpa: item.altim ?? null,
        flightCategory: item.fltCat || null,
        weather: item.wxString || null,
        clouds: Array.isArray(item.clouds) ? item.clouds : []
      };
    }
    for (const icao of batch) output.airports[icao].fetchedAt = fetchedAt;
  } catch (error) {
    for (const icao of batch) output.airports[icao].errors.push(error.message);
  }
}

for (const batch of chunks(airports, 35)) {
  const fetchedAt = new Date().toISOString();
  try {
    const records = await fetchJson('taf', batch);
    for (const [icao, item] of latestByStation(records, 'issueTime')) {
      output.airports[icao].taf = {
        raw: item.rawTAF || item.rawText || '',
        issueTime: item.issueTime ?? null,
        validTimeFrom: item.validTimeFrom ?? null,
        validTimeTo: item.validTimeTo ?? null
      };
    }
    for (const icao of batch) {
      output.airports[icao].fetchedAt ||= fetchedAt;
    }
  } catch (error) {
    for (const icao of batch) output.airports[icao].errors.push(error.message);
  }
}

await fs.writeFile(outputPath, JSON.stringify(output, null, 2) + '\n');
const metarCount = Object.values(output.airports).filter(a => a.metar?.raw).length;
const tafCount = Object.values(output.airports).filter(a => a.taf?.raw).length;
console.log(`Wrote AWC snapshots for ${airports.length} stations (${metarCount} METARs, ${tafCount} TAFs).`);
if (!metarCount && !tafCount) {
  console.error('AWC returned no usable weather reports. The snapshot contains errors/unavailable stations; check the upstream service.');
  process.exitCode = 1;
}
