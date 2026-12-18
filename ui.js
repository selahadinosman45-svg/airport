/* Non-invasive interaction layer. Does not touch app.js logic. */
(()=>{const $=s=>document.querySelector(s),d=document,root=d.documentElement;
const mk=(t,a,p)=>{const e=d.createElement(t);Object.assign(e,a);(p||d.body).appendChild(e);return e};
const prog=mk('div',{id:'prog'}),top=mk('button',{id:'top',className:'ib',type:'button',textContent:'↑',ariaLabel:'Back to top'}),scrim=mk('div',{className:'scrim'});
const hdr=$('header'),th=$('#theme'),q=$('#q');
/* Zulu clock */
if(hdr&&th){const z=d.createElement('span');z.className='zulu';hdr.insertBefore(z,th);const tick=()=>{const n=new Date();z.textContent=String(n.getUTCHours()).padStart(2,'0')+':'+String(n.getUTCMinutes()).padStart(2,'0')+'Z'};tick();setInterval(tick,15000)}
/* scroll: progress bar, header shadow, back-to-top */
let tk=0;const onScroll=()=>{tk=0;const y=scrollY,h=root.scrollHeight-innerHeight;prog.style.transform='scaleX('+(h>0?Math.min(1,y/h):0)+')';hdr&&hdr.classList.toggle('scrolled',y>8);top.classList.toggle('show',y>600)};
addEventListener('scroll',()=>{tk||(tk=requestAnimationFrame(onScroll))},{passive:true});onScroll();
top.onclick=()=>scrollTo({top:0,behavior:'smooth'});
/* theme change fades colours smoothly */
th&&th.addEventListener('click',()=>{root.classList.add('theme-anim');setTimeout(()=>root.classList.remove('theme-anim'),600)},true);
/* mobile drawer: scrim closes it, picking an item closes it */
scrim.onclick=()=>d.body.classList.remove('open');
$('#list')&&$('#list').addEventListener('click',e=>{if(e.target.closest('a'))d.body.classList.remove('open')});
/* keyboard: "/" focuses search, Esc clears it */
addEventListener('keydown',e=>{const t=e.target,typing=/INPUT|TEXTAREA|SELECT/.test(t.tagName);
 if(e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey){e.preventDefault();q&&q.focus();q&&q.select()}
 else if(e.key==='Escape'&&t===q){if(q.value){q.value='';q.dispatchEvent(new Event('input',{bubbles:true}))}q.blur()}});
/* staggered entrance whenever the view re-renders */
const stagger=()=>{let i=0;d.querySelectorAll('#view>*,#tb>*,#view .grid>*').forEach(e=>{if(e.dataset.r)return;e.dataset.r=1;e.style.setProperty('--i',Math.min(i++,12));e.classList.add('rise')})};
let rq=0;const mo=new MutationObserver(()=>{rq||(rq=requestAnimationFrame(()=>{rq=0;stagger()}))});
const v=$('#view');v&&mo.observe(v,{childList:true,subtree:true});stagger();
/* keep the active airport visible in the sidebar and jump to the top on change */
addEventListener('hashchange',()=>setTimeout(()=>{const a=$('#list a.on');a&&a.scrollIntoView({block:'nearest',behavior:'smooth'});scrollTo({top:0,behavior:'smooth'})},60));
})();
