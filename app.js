const D=window.BRIEFINGS,$=s=>document.querySelector(s),list=$('#list'),view=$('#view');
D.push({id:'fcom-bulletins',code:'FCOM Bulletins',flag:'📖',group:'FCOM Bulletins',subtitle:'737 MAX and 737NG · Ethiopian Airlines',html:window.FCOM_BULLETINS_HTML||''});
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

/* clocks */
const utcLbl=tz=>{try{const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'shortOffset'}).formatToParts(new Date()).find(a=>a.type==='timeZoneName').value;return p==='GMT'?'UTC+0':p.replace('GMT','UTC')}catch(e){return ''}};
const tm=tz=>new Date().toLocaleTimeString('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hour12:false});
const clk=()=>document.querySelectorAll('[data-tz]').forEach(e=>e.textContent=tm(e.dataset.tz));
function updateHaabRunway(){const r=document.getElementById('haab-active-rwy'),t=document.getElementById('haab-active-time');if(!r||!t)return;const d=new Date(),m=d.getUTCHours()*60+d.getUTCMinutes(),a=(m>=120&&m<330)?'25L/R':'07R/L';r.textContent=a;t.textContent=`${d.toISOString().slice(11,16)} UTC · ${a==='25L/R'?'02:00–05:30':'05:30–02:00'} UTC`}
function updateClearanceDelivery(){const card=document.getElementById('clearance-delivery'),status=document.getElementById('clearance-status'),time=document.getElementById('clearance-time');if(!card||!status||!time)return;const d=new Date(),m=d.getUTCHours()*60+d.getUTCMinutes(),windows=[[300,480,'05:00–08:00'],[690,810,'11:30–13:30'],[1140,1320,'19:00–22:00']],active=windows.find(([start,end])=>m>=start&&m<end);card.classList.toggle('is-available',!!active);card.classList.toggle('is-unavailable',!active);status.textContent=active?'DELIVERY AVAILABLE':'DELIVERY UNAVAILABLE';time.textContent=`123.7 MHz · ${d.toISOString().slice(11,16)} UTC${active?' · Window '+active[2]+' UTC':' · OUT OF 0500-0800 1130-1330 1900-2200 UTC'}`}
setInterval(()=>{clk();updateHaabRunway();updateClearanceDelivery()},15000);

/* nav */
function nav(q=''){q=q.toLowerCase().trim();let out='',g='';
  D.filter(x=>!q||x.text.includes(q)).forEach(x=>{if(x.group!==g){g=x.group;out+=`<h2>${g}</h2>`}out+=`<a href="#${x.id}" data-id="${x.id}"><span class="nav-icon">${x.flag||'📄'}</span><span>${x.code||'Untitled briefing'}</span>${x.icao?`<small>${x.icao}</small>`:''}</a>`});
  list.innerHTML=out||'<p class="empty">No matches</p>';if(q&&window.matchMedia('(max-width: 780px)').matches)document.body.classList.add('open');mark()}
const mark=()=>list.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.id===location.hash.slice(1)));

/* home */
function home(){
  onWx=null;const tiles=a=>a.map(x=>`<a class="w tile" href="#${x.id}"><div class="sm">${x.flag||''} ${x.icao||'CREW REFERENCE'}</div><div class="big">${x.code}</div><div class="sm">${x.icao?(x.subtitle||utcLbl(x.tz)):(x.subtitle||'In-app briefing document')}${x.exit?' · Exit '+x.exit:''}</div></a>`).join('');
  const ni=AP.reduce((a,x)=>a+x.inb.length,0),no=AP.reduce((a,x)=>a+x.out.length,0),cs={A:Object.keys(CT.A).length,B:Object.keys(CT.B).length,C:Object.keys(CT.C).length},mx=Math.max(...Object.values(cs));
  const rec=recent.map(i=>D.find(x=>x.id===i)).filter(Boolean),pn=AP.filter(x=>pins.includes(x.id));
  view.innerHTML=`<div class="hero"><h2>Fly safe. You got this!</h2><p>Airport briefings, weather and reference in one place.</p><p class="offline-library-note">⌁ Briefing documents are saved on this device for offline reading after the first successful online load.</p></div>
  <a class="w haab-select" href="#add" aria-label="Open Addis Ababa Bole International Airport briefing"><div><div class="sm">HOME AIRPORT · HAAB / ADD</div><h3>Addis Ababa Bole International Airport</h3><div class="haab-meta">Select to open airport briefing <span>↗</span></div></div><div class="haab-active"><div class="sm">ACTIVE RWY · UTC SCHEDULE</div><div class="big" id="haab-active-rwy">—</div><div class="sm" id="haab-active-time">Checking UTC time…</div></div></a>
  <div class="grid g2">
   <div class="w clearance-card is-unavailable" id="clearance-delivery"><div class="clearance-head"><div><div class="sm">ADDIS CLEARANCE DELIVERY</div><h3>Frequency 123.7 MHz</h3></div><span class="clearance-indicator" aria-hidden="true"></span></div><div class="clearance-status" id="clearance-status" aria-live="polite">Checking UTC time…</div><div class="sm" id="clearance-time">Availability schedule: 0500–0800 · 1130–1330 · 1900–2200 UTC</div></div>
   <div class="w"><h4>Time</h4><div style="display:flex;gap:28px"><div><div class="big" data-tz="UTC"></div><div class="sm">UTC</div></div><div><div class="big" data-tz="Africa/Addis_Ababa"></div><div class="sm">Addis · UTC+3</div></div></div></div>
   <div class="w"><h4>Library</h4><div style="display:flex;gap:26px"><div><div class="big">${AP.length}</div><div class="sm">Airports</div></div><div><div class="big">${D.filter(x=>x.group==='Addis FIR').length}</div><div class="sm">FIR sheets</div></div><div><div class="big">${pn.length}</div><div class="sm">Pinned</div></div></div></div>
   <div class="w"><h4>Routes</h4><div style="display:flex;gap:26px"><div><div class="big" style="color:var(--in)">${ni}</div><div class="sm">Airport → ADD</div></div><div><div class="big" style="color:var(--out)">${no}</div><div class="sm">ADD → Airport</div></div></div></div>
   <div class="w"><h4>Categories</h4>${['A','B','C'].map(c=>`<div style="display:flex;justify-content:space-between"><span>Category ${c}</span><b>${cs[c]}</b></div><div class="mini"><i style="width:${cs[c]/mx*100}%"></i></div>`).join('<div style="height:6px"></div>')}<div class="sm" style="margin-top:8px">Cat C: ${Object.values(CT.C).map(n=>n[0]+n.slice(1).toLowerCase()).join(' · ')}</div></div>
   ${wxWidget('HAAB','span')}
  </div>
  <div class="sec permanent-reference-heading"><i style="background:#f5b301"></i>Quick access · Crew references</div>
  <div class="grid pinned-reference-grid">${tiles(D.filter(x=>/bulletin|notice|memory|sid|escape route/i.test([x.code,x.group,x.id].join(' '))))}</div>
  ${pn.length?`<div class="sec"><i style="background:#f5b301"></i>Your pinned airports</div><div class="grid">${tiles(pn)}</div>`:''}
  ${rec.length?`<div class="sec"><i style="background:var(--muted)"></i>Recently viewed</div><div class="grid">${tiles(rec)}</div>`:''}
  <div class="sec"><i style="background:var(--muted)"></i>Domestic Briefing <a class="domestic-section-link" href="https://masayaoutstations.ethiopianairlines.com/Pilot" target="_blank" rel="noopener noreferrer">Domestic weather ↗</a></div><div class="grid">${tiles(D.filter(x=>x.group==='Domestic Briefing'))}</div>
  <div class="sec"><i style="background:var(--muted)"></i>All airports</div><div class="grid">${tiles(AP)}</div>`;
  clk();updateHaabRunway();updateClearanceDelivery();bindWx(view)}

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
function archiveBriefingNotes(raw){
  const root=document.createElement('div');root.innerHTML=raw||'';
  root.querySelectorAll('.archive-integrated').forEach(section=>{
    section.querySelectorAll('h3').forEach(h=>h.remove());
    const pre=section.querySelector('pre');if(!pre)return;
    let lines=(pre.textContent||'').replace(/\r/g,'').split('\n');
    const firstContent=lines.findIndex(line=>/^(?:(?:APT|DEP|ARR)\s+)?INFO(?:\s*\+)?$/i.test(line.trim()));
    if(firstContent>=0)lines=lines.slice(firstContent);
    const cleaned=[];
    for(const rawLine of lines){
      const line=rawLine.trim().replace(/[●○◆◇■□▪▫•◦◉◎▲▼]/gu,'').trim();
      if(!line) { if(cleaned.length&&cleaned[cleaned.length-1]!=='')cleaned.push(''); continue; }
      const page=line.match(/^[-─━]{3,}\s*PAGE\s*(\d+)\s*[-─━]{3,}$/i);
      if(page){cleaned.push('',`PAGE ${page[1]}`,'');continue;}
      if(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]|[●○◆◇■□▪▫•◦◉◎▲▼]|\s)+$/u.test(line))continue;
      cleaned.push(line);
    }
    pre.textContent=cleaned.join('\n').replace(/\n{3,}/g,'\n\n').trim();
  });
  return root.innerHTML;
}
function domesticCellMarkup(cell,labelOverride){
  const text=String(cell||'').replace(/\s+/g,' ').trim();if(!text)return '';
  const split=text.match(/^([^/]{2,70}?)\s*\/\s*([\s\S]*)$/);
  const label=labelOverride||(split?split[1].replace(/[:：]$/,'').trim():'Reference');
  const value=split?split[2].trim():text;
  const long=value.length>105?' is-long':'';
  return `<article class="domestic-field${long}"><div class="domestic-field-label">${escHTML(label)}</div><div class="domestic-field-value">${escHTML(value)}</div></article>`;
}
function domesticWholeCellMarkup(value,label){
  const text=String(value||'').replace(/\s+/g,' ').trim();if(!text)return '';
  return `<article class="domestic-field is-long"><div class="domestic-field-label">${escHTML(label)}</div><div class="domestic-field-value">${escHTML(text)}</div></article>`;
}
function domesticTableMarkup(raw){
  if(!raw)return '<div class="domestic-document-missing">No matching airport table was found in the supplied Airport Information document. No data has been reconstructed or guessed.</div>';
  const source=document.createElement('div');source.innerHTML=raw;
  const rows=[...(source.querySelectorAll('tr'))];
  if(!rows.length)return raw;
  const runways=[],airportFields=[],routes=[],emergency=[],notes=[];
  rows.forEach(row=>{
    const cells=[...row.querySelectorAll('td,th')].map(c=>(c.textContent||'').replace(/\s+/g,' ').trim()).filter(Boolean);
    if(!cells.length)return;
    if(/^RWY\s*\//i.test(cells[0])){
      const runwayNo=cells[4]||((cells[1]||'').match(/^\s*(\d{2}[LRC]?)/i)||[])[1]||'';
      const fields=[];
      if(cells[0])fields.push(domesticCellMarkup(cells[0],'Runway dimensions'));
      if(cells[1])fields.push(domesticCellMarkup(cells[1]));
      if(cells[2])fields.push(domesticCellMarkup(cells[2],'Threshold / profile'));
      if(cells.length>=6)fields.push(domesticCellMarkup(`${cells[3]} ${cells[4]} / ${cells[5]}`,`MDA · RWY ${cells[4]}`));
      else cells.slice(3).forEach(c=>fields.push(domesticCellMarkup(c)));
      runways.push(`<section class="domestic-runway-card"><div class="domestic-runway-title">${runwayNo?`RWY ${escHTML(runwayNo)}`:'Runway details'}</div><div class="domestic-field-grid">${fields.join('')}</div></section>`);
      return;
    }
    if(/^RWY$/i.test(cells[0])&&cells[1]){
      const runwayNo=(cells[1].match(/^\s*(\d{2}[LRC]?(?:\s*\/\s*\d{2}[LRC]?)?)/i)||[])[1]||'';
      runways.push(`<section class="domestic-runway-card"><div class="domestic-runway-title">${runwayNo?`RWY ${escHTML(runwayNo)}`:'Runway details'}</div><div class="domestic-field-grid">${domesticWholeCellMarkup(cells[1],'Runway layout')}</div></section>`);
      return;
    }
    cells.forEach(cell=>{
      if(/^Depressurization escape route\s*\//i.test(cell)){
        emergency.push(domesticCellMarkup(cell,'Depressurization escape route'));
      }else if(/^Notes?\s*:/i.test(cell)){
        notes.push(domesticCellMarkup(cell.replace(/^Notes?\s*:\s*/i,'Notes / '),'Crew notes'));
      }else if(/\b[A-Z]{3}\s*[–-]\s*[A-Z]{3}\b/i.test(cell)){
        const title=/^ADD\s*[–-]/i.test(cell)?'Departure route':/\b[–-]\s*ADD\b/i.test(cell)?'Arrival route':'Route reference';
        routes.push(domesticWholeCellMarkup(cell,title));
      }else if(/^Fire\s*\//i.test(cell)){
        airportFields.push(domesticCellMarkup(cell,'Fire category'));
      }else{
        airportFields.push(domesticCellMarkup(cell));
      }
    });
  });
  return `${runways.length?`<section class="domestic-group"><h4>Runway information</h4><div class="domestic-runway-list">${runways.join('')}</div></section>`:''}
    ${airportFields.length?`<section class="domestic-group"><h4>Airport and approach data</h4><div class="domestic-field-grid">${airportFields.join('')}</div></section>`:''}
    ${routes.length?`<section class="domestic-group"><h4>Routes and navigation</h4><div class="domestic-field-grid">${routes.join('')}</div></section>`:''}
    ${emergency.length?`<section class="domestic-group domestic-emergency-group"><h4>Emergency procedures</h4><div class="domestic-field-grid">${emergency.join('')}</div></section>`:''}
    ${notes.length?`<section class="domestic-group"><h4>Additional notes</h4><div class="domestic-field-grid">${notes.join('')}</div></section>`:''}`;
}
function domesticBriefingPanel(x){
  const table=window.DOMESTIC_TABLES?.[x.icao];
  return `<div class="sec"><i style="background:var(--muted)"></i>Domestic airport information</div>
  <a class="w domestic-weather-link" href="https://masayaoutstations.ethiopianairlines.com/Pilot" target="_blank" rel="noopener noreferrer"><span class="domestic-weather-icon" aria-hidden="true">↗</span><span><strong>Domestic Outstations Weather</strong><small>Open Ethiopian Airlines Masaya Outstations Pilot portal for domestic weather information</small></span><span class="domestic-weather-open">OPEN PORTAL</span></a>
  <div class="domestic-document"><div class="domestic-document-head"><div><div class="sm">AIRPORT INFORMATION · 09 SEP 2024</div><h3>${escHTML(x.subtitle||x.code)} · ${escHTML(x.icao)}</h3></div><span class="source-date">${table?'SOURCE TABLE':'TABLE NOT AVAILABLE'}</span></div>
  ${domesticTableMarkup(table)}
  <p class="sm domestic-warning">Source: Airport Information, 09 September 2024. Historical reference only. Verify runway, minima, routes, escape procedures and all operational details against current approved charts and company documentation.</p></div>`;
}
const ADDIS_SIDS={
KONET:'07R – EKBOB 1A\n25L – EKBOB 1B OR AMUDO 1B',
'TORBA/LAKBE':'07R – NIDEG 1A\n25L – NIDEG 1B',
ARSHI:'07R – MIWAS 2A\n25L – MAGON 2B',
MAV:'07R – IMKIT 3A\n25L – IMKIT 4B',
ALEMU:'07R – IMKIT 3A\n25L – IMKIT 4B',
RUDOL:'07R – SHALA 2A\n25L – OKNET 1B',
EKBUL:'07R – ETGOM 1A OR SHALA 2A\n25L – BENDO 2B OR OKNET 1B',
DAGAP:'07R – IMTOR 2A OR KOFTA 3A (TURNS TOWARD CITY TO GWZ)\n25L – KOFTA 3B',
BRO:'07R – BRO3A\n25L – BRO4B'
};
const ADDIS_ESCAPE={
KONET:'WITH IN 115 DME GWZ\nDESCEND 14,000FT TURN TO THE WEST AND INTERCEPT R-350 GWZ AND\nPROCEED TO HAAB. BEYOND 115 DESCEND 17,000FT TURN TO THE EAST AND INTERCEPT R-170 QHA AND FOLLOW ASOLE DP ROUTE',
'TORBA/LAKBE':'West of position ASOLE, initially descent and maintain FL140 intercept ADS Radial 080 then Descent to 12500ft on R-080 to 25 miles then direct to AB111 for straight in approach RWY 25L/R or fly direct to KALTY from AB111 for RNAV RWY 07R/L.\n\nEast of position ASOLE and West of DTI, descent and maintain FL125 and proceed direct to (ADS R-080/100 miles) then follow the above procedure',
ARSHI:'ASOLE',
MAV:'ALEMU',
ALEMU:'North of ALEMU, descend initially FL140 turn and intercept airway UG650 (UM308) (R-193 ADS). Proceed direct ARONA for RNAV (GPS) RWY 07R/L or descend FL125 proceed to along the airway to ADS VOR. From ADS VOR commence approach to RWY 25L/R to Addis Ababa (HAAB).\n\nSouth of ALEMU descend FL100 and proceed to Mombasa (HKMO) along the airway to MOV VOR for ILS/RNAV RWY 21 or RNAV/VOR RWY 03',
RUDOL:'North of RUDOL, descend initially to FL130 proceed to Addis Ababa along the airway to OKNET. From OKNET descend FL125, Intercept R-193 inbound ADS VOR. From ADS VOR commence approach to RWY 25L/R or fly direct ARONA for RNAV 07R/L to Addis Ababa (HAAB).\n\nSouth of RUDOL, descend initially FL120 proceed to Nairobi along the airway to LOTAS. From LOTAS proceed to NAK VOR then to GG NDB/GV VOR or NV VOR descend FL100 for RWY 06 to Nairobi (HKJK)',
EKBUL:'North East of EKBUL descent and maintain FL140 proceed along the airway to ETGOM. From ETGOM descend FL135 Intercept Radial 193 inbound ADS VOR then descend to FL 125. From ADS VOR commence an approach Runway 25L/R or fly direct to ARONA/AWASH for RNAV 07R/L to ADDIS (HAAB).\n\nSouth West of EKBUL Descend to FL100 proceed along the airway to PATAR. Remain on the airway centerline or Northwest of airway then, from PATAR to NABRO, PB or NN VOR. From PB NDB or NN VOR commence approach ILS RWY17 to Entebbe (HUEN)',
DAGAP:'GWZ - UB535 - DAGAP (Addis Ababa)\n\nNorth East of DAGAP descend to FL135 proceed along the airway UB535 to KOFTA then fly direct to ARONA/AWASH for RNAV approach Runway 07R/L Or to ADS VOR, commence approach RWY 25L/R Addis Ababa (HAAB).\n\nNorth West of DAGAP turn and fly direct to KTM and descend FL100 and proceed to Khartoum (HSSS) RWY 18/36 via KTM VOR.',
BRO:'East of EGBIM Descend to FL135 proceed along the airway UT139 to GUDER then fly direct to AWASH/ARONA for RNAV approach RWY 07R/L Or to ADS VOR, commence approach RWY 25L/R Addis Ababa (HAAB).\n\nWest of EGBIM turn and direct to KTM then descend to FL100 proceed to Khartoum (HSSS) RWY 18/36 via KTM VOR.',
ALRAP:'GWZ - UR611 (UN301) - TIKAT and GWZ – UT124 – ALRAP (Addis Ababa)\n\nBetween GWZ and TIKAT/ALRAP, turn and intercept R-312 GWZ inbound to position LIBAS (N09°31\'00 E038°11\'00 on Radial/DME 305/42 GWZ VOR) descend and maintain FL135. From LIBAS proceed direct to AWASH for RNAV approach RWY 07R/L Addis Ababa (HAAB). Or Direct ADS VOR and commence approach to RWY 25L/R Addis Ababa (HAAB).'
};
function expandableProcedure(data,empty){
  const entries=Object.entries(data);
  if(!entries.length)return `<p>${escHTML(empty)}</p>`;
  return `<div class="proc-expand-controls"><button type="button" data-proc-expand="all">Expand all</button><button type="button" data-proc-expand="none">Collapse all</button></div>`+entries.map(([name,body])=>`<details class="proc-item"><summary>${escHTML(name)}</summary><pre>${escHTML(body)}</pre></details>`).join('');
}
function procedureModal(x,kind){
  const title=kind==='sid'?'Addis SID':'Addis FIR Escape Routes';
  const isAddis=x.icao==='HAAB';
  const isDomestic=x.group==='Domestic Briefing';
  const exitPoint=x.exit||x.info?.EXIT||x.info?.DEP||'';
  const value=kind==='sid'?(x.sids||x.info?.SID||(isDomestic?domesticSection(x.domesticSource,'routes'):'No SID details were provided in the source briefing.')):(x.escape||(isDomestic?domesticSection(x.domesticSource,'escape'):x.exit?`Identified departure/flight-plan exit point: ${x.exit}.\n\nThe supplied airport briefing does not contain a complete depressurization escape-route procedure for this destination. The exit point alone is not sufficient to construct a safe route. Use current approved company escape-route documentation and charts.`:'No exit point or complete escape-route procedure is present in the supplied airport records. Do not infer a route.'));
  const old=document.querySelector('.proc-overlay');if(old)old.remove();
  const overlay=document.createElement('div');overlay.className='proc-overlay';
  const content=isAddis?expandableProcedure(kind==='sid'?ADDIS_SIDS:ADDIS_ESCAPE,'No supplied Addis procedure entries are available.'):`<pre>${escHTML(value)}</pre>`;
  overlay.innerHTML=`<div class="proc-modal" role="dialog" aria-modal="true" aria-label="${title}"><div class="proc-head"><div><div class="sm">${escHTML(x.code||'ADDIS')} · ${escHTML(x.icao||'HAAB')}</div><h2>${title}</h2></div><button class="ib proc-close" aria-label="Close">×</button></div><div class="proc-body">${content}${kind==='escape'&&x.escape_source?`<p class="sm">Source: ${escHTML(x.escape_source)}.</p>`:''}<p class="sm">Operational reference only. These supplied procedures are not independently verified or a substitute for current approved company documentation, AIP charts and NOTAMs. Confirm all details before operational use.</p></div></div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('.proc-close').onclick=()=>overlay.remove();
  overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
  overlay.querySelectorAll('[data-proc-expand]').forEach(b=>b.onclick=()=>overlay.querySelectorAll('.proc-item').forEach(d=>d.open=b.dataset.procExpand==='all'));
}
/* Expandable crew-reference reading view. Source wording is retained verbatim. */
function crewReferenceMarkup(raw,group){
  const root=document.createElement('div');root.innerHTML=raw||'';
  const body=root.querySelector('.briefing-document-body')||root;
  const nodes=[...body.children];
  const memory=group==='737 NNC Memory Items';
  const isHeading=n=>{
    if(!n||!['H2','H3'].includes(n.tagName))return false;
    const t=n.textContent.trim();
    if(/^\d{4}$/.test(t))return false;
    return true;
  };
  const isMemoryHeading=n=>memory&&n.tagName==='P'&&n.querySelector('strong')&&n.textContent.trim().length<100&&[...n.childNodes].every(c=>c.nodeType===3?!c.textContent.trim():c.nodeType===1&&['STRONG','B','BR'].includes(c.tagName));
  const out=document.createElement('div');out.className='crew-accordion-list';
  let current=null,opened=0;
  const begin=(heading)=>{
    current=document.createElement('details');current.className='crew-accordion';
    const summary=document.createElement('summary');summary.textContent=heading.textContent.trim();
    current.appendChild(summary);out.appendChild(current);opened++;
  };
  nodes.forEach(n=>{
    if(isHeading(n)||isMemoryHeading(n)){
      begin(n);
    }else if(current){current.appendChild(n.cloneNode(true));}
    else {out.appendChild(n.cloneNode(true));}
  });
  if(!opened){nodes.forEach(n=>out.appendChild(n.cloneNode(true)));}
  const shell=document.createElement('div');shell.className='crew-reference-shell';
  const controls=document.createElement('div');controls.className='crew-expand-controls';
  controls.innerHTML='<button type="button" data-expand="all">Expand all</button><button type="button" data-expand="none">Collapse all</button>';
  shell.appendChild(controls);shell.appendChild(out);
  return shell.innerHTML;
}
function bindCrewExpand(root){
  root.querySelectorAll('[data-expand]').forEach(b=>b.onclick=()=>root.querySelectorAll('details').forEach(d=>d.open=b.dataset.expand==='all'));
}
function fcomMarkup(){
  const wrap=document.createElement('div');wrap.className='fcom-reference-shell';
  const controls=document.createElement('div');controls.className='crew-expand-controls';
  controls.innerHTML='<button type="button" data-expand="all">Expand all</button><button type="button" data-expand="none">Collapse all</button>';
  wrap.appendChild(controls);
  const content=document.createElement('div');content.className='fcom-source-content';content.innerHTML=window.FCOM_BULLETINS_HTML||'<p>FCOM bulletin summary is unavailable offline. Reopen while connected to load it.</p>';
  wrap.appendChild(content);
  const note=document.createElement('section');note.className='w fcom-note-attachment';note.innerHTML='<h3>📖 737 Bulletin · NOV 2026</h3><p><strong>737 25-02 R2 — APU Insufficient Bleed Air on Ground</strong></p><p class="sm">Apple Notes image preview supplied. This is a screenshot reference, not the complete three-page source bulletin.</p><a href="./attachments/fcom/737-25-02-r2-nov-2026-note-preview.png" target="_blank" rel="noopener">Open image</a> · <a href="./attachments/fcom/737-25-02-r2-nov-2026-note-preview.png" download="737-25-02-R2-NOV-2026-note-preview.png">Download image</a><img src="./attachments/fcom/737-25-02-r2-nov-2026-note-preview.png" alt="Apple Notes preview of Boeing 737 bulletin 737 25-02 R2, November 2026" loading="lazy" style="display:block;width:100%;height:auto;border-radius:12px;margin-top:12px">';
  wrap.appendChild(note);return wrap;
}
/* airport */
function steps(x,k,list){
  let out='';list.forEach((s,si)=>{
    const g=`${x.id}|${k}|${si}`,t=document.createElement('div');t.innerHTML=s.h;let n=0,cards='';
    [...t.children].forEach(c=>{
      if(c.tagName==='UL')[...c.children].forEach(li=>{n++;const key=g+'|'+n;cards+=`<div class="step ${k} ${chk[key]?'done':''}" data-g="${g}" data-k="${key}"><button class="ck" aria-label="Done">✓</button><div class="sb"><div class="lab"><span class="chip ${k}">${k==='in'?`${x.code}-ADD`:`ADD-${x.code}`}</span>${String(n).padStart(2,'0')}</div>${li.innerHTML}</div></div>`});
      else if(c.textContent.trim()||c.querySelector('img,a'))cards+=`<div class="w doc" style="margin-bottom:10px">${c.outerHTML}</div>`});
    out+=`<div class="sec ${k}" data-g="${g}"><i></i>${s.t||'Route'}<b></b></div>${cards}`});
  return out||`<p class="empty">No ${k==='in'?`${x.code}-ADD`:`ADD-${x.code}`} routes in this briefing.</p>`}
function sync(root){const gs={};root.querySelectorAll('.step').forEach(e=>{(gs[e.dataset.g]=gs[e.dataset.g]||[]).push(e);e.classList.remove('next')});
  Object.entries(gs).forEach(([g,a])=>{const f=a.find(e=>!e.classList.contains('done'));if(f)f.classList.add('next');const s=root.querySelector(`.sec[data-g="${g}"] b`);if(s)s.textContent=a.filter(e=>e.classList.contains('done')).length+' / '+a.length})}
function airport(x){
  const i=x.info||{},v=k=>(i[k]||'').trim(),airportData=Object.entries(i).filter(([k,value])=>k!=='RW'&&String(value||'').trim()),ap=!!x.icao,rw=Array.isArray(x.runwayEnds)?x.runwayEnds:[];
  if(x.id==='add'){x.out=(x.out||[]).filter(r=>!(/\bADD\s*[-–]\s*HAAB\b|\bHAAB\s*[-–]\s*ADD\b/i.test((r.t||'')+' '+(r.h||''))));x.inb=(x.inb||[]).filter(r=>!(/\bADD\s*[-–]\s*HAAB\b|\bHAAB\s*[-–]\s*ADD\b/i.test((r.t||'')+' '+(r.h||''))));}
  const tabs=[['ov','Overview'],...(x.out&&x.out.length?[[ 'out',`ADD-${x.code}`,x.out.length]]:[]),...(x.inb&&x.inb.length?[[ 'in',`${x.code}-ADD`,x.inb.length]]:[])];
  view.innerHTML=`<div class="col"><div class="bar"><a class="ib" href="#" aria-label="Back">‹</a><div>${ap?`<button class="ib pin ${pins.includes(x.id)?'on':''}" aria-label="Pin">★</button>`:''}</div></div>
  <h1 class="t">${x.flag||''}${x.id==='fcom-bulletins'?'📖 ':''}${x.code||''}<br>Briefing</h1><p class="sub">${x.subtitle||''} <span class="chip" style="background:var(--text);color:var(--bg)">${utcLbl(x.tz)}</span>${x.status?` · <span class="chip">${x.status}</span>`:''}</p>
  ${ap?`<div class="tabs">${tabs.map(t=>`<button data-t="${t[0]}" class="${tab===t[0]?'on':''}">${t[1]}${t[2]?`<i class="${t[0]}">${t[2]}</i>`:''}</button>`).join('')}<span class="d">${new Date().toUTCString().slice(0,11)}</span></div>`:''}<div id="tb"></div></div>`;
  const p=view.querySelector('.pin');if(p)p.onclick=()=>{pins=pins.includes(x.id)?pins.filter(a=>a!==x.id):[...pins,x.id];sv('pins',pins);p.classList.toggle('on')};
  const tb=$('#tb');
  function draw(){onWx=null;
    if(!ap){if(x.id==='fcom-bulletins'){const f=fcomMarkup();tb.innerHTML='';tb.appendChild(f);bindCrewExpand(tb);return;}if(x.id==='addis-fir-escape-routes-from-exit-points'||x.id==='addis-sid-from-the-exit-point'){const isSid=x.id==='addis-sid-from-the-exit-point';tb.innerHTML=`<div class="w proc-library"><h3>${isSid?'Addis SID from the exit point':'Addis FIR Escape Routes from exit points'}</h3>${expandableProcedure(isSid?ADDIS_SIDS:ADDIS_ESCAPE,'No supplied Addis procedure entries are available.')}</div>`;tb.querySelectorAll('[data-proc-expand]').forEach(b=>b.onclick=()=>tb.querySelectorAll('.proc-item').forEach(d=>d.open=b.dataset.procExpand==='all'));return;}const html=crewReferenceMarkup(x.html,x.group);tb.innerHTML=`<div class="w doc crew-reference-document">${html}</div>`;bindCrewExpand(tb);return;}
    if(tab==='ov'){
      const rt=['SID','DEP','EXIT'].filter(k=>v(k)&&!(k==='DEP'&&v('DEP')===v('EXIT')));
      tb.innerHTML=`<div class="grid g2">${wxWidget(x.icao,'span')}
      ${x.tz?`<div class="w"><h4>Local time</h4><div style="display:flex;gap:24px"><div><div class="big" data-tz="${x.tz}"></div><div class="sm">Local · ${utcLbl(x.tz)}</div></div><div><div class="big" data-tz="UTC"></div><div class="sm">UTC</div></div></div></div>`:''}
      ${x.runwayPairs?.length?`<div class="w span"><h4>Runways</h4><div class="runway-pills">${x.runwayPairs.map(pair=>`<span class="chip">${safe(pair)}</span>`).join('')}</div><p class="sm runway-source">${safe(x.runwaySource||'Runway reference')} </p>${x.runwayNote?`<p class="sm wx-note warn">${safe(x.runwayNote)}</p>`:''}</div>`:''}
      ${x.icao==='HAAB'?`<div class="w span clearance-card is-unavailable" id="clearance-delivery"><div class="clearance-head"><div><div class="sm">ADDIS CLEARANCE DELIVERY</div><h3>Frequency 123.7 MHz</h3></div><span class="clearance-indicator" aria-hidden="true"></span></div><div class="clearance-status" id="clearance-status" aria-live="polite">Checking UTC time…</div><div class="sm" id="clearance-time">Availability schedule: 0500–0800 · 1130–1330 · 1900–2200 UTC</div></div>`:''}
      ${x.group==='Domestic Briefing'?'':`<div class="w"><h4>Airport</h4><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="chip" style="background:var(--text);color:var(--bg)">CAT ${x.cat||'—'}</span>${v('TL')?`<span class="chip">TL ${v('TL')}</span>`:''}${v('ELEV')?`<span class="chip">ELEV ${v('ELEV')}</span>`:''}</div><div class="sm" style="margin-top:8px">${x.icao}${v('OPS')?' · '+v('OPS'):''}</div></div>`}
      ${rw.length?`<div class="w" id="xw"><h4>Wind components<select>${rw.map(r=>`<option value="${r}">RWY ${r}</option>`).join('')}</select></h4><div class="big" id="xw1">—</div><div class="sm" id="xw2">Waiting for weather…</div></div>`:''}
      ${rt.length?`<div class="w" style="background:var(--gout)"><h4>↗ Addis departure · exit point</h4><div class="route">${rt.map(k=>`<div><small>${k}</small><span ${k==='EXIT'?'style="font-size:22px"':''}>${v(k)}</span></div>`).join('<span class="a">→</span>')}</div></div>`:''}
      <div class="w span"><h4>Operational procedures</h4><div class="action-row"><button class="action-btn" data-proc="sid">View SIDs / departures ↗</button><button class="action-btn" data-proc="escape">View escape routes ↗</button></div></div></div>
      ${x.group==='Domestic Briefing'?domesticBriefingPanel(x):(airportData.length?`<div class="sec"><i style="background:var(--muted)"></i>Airport data</div><div class="w"><div class="kv">${airportData.map(([k,a])=>`<div><span>${k}</span><b>${a}</b></div>`).join('')}</div></div>`:'')}
      ${x.notes.trim()?`<div class="sec"><i style="background:var(--muted)"></i>Notes</div><div class="w doc">${archiveBriefingNotes(x.notes)}</div>`:''}
      `;
      bindWx(tb);clk();if(x.icao==='HAAB')updateClearanceDelivery();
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
