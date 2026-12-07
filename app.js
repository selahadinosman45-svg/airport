const D=window.BRIEFINGS,$=s=>document.querySelector(s),list=$('#list'),view=$('#view');
const AP=D.filter(x=>x.icao);
const ld=(k,f)=>{try{return JSON.parse(localStorage[k])}catch(e){return f}},sv=(k,v)=>{try{localStorage[k]=JSON.stringify(v)}catch(e){}};
let pins=ld('pins',[]),recent=ld('recent',[]),chk=ld('chk',{}),tab='ov',onWx=null;
const plain=v=>{if(v==null)return '';if(typeof v==='string'){const el=document.createElement('div');el.innerHTML=v;return (el.textContent||el.innerText||v).replace(/\s+/g,' ')}if(Array.isArray(v))return v.map(plain).join(' ');if(typeof v==='object')return Object.entries(v).map(([k,val])=>k+' '+plain(val)).join(' ');return String(v)};
D.forEach(x=>x.text=plain([x.code,x.icao,x.subtitle,x.info,x.html,x.notes,x.sids,x.escape,x.domesticSource,x.inb,x.out,x.exit,x.dep]).toLowerCase());
/* Build category counts from the supplied FOM category reference sheet, not only airport records. */
const categorySheet=D.find(x=>x.id==='categories'||x.code==='Categories');
const categoryMap={},categoryNames={A:{},B:{},C:{}};
if(categorySheet&&categorySheet.html){
  const sectionRe=/<h3>\s*Category\s+([ABC])\s*<\/h3>([\s\S]*?)(?=<h3>\s*Category\s+[ABC]\s*<\/h3>|$)/gi;
  let section;
  while((section=sectionRe.exec(categorySheet.html))){
    const cat=section[1].toUpperCase(),body=section[2];
    const itemRe=/<div><span>([\s\S]*?)<\/span><b>([A-Z0-9]{3,4})<\/b><\/div>/gi;
    let item;
    while((item=itemRe.exec(body))){
      const name=item[1].replace(/<[^>]*>/g,'').trim(),icao=item[2].trim().toUpperCase();
      categoryMap[icao]=cat;categoryNames[cat][icao]=name;
    }
  }
}
D.forEach(x=>{if(x.icao&&categoryMap[String(x.icao).toUpperCase()])x.cat=categoryMap[String(x.icao).toUpperCase()]});
const catOf=x=>x.cat||'?',CT=window.CATS||{
 A:Object.fromEntries(Object.entries(categoryNames.A).map(([icao,name])=>[icao,name])),
 B:Object.fromEntries(Object.entries(categoryNames.B).map(([icao,name])=>[icao,name])),
 C:Object.fromEntries(Object.entries(categoryNames.C).map(([icao,name])=>[icao,name]))
};

/* splash + theme */
const sp=$('#splash');let seen=false;try{seen=sessionStorage.seen}catch(e){}
setTimeout(()=>{sp.classList.add('hide');try{sessionStorage.seen=1}catch(e){}},seen?200:1900);
const th=$('#theme'),setTh=t=>{document.documentElement.dataset.theme=t;th.textContent=t==='dark'?'☀':'☾';document.querySelector('meta[name=theme-color]').content=t==='dark'?'#0b0d12':'#e9ecf4';try{localStorage.theme=t}catch(e){}};
setTh(document.documentElement.dataset.theme||'light');th.onclick=()=>setTh(document.documentElement.dataset.theme==='dark'?'light':'dark');

/* observed airport weather + clearly labelled model forecast */
const WX_URL=window.AIRPORT_LIVE_DATA_URL||'./live-briefings.json';
let wxSnapshot=null,wxSnapshotAt=0;
const forecastCache={};
async function getWxSnapshot(force=false){
  if(!force&&wxSnapshot&&Date.now()-wxSnapshotAt<30000)return wxSnapshot;
  const sep=WX_URL.includes('?')?'&':'?';
  const r=await fetch(`${WX_URL}${sep}v=${Date.now()}`,{cache:'no-store',headers:{Accept:'application/json'}});
  if(!r.ok)throw new Error(`Weather snapshot HTTP ${r.status}`);
  const d=await r.json();if(!d||typeof d!=='object'||!d.airports)throw new Error('Weather snapshot is not ready');
  wxSnapshot=d;wxSnapshotAt=Date.now();return d;
}
const pad=n=>String(n).padStart(2,'0'),R=Math.round;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ago=a=>a<2?'just now':a<90?`${a} min ago`:`${R(a/60)} h ago`;
const epochDate=v=>{if(v==null||v==='')return null;const n=Number(v);const d=Number.isFinite(n)&&n>100000000?new Date(n*1000):new Date(v);return Number.isNaN(d.getTime())?null:d};
const stamp=d=>d?d.toISOString().replace('T',' ').slice(0,16)+'Z':'time unavailable';
const wxWidget=(icao,cls='')=>`<div class="w g wxw ${cls}" data-icao="${safe(icao)}"><h4>Observed weather · ${safe(icao)}<button class="rf">Reload snapshot</button></h4><div class="wxb sm">Loading METAR / TAF…</div></div>`;
function cloudText(clouds){
  if(!Array.isArray(clouds)||!clouds.length)return '—';
  return clouds.map(c=>`${c.cover||''}${c.base!=null?' '+R(Number(c.base)/100)*100+' ft':''}${c.type?' '+c.type:''}`.trim()).filter(Boolean).join(' · ')||'—';
}
async function fillWx(el,force){
  const icao=el.dataset.icao,b=el.querySelector('.wxb'),rf=el.querySelector('.rf');
  if(rf)rf.classList.add('spin');
  try{
    const snap=await getWxSnapshot(force),station=snap.airports?.[icao]||{},m=station.metar?.raw?station.metar:null,t=station.taf?.raw?station.taf:null;
    const generated=epochDate(snap.generatedAt),snapshotAge=generated?Math.max(0,R((Date.now()-generated.getTime())/60000)):null;
    const stale=snapshotAge!=null&&snapshotAge>45;
    const obs=epochDate(m?.obsTime)||epochDate(m?.reportTime);
    const obsAge=obs?Math.max(0,R((Date.now()-obs.getTime())/60000)):null;
    const staleObs=obsAge!=null&&obsAge>90;
    const cat=String(m?.flightCategory||'').toUpperCase();
    const catClass=/^(VFR|MVFR|IFR|LIFR)$/.test(cat)?cat:'';
    const wdir=m?.windDirection,wspd=m?.windSpeedKt,wgust=m?.windGustKt;
    const wind=wspd==null?'—':Number(wspd)===0?'Calm':`${wdir==null?'—':String(wdir).toUpperCase()==='VRB'?'VRB':pad(Number(wdir))+'°'} / ${wspd} kt${wgust!=null&&Number(wgust)>Number(wspd)?' G'+wgust:''}`;
    const vis=m?.visibilitySM==null?'—':`${m.visibilitySM} SM`;
    const temp=m?.temperatureC==null?'—':`${m.temperatureC}°C`;
    const dew=m?.dewpointC==null?'—':`${m.dewpointC}°C`;
    const alt=m?.altimeterHpa==null?'—':`${m.altimeterHpa} hPa`;
    const cloud=cloudText(m?.clouds);
    let out='';
    if(stale)out+=`<p class="wx-note warn">Published weather snapshot is ${safe(ago(snapshotAge))} old. The report observation time below is separate.</p>`;
    if(m){
      if(staleObs)out+=`<p class="wx-note warn">The latest available METAR is ${safe(ago(obsAge))} old. Treat it as a delayed observation and confirm the current report before use.</p>`;
      out+=`<div class="wx-status"><span class="chip ${catClass}">${safe(cat||'METAR')}</span><span class="sm">Observed ${safe(stamp(obs))}${obsAge!=null?' · '+safe(ago(obsAge)):''}</span></div>
      <div class="wx"><div><span>Wind</span><b>${safe(wind)}</b></div><div><span>Visibility</span><b>${safe(vis)}</b></div><div><span>Conditions</span><b>${safe(m.weather||'No significant weather reported')}</b></div><div><span>Temp / dew</span><b>${safe(temp)} / ${safe(dew)}</b></div><div><span>QNH</span><b>${safe(alt)}</b></div><div><span>Clouds</span><b>${safe(cloud)}</b></div></div>
      <details class="source-details"><summary>Raw METAR</summary><pre class="metar-raw">${safe(m.raw)}</pre></details>`;
      if(onWx)onWx({wdir,wspd,wgst:wgust});
    }else{
      out+=`<p class="wx-note">No METAR observation was returned for ${safe(icao)} in the latest snapshot.</p>`;
      if(onWx)onWx(null);
    }
    if(t){
      const issued=epochDate(t.issueTime),from=epochDate(t.validTimeFrom),to=epochDate(t.validTimeTo),tafExpired=to&&to.getTime()<Date.now();
      if(tafExpired)out+=`<p class="wx-note warn">The latest available TAF expired at ${safe(stamp(to))}. No newer TAF was available in the published snapshot.</p>`;
      out+=`<details class="source-details"><summary>TAF forecast${issued?' · issued '+safe(stamp(issued)):''}${from&&to?' · valid '+safe(stamp(from))+' to '+safe(stamp(to)):''}</summary><pre class="metar-raw">${safe(t.raw)}</pre></details>`;
    }else out+=`<p class="sm">No TAF was returned for this station.</p>`;
    const errors=Array.isArray(station.errors)?station.errors:[];
    if(errors.length)out+=`<p class="wx-note warn">Weather feed note: ${safe([...new Set(errors)].join('; '))}</p>`;
    out+=`<p class="sm wx-foot">Source: NOAA Aviation Weather Center · snapshot ${generated?safe(stamp(generated)):'not yet generated'} · scheduled every 15 min. <a href="https://aviationweather.gov/data/metar/?ids=${encodeURIComponent(icao)}&taf=1" target="_blank" rel="noopener" style="color:inherit">Open official METAR / TAF ↗</a></p>`;
    b.className='wxb';b.innerHTML=out;
  }catch(e){
    b.className='wxb sm';b.innerHTML=`Published METAR / TAF snapshot could not be loaded. ${safe(e.message||'Check connection or run the GitHub Actions refresh workflow.')} <a href="https://aviationweather.gov/data/metar/?ids=${encodeURIComponent(icao)}&taf=1" target="_blank" rel="noopener" style="color:inherit">Open official METAR / TAF ↗</a>`;
    if(onWx)onWx(null);
  }
  if(rf)rf.classList.remove('spin');
}
const bindWx=r=>r.querySelectorAll('.wxw').forEach(el=>{fillWx(el);const b=el.querySelector('.rf');if(b)b.onclick=()=>fillWx(el,true)});

// Open-Meteo stays available as a separate forecast/model source, never labelled as an observation.
const WMO=c=>!Number.isFinite(Number(c))?'—':Number(c)===0?'Clear':c<=2?'Partly cloudy':c===3?'Overcast':c<=48?'Fog':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Rain showers':c<=86?'Snow showers':'Thunderstorm';
async function getForecast(icao,lat,lon,force=false){
  const c=forecastCache[icao];if(!force&&c&&Date.now()-c.t<300000)return c.d;
  if(!Number.isFinite(Number(lat))||!Number.isFinite(Number(lon)))throw new Error('Airport coordinates are not available');
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,dew_point_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,visibility,cloud_cover,weather_code&wind_speed_unit=kn&timezone=GMT`;
  const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error(`Open-Meteo HTTP ${r.status}`);
  const j=await r.json();if(!j.current)throw new Error('Open-Meteo current model is unavailable');
  forecastCache[icao]={t:Date.now(),d:j.current};return j.current;
}
const forecastWidget=(icao,lat,lon,cls='')=>lat!==null&&lat!==undefined&&lat!==''&&lon!==null&&lon!==undefined&&lon!==''&&Number.isFinite(Number(lat))&&Number.isFinite(Number(lon))?`<div class="w forecastw ${cls}" data-icao="${safe(icao)}" data-lat="${safe(lat)}" data-lon="${safe(lon)}"><h4>Model forecast · ${safe(icao)}<button class="rf">Reload model</button></h4><div class="fwb sm">Loading forecast…</div></div>`:'';
async function fillForecast(el,force=false){
  const b=el.querySelector('.fwb'),rf=el.querySelector('.rf');if(rf)rf.classList.add('spin');
  try{
    const d=await getForecast(el.dataset.icao,el.dataset.lat,el.dataset.lon,force);
    const sp=d.wind_speed_10m==null?null:R(d.wind_speed_10m),gs=d.wind_gusts_10m==null?null:R(d.wind_gusts_10m),wd=d.wind_direction_10m==null?null:R(d.wind_direction_10m);
    const wind=sp==null?'—':sp<1?'Calm':`${wd==null?'—':pad(wd)+'°'} / ${sp} kt${gs!=null&&gs>sp+5?' G'+gs:''}`;
    const metric=(v,u='')=>v==null?'—':`${R(v)}${u}`;
    const vis=d.visibility==null?'—':d.visibility>=10000?'10+ km':`${(d.visibility/1000).toFixed(1)} km`;
    b.className='fwb';b.innerHTML=`<div class="wx-status"><span class="chip">${safe(WMO(d.weather_code))}</span><span class="sm">Model time ${safe(d.time||'—')}Z</span></div><div class="wx"><div><span>Wind</span><b>${safe(wind)}</b></div><div><span>Temp / dew</span><b>${safe(metric(d.temperature_2m,'°C'))} / ${safe(metric(d.dew_point_2m,'°C'))}</b></div><div><span>Pressure</span><b>${safe(metric(d.pressure_msl,' hPa'))}</b></div><div><span>Visibility</span><b>${safe(vis)}</b></div><div><span>Cloud cover</span><b>${safe(metric(d.cloud_cover,'%'))}</b></div></div><p class="sm wx-foot">Open-Meteo forecast/model output, not an airport observation or METAR. Use the observed METAR above where available.</p>`;
  }catch(e){b.className='fwb sm';b.textContent='Forecast unavailable: '+(e.message||'check connection')}
  if(rf)rf.classList.remove('spin');
}
const bindForecast=r=>r.querySelectorAll('.forecastw').forEach(el=>{fillForecast(el);const b=el.querySelector('.rf');if(b)b.onclick=()=>fillForecast(el,true)});
/* clocks */
const utcLbl=tz=>{try{const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(a=>a.type==='timeZoneName').value;return p==='GMT'?'UTC+0':p.replace('GMT','UTC')}catch(e){return ''}};
const tm=tz=>new Date().toLocaleTimeString('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false});
const clk=()=>document.querySelectorAll('[data-tz]').forEach(e=>e.textContent=tm(e.dataset.tz));
setInterval(clk,15000);

/* nav */
function nav(q=''){q=q.toLowerCase().trim();let out='',g='';
  D.filter(x=>!q||x.text.includes(q)).forEach(x=>{if(x.group!==g){g=x.group;out+=`<h2>${g}</h2>`}out+=`<a href="#${x.id}" data-id="${x.id}">${x.flag} <span>${x.code}</span><small>${x.icao}</small></a>`});
  list.innerHTML=out||'<p class="empty">No matches</p>';if(q&&window.matchMedia('(max-width: 780px)').matches)document.body.classList.add('open');mark()}
const mark=()=>list.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.id===location.hash.slice(1)));

/* home */
function home(){
  onWx=null;const tiles=a=>a.map(x=>`<a class="w tile" href="#${x.id}"><div class="sm">${x.flag} ${x.icao}</div><div class="big">${x.code}</div><div class="sm"><b>${utcLbl(x.tz)}</b>${x.exit?' · Exit '+x.exit:''}</div></a>`).join('');
  const ni=AP.reduce((a,x)=>a+x.inb.length,0),no=AP.reduce((a,x)=>a+x.out.length,0),cs={A:Object.keys(CT.A).length,B:Object.keys(CT.B).length,C:Object.keys(CT.C).length},mx=Math.max(...Object.values(cs));
  const rec=recent.map(i=>D.find(x=>x.id===i)).filter(Boolean),pn=AP.filter(x=>pins.includes(x.id));
  view.innerHTML=`<div class="hero"><h2>Good day, Captain</h2><p>Airport briefings, weather and reference in one place.</p></div>
  <div class="grid g2">
   <div class="w"><h4>Time</h4><div style="display:flex;gap:28px"><div><div class="big" data-tz="UTC"></div><div class="sm">UTC</div></div><div><div class="big" data-tz="Africa/Addis_Ababa"></div><div class="sm">Addis · UTC+3</div></div></div></div>
   <div class="w"><h4>Library</h4><div style="display:flex;gap:26px"><div><div class="big">${AP.length}</div><div class="sm">Airports</div></div><div><div class="big">${D.filter(x=>x.group==='Addis FIR').length}</div><div class="sm">FIR sheets</div></div><div><div class="big">${pn.length}</div><div class="sm">Pinned</div></div></div></div>
   <div class="w"><h4>Routes</h4><div style="display:flex;gap:26px"><div><div class="big" style="color:var(--in)">${ni}</div><div class="sm">↘ Inbound</div></div><div><div class="big" style="color:var(--out)">${no}</div><div class="sm">↗ Outbound</div></div></div></div>
   <div class="w"><h4>Categories</h4>${['A','B','C'].map(c=>`<div style="display:flex;justify-content:space-between"><span>Category ${c}</span><b>${cs[c]}</b></div><div class="mini"><i style="width:${cs[c]/mx*100}%"></i></div>`).join('<div style="height:6px"></div>')}<div class="sm" style="margin-top:8px">Cat C: ${Object.values(CT.C).map(n=>n[0]+n.slice(1).toLowerCase()).join(' · ')}</div></div>
   ${wxWidget('HAAB','span')}
   ${forecastWidget('HAAB',8.9779,38.7993,'span')}
  </div>
  ${rec.length?`<div class="sec"><i style="background:var(--muted)"></i>Recently viewed</div><div class="grid">${tiles(rec)}</div>`:''}
  ${pn.length?`<div class="sec"><i style="background:#f5b301"></i>Pinned</div><div class="grid">${tiles(pn)}</div>`:''}
  <div class="sec"><i style="background:var(--muted)"></i>Domestic Briefing</div><div class="grid">${tiles(D.filter(x=>x.group==='Domestic Briefing'))}</div>
  <div class="sec"><i style="background:var(--muted)"></i>All airports</div><div class="grid">${tiles(AP)}</div>`;
  clk();bindWx(view);bindForecast(view)}

/* source-grounded operational pop-ups */
const escHTML=s=>String(s||'Not provided in the supplied briefing.').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function domesticSection(raw,kind){
  const text=String(raw||'');
  if(!text)return 'No domestic airport source details are available.';
  if(kind==='escape'){
    const m=text.match(/Depressurization escape route[\s\S]*?(?=\nFire\b|$)/i);
    return m?m[0].trim():'No depressurization escape-route text was present in this airport source.';
  }
  const m=text.match(/ADD\s*[–-][\s\S]*?(?=\nFIX\b|\nETP\s+PNR\b|\nDepressurization escape route|$)/i);
  return m?m[0].trim():'No SID / route details were present in this airport source.';
}
const DOMESTIC_DOCUMENT_PAGES={HAJJ:2,HADR:3,HABD:4,HAGN:5,HALL:6,HASR:7,HAMK:8,HAAX:9,HALA:10,HAJM:11,HAAM:12,HASM:13,HADC:14,HASO:15,HANK:16,HAGM:17,HADD:18,HAGB:19,HABC:20,HAGO:22,HAKD:23,HCGR:24,HCMF:25,HCMH:26,HUEN:27,HJWW:28};
function domesticBriefingPanel(x){
  const page=DOMESTIC_DOCUMENT_PAGES[x.icao];
  const src=page?`./domestic-pages/${encodeURIComponent(x.icao)}.jpg`:'';
  return `<div class="sec"><i style="background:var(--muted)"></i>Domestic briefing · original document</div>
  <div class="domestic-document">
    <div class="domestic-document-head"><div><div class="sm">AIRPORT INFORMATION · 09 SEP 2024</div><h3>${escHTML(x.subtitle||x.code)} · ${escHTML(x.icao)}</h3></div><span class="source-date">${page?'PDF PAGE '+page:'SOURCE PAGE UNAVAILABLE'}</span></div>
    ${page?`<a class="domestic-document-open" href="${src}" target="_blank" rel="noopener" aria-label="Open full-size ${escHTML(x.icao)} airport briefing document"><img src="${src}" alt="Original airport briefing document for ${escHTML(x.code)} ${escHTML(x.icao)}, including runway data, minima, MSA, MAP, frequencies, elevations, routes and escape procedures" loading="lazy" decoding="async"></a><div class="domestic-document-actions"><a class="action-btn" href="${src}" target="_blank" rel="noopener">Open full-size document ↗</a><span class="sm">Tap the document to zoom in</span></div>`:`<div class="domestic-document-missing">No matching airport page was found in the supplied September 2024 source PDF. No operational data has been reconstructed or guessed.</div>`}
    <p class="sm domestic-warning">Source: Airport Information, 09 September 2024. Historical reference only. Verify all runway, minima, route and escape procedures against current approved charts and company documentation.</p>
  </div>`;
}
function procedureModal(x,kind){
  const title=kind==='sid'?'SIDs / departure procedures':'Escape routes';
  const isDomestic=x.group==='Domestic Briefing';
  const exitPoint=x.exit||x.info?.EXIT||x.info?.DEP||'';
  const value=kind==='sid'?(x.sids||x.info?.SID||(isDomestic?domesticSection(x.domesticSource,'routes'):'No SID details were provided in the source briefing.')):(x.escape|| (isDomestic?domesticSection(x.domesticSource,'escape'):x.exit?`Identified departure/flight-plan exit point: ${x.exit}.\n\nThe supplied airport briefing does not contain a complete depressurization escape-route procedure for this destination. The exit point alone is not sufficient to construct a safe route. Use current approved company escape-route documentation and charts.`:'No exit point or complete escape-route procedure is present in the supplied airport records. Do not infer a route.'));
  const old=document.querySelector('.proc-overlay');if(old)old.remove();
  const overlay=document.createElement('div');overlay.className='proc-overlay';
  overlay.innerHTML=`<div class="proc-modal" role="dialog" aria-modal="true" aria-label="${title}"><div class="proc-head"><div><div class="sm">${x.code} · ${x.icao}</div><h2>${title}</h2></div><button class="ib proc-close" aria-label="Close">×</button></div><div class="proc-body"><pre>${escHTML(value)}</pre>${kind==='escape'&&x.escape_source?`<p class="sm">Source: ${escHTML(x.escape_source)}.</p>`:''}<p class="sm">Operational reference only. Confirm current AIP charts, NOTAMs, aircraft performance and company-approved procedures before flight.</p></div></div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('.proc-close').onclick=()=>overlay.remove();
  overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
}
/* airport */
function steps(x,k,list){
  let out='';list.forEach((s,si)=>{
    const g=`${x.id}|${k}|${si}`,t=document.createElement('div');t.innerHTML=s.h;let n=0,cards='';
    [...t.children].forEach(c=>{
      if(c.tagName==='UL')[...c.children].forEach(li=>{n++;const key=g+'|'+n;cards+=`<div class="step ${k} ${chk[key]?'done':''}" data-g="${g}" data-k="${key}"><button class="ck" aria-label="Done">✓</button><div class="sb"><div class="lab"><span class="chip ${k}">${k==='in'?'IN':'OUT'}</span>${String(n).padStart(2,'0')}</div>${li.innerHTML}</div></div>`});
      else if(c.textContent.trim()||c.querySelector('img,a'))cards+=`<div class="w doc" style="margin-bottom:10px">${c.outerHTML}</div>`});
    out+=`<div class="sec ${k}" data-g="${g}"><i></i>${s.t||'Route'}<b></b></div>${cards}`});
  return out||`<p class="empty">No ${k==='in'?'inbound':'outbound'} routes in this briefing.</p>`}
function sync(root){const gs={};root.querySelectorAll('.step').forEach(e=>{(gs[e.dataset.g]=gs[e.dataset.g]||[]).push(e);e.classList.remove('next')});
  Object.entries(gs).forEach(([g,a])=>{const f=a.find(e=>!e.classList.contains('done'));if(f)f.classList.add('next');const s=root.querySelector(`.sec[data-g="${g}"] b`);if(s)s.textContent=a.filter(e=>e.classList.contains('done')).length+' / '+a.length})}
function airport(x){
  const i=x.info||{},v=k=>(i[k]||'').trim(),ap=!!x.icao,rw=Array.isArray(x.runwayEnds)?x.runwayEnds:[];
  const tabs=[['ov','Overview'],...(x.inb&&x.inb.length?[['in','Inbound',x.inb.length]]:[]),...(x.out&&x.out.length?[['out','Outbound',x.out.length]]:[])];
  view.innerHTML=`<div class="col"><div class="bar"><a class="ib" href="#" aria-label="Back">‹</a><div>${ap?`<button class="ib pin ${pins.includes(x.id)?'on':''}" aria-label="Pin">★</button>`:''}</div></div>
  <h1 class="t">${x.flag} ${x.code}<br>Briefing</h1><p class="sub">${x.subtitle||''} <span class="chip" style="background:var(--text);color:var(--bg)">${utcLbl(x.tz)}</span>${x.status?` · <span class="chip">${x.status}</span>`:''}</p>
  ${ap?`<div class="tabs">${tabs.map(t=>`<button data-t="${t[0]}" class="${tab===t[0]?'on':''}">${t[1]}${t[2]?`<i class="${t[0]}">${t[2]}</i>`:''}</button>`).join('')}<span class="d">${new Date().toUTCString().slice(0,11)}</span></div>`:''}<div id="tb"></div></div>`;
  const p=view.querySelector('.pin');if(p)p.onclick=()=>{pins=pins.includes(x.id)?pins.filter(a=>a!==x.id):[...pins,x.id];sv('pins',pins);p.classList.toggle('on')};
  const tb=$('#tb');
  function draw(){onWx=null;
    if(!ap){tb.innerHTML=`<div class="w doc">${x.html}</div>`;return}
    if(tab==='ov'){
      const rt=['SID','DEP','EXIT'].filter(k=>v(k)&&!(k==='DEP'&&v('DEP')===v('EXIT')));
      tb.innerHTML=`<div class="grid g2">${wxWidget(x.icao,'span')}
      ${forecastWidget(x.icao,x.lat,x.lon,'span')}
      ${x.tz?`<div class="w"><h4>Local time</h4><div style="display:flex;gap:24px"><div><div class="big" data-tz="${x.tz}"></div><div class="sm">Local · ${utcLbl(x.tz)}</div></div><div><div class="big" data-tz="UTC"></div><div class="sm">UTC</div></div></div></div>`:''}
      ${x.runwayPairs?.length?`<div class="w span"><h4>Runways</h4><div class="runway-pills">${x.runwayPairs.map(pair=>`<span class="chip">${safe(pair)}</span>`).join('')}</div><p class="sm runway-source">${safe(x.runwaySource||'Runway reference')} </p>${x.runwayNote?`<p class="sm wx-note warn">${safe(x.runwayNote)}</p>`:''}</div>`:''}
      ${x.group==='Domestic Briefing'?'':`<div class="w"><h4>Airport</h4><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="chip" style="background:var(--text);color:var(--bg)">CAT ${x.cat||'—'}</span>${v('TL')?`<span class="chip">TL ${v('TL')}</span>`:''}${v('ELEV')?`<span class="chip">ELEV ${v('ELEV')}</span>`:''}</div><div class="sm" style="margin-top:8px">${x.icao}${v('OPS')?' · '+v('OPS'):''}</div></div>`}
      ${rw.length?`<div class="w" id="xw"><h4>Wind components<select>${rw.map(r=>`<option value="${r}">RWY ${r}</option>`).join('')}</select></h4><div class="big" id="xw1">—</div><div class="sm" id="xw2">Waiting for weather…</div></div>`:''}
      ${rt.length?`<div class="w" style="background:var(--gout)"><h4>↗ Addis departure · exit point</h4><div class="route">${rt.map(k=>`<div><small>${k}</small><span ${k==='EXIT'?'style="font-size:22px"':''}>${v(k)}</span></div>`).join('<span class="a">→</span>')}</div></div>`:''}
      ${x.group==='Domestic Briefing'?'':`<div class="w"><h4>Routes</h4><div class="legend"><span style="--c:var(--in)"><a href="#" data-go="in" style="color:inherit">${x.inb.length} inbound</a></span><span style="--c:var(--out)"><a href="#" data-go="out" style="color:inherit">${x.out.length} outbound</a></span></div></div>`}
      <div class="w span"><h4>Operational procedures</h4><div class="action-row"><button class="action-btn" data-proc="sid">View SIDs / departures ↗</button><button class="action-btn" data-proc="escape">View escape routes ↗</button></div></div></div>
      ${x.group==='Domestic Briefing'?domesticBriefingPanel(x):(Object.keys(i).length?`<div class="sec"><i style="background:var(--muted)"></i>Airport data</div><div class="w"><div class="kv">${Object.entries(i).filter(([k])=>k!=='RW').map(([k,a])=>`<div><span>${k}</span><b>${a}</b></div>`).join('')}</div></div>`:'')}
      ${x.documents?.length?`<div class="sec"><i style="background:var(--muted)"></i>Updated airport source documents</div><div class="w"><div class="action-row">${x.documents.map(doc=>`<a class="action-btn" href="${safe(doc.href)}" target="_blank" rel="noopener">${safe(doc.label)} ↗</a>`).join('')}</div><p class="sm" style="margin:12px 0 0">Original update files supplied with this briefing set. Check publication date and current AIP before operational use.</p></div>`:''}
      ${x.notes.trim()?`<div class="sec"><i style="background:var(--muted)"></i>Notes</div><div class="w doc">${x.notes}</div>`:''}
      `;
      bindWx(tb);bindForecast(tb);clk();
      tb.querySelectorAll('[data-proc]').forEach(b=>b.onclick=()=>procedureModal(x,b.dataset.proc));
      const xw=$('#xw');if(xw){let m=null;const calc=()=>{const hd=parseInt(xw.querySelector('select').value,10)*10,a=$('#xw1'),b=$('#xw2');
        if(!m||m.wspd==null||m.wdir==null||String(m.wdir).toUpperCase()==='VRB'){a.textContent='—';b.textContent=m?'Variable / calm or missing METAR wind':'Waiting for observed METAR…';return}
        const direction=Number(m.wdir),speed=Number(m.wspd);if(!Number.isFinite(direction)||!Number.isFinite(speed)){a.textContent='—';b.textContent='No numeric METAR wind available';return}
        const r=(direction-hd)*Math.PI/180,hw=Math.round(speed*Math.cos(r)),cw=Math.round(speed*Math.sin(r));
        a.textContent=`${Math.abs(cw)} kt`;b.textContent=`Crosswind from ${cw>0?'right':cw<0?'left':'ahead'} · ${hw>=0?'headwind':'tailwind'} ${Math.abs(hw)} kt${m.wgst?' (gusts '+m.wgst+' kt)':''}`};
        onWx=d=>{m=d;calc()};xw.querySelector('select').onchange=calc}
      tb.querySelectorAll('[data-go]').forEach(a=>a.onclick=e=>{e.preventDefault();tab=a.dataset.go;airport(x)});
    }else{const k=tab,L=k==='in'?x.inb:x.out;
      tb.innerHTML=`<div style="text-align:right"><button class="reset">Reset progress</button></div>`+steps(x,k,L);
      sync(tb);tb.querySelectorAll('.ck').forEach(b=>b.onclick=()=>{const s=b.closest('.step');s.classList.toggle('done');chk[s.dataset.k]=s.classList.contains('done')?1:0;sv('chk',chk);sync(tb)});
      tb.querySelector('.reset').onclick=()=>{tb.querySelectorAll('.step').forEach(s=>{s.classList.remove('done');delete chk[s.dataset.k]});sv('chk',chk);sync(tb)}}}
  view.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;view.querySelectorAll('.tabs button').forEach(c=>c.classList.toggle('on',c===b));draw()});
  draw()}
function show(){const x=D.find(d=>d.id===location.hash.slice(1));document.body.classList.remove('open');mark();scrollTo(0,0);tab='ov';
  if(!x)return home();recent=[x.id,...recent.filter(i=>i!==x.id)].slice(0,6);sv('recent',recent);airport(x)}
$('#q').addEventListener('input',e=>nav(e.target.value));$('#menu').onclick=()=>document.body.classList.toggle('open');
addEventListener('hashchange',show);nav();show();
