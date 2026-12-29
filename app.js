/* The page. Status rules live in rules.js, reading pasted text in checker.js, and the wording in advice.js. */
{
const $=i=>document.getElementById(i),{enough,judge,build,GRACE,DARK}=Rules,{LABEL,date,num,days,span,every,inside,newest,endDate,url}=Advice,{NOTES}=Notes;
const API='https://api.us.socrata.com/api/catalog/v1?domains=data.cdc.gov&only=dataset&limit=5000',KEY='flatline-v9',DAY=864e5;
const SITE='https://aodhangit.github.io/flatline/'; /* Copied links always open the public site. */
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const plural=(k,w)=>`${num(k)} ${w}${k===1?'':'s'}`,tag=s=>`<span class="tag ${s}">${LABEL[s]}</span>`,name=a=>`<a class="n" href="#${esc(a.id)}">${esc(a.n)}</a>`,out=(id,t)=>`<a href="${url(esc(id))}">${esc(t)}</a>`;
let all=[],cat=new Map(),total=0,source='wait',ctx={},asked=null,result=null,hits=[],shown=8,from=null;
const state={q:'',st:'',topic:'',sort:'views',max:25};

/* The backup copy in saved.js, rated as of the day it was saved. */
function savedCopy(){const now=Date.parse(SAVED.on);return SAVED.rows.map(([id,n,p,d,m,v,topic,s,w,r])=>{const a={id,n,p,d,m,v,topic};if(s==='none')return{id,n,d,m,v,s};judge(a,now);if(s==='closed')Object.assign(a,{s,w,r});return a})}

/* One dataset, answered in plain words. */
function evidence(a){const n=NOTES[a.id];if(a.s!=='closed'&&!(a.s==='dark'&&n?.closes))return'';if(!n)return'';
 return`<p class="q">CDC's words (${esc(n.where)}): ${n.words.map(w=>`“${esc(w)}”`).join(' … ')}${n.end?` End date: ${endDate(n.end)}.`:''}</p>`}
function bar(a){if(!a.p||a.s==='closed'||a.s==='none')return'';const lim=a.p+GRACE,seg=[['ok',Math.min(a.age,lim)],['late',Math.min(a.age,lim+DARK)-lim],['dark',a.age-lim-DARK]].filter(s=>s[1]>0);
 return a.s==='ok'?'':`<div class="bar" aria-hidden="true">${seg.map(([s,v])=>`<i class="${s}" style="flex:${v}"></i>`).join('')}</div><p class="q small">Allowed: ${days(lim)}, which is one update period plus ${days(GRACE)}.</p>`}
function card(a,h){const i=inside(a),said=Advice.updated(a,ctx),k=said.indexOf('. ')+1;
 return`<article class="card" data-card="${esc(a.id)}"><div>${tag(a.s)}</div><${h} tabindex="-1">${esc(a.n)}</${h}><dl class="ans">
 <div><dt>Is it still updated?</dt><dd><b>${esc(said.slice(0,k))}</b>${esc(said.slice(k))}${evidence(a)}</dd></div>
 <div><dt>When did the data last change?</dt><dd><b>${date(a.d)}</b>${a.age===undefined?'':`, ${days(a.age)} ago`}. ${a.m>a.d?`CDC's “Last updated” label says ${date(a.m)}, which can also mean the page was edited.`:''}${bar(a)}</dd></div>
 <div><dt>What is the newest date inside?</dt><dd>${i?`<b>${esc(i.show)}</b>${i.later?' or later':''}. ${i.title?'This is the year in its title.':`Read from the table on ${date(i.read)}.`}`:"<b>Not known.</b> Flatline found no date column it could read. Check the table on CDC's page."}</dd></div>
 <div><dt>What should I do next?</dt><dd><ol>${Advice.steps(a,ctx).map(s=>`<li>${esc(s).replace(/CDC&#39;s page/,out(a.id,"CDC's page"))}</li>`).join('')}</ol></dd></div></dl>
 <div class="acts"><button class="btn main" data-copy="paper">Copy note for my paper</button><button class="btn" data-copy="cite">Copy citation</button><button class="btn" data-copy="link">Copy link</button><a class="btn" href="${url(esc(a.id))}">Open on data.cdc.gov</a></div>
 <p class="cite">${esc(Advice.paper(a,ctx,today()))}</p></article>`}
const notFound=(id,slug)=>`<article class="card"><div>${tag('missing')}</div><h2 tabindex="-1">${esc(slug||id)}</h2><p style="margin-top:10px">The ID ${esc(id)} is not in ${source==='live'?"CDC's dataset catalog":`the saved copy of CDC's catalog from ${date(SAVED.on)}`}. CDC may have removed the dataset or made it private. It may also be a chart, a map or a page that points somewhere else, which Flatline does not cover, or the ID may be wrong. Open the link to see.</p><p style="margin-top:14px"><a class="btn" href="${url(esc(id))}">Open on data.cdc.gov</a></p></article>`;

/* Results. Pasted text is only read here in the page: it is never sent, stored or run, and always escaped before display. */
const item=a=>`<li>${tag(a.s)}<div>${a.s==='missing'?`<a class="n" href="#${esc(a.id)}">${esc(a.slug||a.id)}</a><small>${esc(a.id)} is not in CDC's public catalog.</small>`:`${name(a)}<small>Data last changed ${date(a.d)}. Newest date inside: ${esc(newest(a)||'not known')}.</small>`}<p class="nx">${esc(Advice.next(a,ctx))}</p><small class="u">${url(esc(a.id))}</small></div></li>`;
const list=l=>`<ul class="list">${l.map(item).join('')}</ul>`;
const unreadBox=l=>l.length?`<div class="box"><h3>${l.length===1?'This dataset link':'These dataset links'} could not be read</h3><p>Part of the address may be missing. Copy ${l.length===1?'it':'them'} again from the source.</p><ul>${l.map(u=>`<li>${esc(u.length>160?u.slice(0,160)+'…':u)}</li>`).join('')}</ul></div>`:'';
function refBox(l){if(!l.length)return'';const li=r=>`<li>${esc(r.text.length>300?r.text.slice(0,300)+'…':r.text)}${r.match&&cat.has(r.match)?`<br><b>Same title as a CDC dataset:</b> <a href="#${r.match}">${esc(cat.get(r.match).n)}</a> ${tag(cat.get(r.match).s)}`:''}</li>`,first=l.filter(r=>r.cdc||r.match),rest=l.filter(r=>!(r.cdc||r.match));
 return`<div class="box"><h3>${plural(l.length,'reference')} not checked</h3><p>${l.length===1?'It has':'They have'} no data.cdc.gov link or ID.${first.length?` ${first.length===l.length?(l.length===1?'It mentions':'All mention'):num(first.length)+(first.length===1?' mentions':' mention')} CDC. If one used a dataset, look for its link in the source.`:''}</p>${first.length?`<ul>${first.map(li).join('')}</ul>`:''}${rest.length?`<details${rest.length<4&&!first.length?' open':''}><summary>${first.length?`Show ${plural(rest.length,'other reference')}`:`Show ${rest.length===1?'it':'all '+rest.length}`}</summary><ul>${rest.map(li).join('')}</ul></details>`:''}</div>`}
const stale=()=>source==='saved'?`<p class="warn">CDC's catalog could not be reached, so these results use a saved copy from ${date(SAVED.on)}.</p>`:'';
const head=()=>`<p class="phead">Flatline, ${SITE}. Checked ${date(ctx.on)}. Independent project, not affiliated with CDC.</p>`;
function put(title,html='',sum=''){$('res').innerHTML=head()+`<h2 class="sum">${title}</h2>`+(html?stale():'')+html;$('said').textContent=sum||title}
/* Newest first, so of two datasets with the same title the newer one is matched. */
const names=()=>[...all].sort((a,b)=>a.d<b.d?1:-1).map(a=>[a.id,a.n]);
function check(t,again){asked=t;result=null;hits=[];if(!again)shown=8;const raw=t;t=t.trim();
 if(!t){asked=null;return put('Paste a link, a dataset ID or a report, or type a topic.')}
 const has=x=>cat.has(x),{ids,unread,general,slugs,words:other}=Checker.read(t,has),refs=Checker.unlinked(raw,has,names()),titles=Checker.titled(raw,names()),extra=titles.filter(id=>!ids.includes(id)&&!refs.some(r=>r.match===id));
 if(!ids.length&&!unread.length&&!refs.length&&titles.length){const l=titles.map(id=>cat.get(id));return put(l.length===1?'1 CDC dataset has this title.':`${l.length} CDC datasets have a title in your text.`,'<p class="about">Your text has no dataset link, so check that this is the one you mean.</p>'+(l.length===1?`<div style="margin-top:20px">${card(l[0],'h2')}</div>`:list(l)))}
 if(ids.length||unread.length||refs.length){const l=Checker.arrange(ids.map(id=>cat.get(id)||{id,s:'missing',slug:slugs[id]})),many=l.length>1,one=l.length===1&&!unread.length&&!refs.length&&!general;result={l,unread,refs,extra:extra.map(id=>cat.get(id))};
  return put(one?(l[0].s==='missing'?'No CDC dataset found.':'1 CDC dataset found.'):Checker.summary(l,unread.length),(many||other>12||refs.length?`<p class="about">${Advice.ABOUT}</p>`:'')
   +(one?'':`<div class="acts"><button class="btn main" data-copy="report">Copy summary</button><button class="btn" id="print">Print or save as PDF</button></div>`)
   +unreadBox(unread)+(general&&!ids.length||general>1&&t.length>400||general&&refs.length?`<div class="box"><h3>A link that names no dataset</h3><p>Your text mentions data.cdc.gov ${general===1?'once':general+' times'} without saying which dataset. Look for the dataset's own link, which ends with an ID such as unsk-b7fc.</p></div>`:'')+(many?list(l):l.map(a=>`<div style="margin-top:20px">${a.s==='missing'?notFound(a.id,a.slug):card(a,'h2')}</div>`).join(''))+(extra.length?`<div class="box"><h3>Also named in your text</h3><p>${extra.length===1?'This title appears':'These titles appear'} without a dataset link. Check that ${extra.length===1?'it is the one':'they are the ones'} you mean.</p>${list(result.extra)}</div>`:'')+refBox(refs))}
 if(general&&other>12)return put('Your text mentions data.cdc.gov, but no dataset.','<p class="about">Look for the dataset’s own link, which ends with an ID such as unsk-b7fc.</p>');
 /* A link with no dataset ID in it is not a topic. */
 const words=t.replace(/(https?:\/\/|www\.|data\.cdc\.gov)\S*/gi,' ');
 if(words!==t&&!words.trim())return put('No dataset ID in that link.',/data\.cdc\.gov/i.test(t)?'<p class="about">A dataset link ends with an ID, such as unsk-b7fc.</p>':'<p class="about">Flatline covers datasets on data.cdc.gov, not other websites. If the page names a dataset, look for its data.cdc.gov link.</p>');
 const w=Checker.terms(words);
 if(w.length>12)return put('No data.cdc.gov link or dataset ID found in that text.','<p class="about">To search by topic, use a few words.</p>');
 hits=Checker.search(w,all);
 /* Nothing by name: look in the descriptions, which the catalog gives for datasets with a schedule. */
 if(!hits.length||hits.part){const d=all.filter(a=>a.t&&w.every(x=>a.t.toLowerCase().includes(x.length>4?x.replace(/s$/,''):x))).sort(SORT.views);if(d.length){hits=d;hits.desc=true}}topics()}
function topics(){const k=hits.length;if(!k)return put('No matching dataset.','<p class="about">Try a shorter topic, or paste a link.</p>');
 put((hits.part?`No name matches all of that. ${plural(k,'dataset')} match${k===1?'es':''} part of it`:hits.desc?`No name matches. ${plural(k,'dataset')} mention${k===1?'s':''} it in the description`:plural(k,'matching dataset'))+(k>shown?`, ${shown} most viewed shown`:'')+'.',list(hits.slice(0,shown))+(k>shown?'<button class="btn" id="morehits" style="margin-top:16px">Show more</button>':''))}
function run(t){check(t);const r=$('res').getBoundingClientRect();if(r.top>innerHeight*.6||r.top<0)$('res').scrollIntoView({block:'start'})}

/* Datasets page. A name that starts like a formula gets a leading ' so spreadsheets treat it as text. */
const SORT={views:(a,b)=>b.v-a.v,over:(a,b)=>(b.s==='closed'?-1e9:b.over??-1e9)-(a.s==='closed'?-1e9:a.over??-1e9),recent:(a,b)=>a.d<b.d?1:a.d>b.d?-1:0,name:(a,b)=>a.n.localeCompare(b.n)};
const picked=()=>{const w=state.q.toLowerCase().trim().split(/\s+/).filter(Boolean);return all.filter(a=>(!state.st||a.s===state.st)&&(!state.topic||a.topic===state.topic)&&w.every(x=>(a.n+' '+a.id).toLowerCase().includes(x))).sort(SORT[state.sort])};
const cell=v=>{v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return/[",\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const sched=a=>a.s==='none'?'None listed':every(a.p);
const csv=l=>[['Dataset','Link','Schedule','Data last changed','Newest date inside','Status','Date checked'],...l.map(a=>[a.n,url(a.id),sched(a),a.d,newest(a,d=>d),LABEL[a.s],ctx.on])].map(r=>r.map(cell).join(',')+'\r\n').join('');
function rows(){const l=picked();for(const k of['q','st','topic','sort'])if($(k).value!==state[k])$(k).value=state[k];
 $('count').textContent=l.length?`Showing ${num(Math.min(state.max,l.length))} of ${plural(l.length,'dataset')}`:'No datasets match. Try a shorter search, or clear the filters.';
 $('clear').hidden=!(state.q||state.st||state.topic);$('csv').disabled=!l.length;$('more').hidden=l.length<=state.max;
 $('rows').innerHTML=l.slice(0,state.max).map(a=>`<tr><td>${name(a)}<small>${esc(a.topic||a.id)}</small></td><td data-l="Status">${tag(a.s)}</td><td data-l="Schedule">${sched(a)}</td><td data-l="Data last changed">${date(a.d)}</td><td data-l="Newest date inside">${esc(newest(a)||'Not known')}</td></tr>`).join('')}
function options(){const o=(l,t)=>`<option value="">${t}</option>`+l.map(([v,x])=>`<option value="${esc(v)}">${esc(x)}</option>`).join(''),n=s=>all.filter(a=>a.s===s).length;
 $('st').innerHTML=o(['dark','late','closed','none','ok'].map(s=>[s,`${LABEL[s]} (${num(n(s))})`]),'All statuses');$('topic').innerHTML=o([...new Set(all.map(a=>a.topic).filter(Boolean))].sort().map(t=>[t,t]),'All topics');
 $('scope').textContent=`All ${num(all.length)} datasets in CDC's catalog. Only the ${num(all.length-n('none'))} with a listed schedule or a closing mark have a topic and a status.`}

function findings(){const D=all.filter(a=>a.s==='dark'),R=all.filter(a=>['dark','late','ok'].includes(a.s)),now=Date.parse(ctx.on),recent=D.filter(a=>Date.parse(a.m)>now-120*DAY),closed=all.filter(a=>a.s==='closed').length,known=all.filter(a=>inside(a)).length;
 $('line').innerHTML=`<b>${D.length} of the ${R.length}</b> CDC datasets with an update schedule have stalled. <a href="#findings">See the findings</a>`;
 $('ftext').textContent=`${D.length} of ${R.length} datasets on data.cdc.gov with a regular schedule are stalled: more than 180 days past their limit, with no closing note found. ${D.filter(a=>a.d<'2025').length} of them last changed before 2025, and ${D.filter(a=>a.topic==='Vaccines').length} concern vaccination.`;
 $('lie').textContent=`The label at the top of CDC's page also changes when the page is edited. ${recent.length===D.length?'All '+D.length:recent.length+' of '+D.length} stalled datasets show a date from the past four months. Further down, CDC's page also lists “Data Last Updated”. That is the date Flatline uses.`;
 $('t1').innerHTML=[...D].sort(SORT.views).slice(0,8).map(a=>`<tr><td>${name(a)}</td><td data-l="CDC's “Last updated”">${date(a.m)}</td><td data-l="Data last changed"><b>${date(a.d)}</b></td></tr>`).join('');
 $('unsched').textContent=`${num(all.length-R.length-closed)} catalog datasets list no regular schedule and cannot be rated. Another ${closed} are closed.`;
 $('inside').textContent=`This is the latest date or year in a table's own date column. It is known for ${num(known)} of ${num(all.length)} datasets and was last read on ${date(DATES.on)}. If the data has changed since, the page says “or later”. The latest year can be only partly filled in.`}

const VIEWS=['check','datasets','findings','methods'],TITLE={check:'Flatline: Is your CDC data still up to date?',datasets:'Datasets',findings:'Findings',methods:'Methods'};let view='',spot=0;
function route(){const h=location.hash.slice(1).toLowerCase();if(h==='main'){$('main').focus();return}
 const id=/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(h)?h:'',v=id?'dataset':h==='browse'?'datasets':VIEWS.includes(h)?h:'check',was=view,back=(was==='dataset')&&from===v;
 if(was&&was!=='dataset'&&v==='dataset'){from=was;spot=scrollY}
 [...VIEWS,'dataset'].forEach(k=>{$('v-'+k).hidden=k!==v});document.querySelectorAll('nav .l').forEach(a=>{a.hash==='#'+(id?from||'datasets':v)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 if(id){const a=cat.get(id),slug=result?.l.find(x=>x.id===id)?.slug;$('ds').innerHTML=head()+`<a class="back" href="#${from==='check'&&asked!==null?'check':from&&from!=='check'?from:'check'}">${from==='check'&&asked!==null?'Back to your results':from==='datasets'?'Back to datasets':from==='findings'?'Back to findings':'Check another dataset'}</a>`+stale()+(a?card(a,'h1'):notFound(id,slug))}
 document.title=id?(cat.get(id)?.n||id)+' | Flatline':v==='check'?TITLE.check:TITLE[v]+' | Flatline';
 if(was&&(was!==v||id)){const last=back&&document.querySelector(`#v-${v} a.n[href="#${CSS.escape(route.id||'')}"]`);if(last){scrollTo(0,spot);last.focus({preventScroll:true})}else{scrollTo(0,0);$('v-'+v).querySelector('h1,h2')?.focus({preventScroll:true})}}
 view=v;route.id=id}
addEventListener('hashchange',route);
/* Collapsed references must not be missing from a printout. */
addEventListener('beforeprint',()=>document.querySelectorAll('details:not([open])').forEach(d=>{d.open=true;d.dataset.shut=1}));addEventListener('afterprint',()=>document.querySelectorAll('details[data-shut]').forEach(d=>{d.open=false;delete d.dataset.shut}));

async function copy(b,text){const say=b.dataset.say||(b.dataset.say=b.textContent);try{await navigator.clipboard.writeText(text);b.textContent='Copied';$('said').textContent='Copied';setTimeout(()=>{b.textContent=say},2500)}
 catch(e){/* No clipboard access: show the text, selected. */let p=b.parentElement.nextElementSibling;if(!p?.classList.contains('cite')){p=document.createElement('p');p.className='cite';b.parentElement.after(p)}p.textContent=text;getSelection().selectAllChildren(p);b.textContent='Select and copy the text below'}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
 if('eg'in D){$('chk').value=D.eg;run(D.eg)}
 else if(D.go){Object.assign(state,{q:'',topic:'',st:D.go,sort:'views',max:25});rows();location.hash='datasets'}
 else if(b.id==='print')print();
 else if(b.id==='morehits'){const k=shown;shown+=20;topics();$('res').querySelectorAll('a.n')[k]?.focus()}
 else if(D.copy==='report')copy(b,Advice.report(result.l,result.unread,result.refs,ctx,result.extra));
 else if(D.copy){const a=cat.get(b.closest('[data-card]').dataset.card);copy(b,D.copy==='link'?SITE+'#'+a.id:D.copy==='cite'?Advice.cite(a,today()):Advice.paper(a,ctx,today()))}});
$('run').addEventListener('click',()=>run($('chk').value));$('chk').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();run(e.target.value)}});
for(const k of['q','st','topic','sort'])$(k).addEventListener(k==='q'?'input':'change',e=>{state[k]=e.target.value;state.max=25;rows()});
$('more').addEventListener('click',()=>{const k=state.max;state.max+=100;rows();$('rows').querySelectorAll('a.n')[k]?.focus()});$('clear').addEventListener('click',()=>{Object.assign(state,{q:'',st:'',topic:'',max:25});rows();$('q').focus()});
$('csv').hidden=self!==top; /* The Claude app blocks downloads from a page shown inside it. */
$('csv').addEventListener('click',()=>{const u=URL.createObjectURL(new Blob(['\ufeff'+csv(picked())],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=`flatline-${ctx.on}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});

function show(l,at,src){all=l;source=src;cat=new Map(all.map(a=>[a.id,a]));const on=new Date(at).toISOString().slice(0,10);ctx={on,cards:SAVED.cards||SAVED.on,flagged:SAVED.flagged,cat};
 all.forEach(a=>{if(a.age===undefined)a.age=Math.max(0,Math.floor((at-Date.parse(a.d))/DAY))});
 $('asof').textContent=src==='live'?`CDC's catalog, read ${date(on)}`:src==='saved'?`Saved copy from ${date(on)}. CDC's catalog could not be reached.`:`Saved copy from ${date(on)}. Checking for newer…`;
 $('status').textContent=src==='live'?`Live data from CDC's catalog, checked ${new Date(at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}.`:$('asof').textContent;
 options();rows();findings();if(asked!==null)check(asked,true);if(route.id||!view)route()}
/* The saved copy shows at once, and the live catalog replaces it when it arrives. */
async function load(force){let c;try{c=JSON.parse(localStorage.getItem(KEY));if(!enough(c?.list?.length,SAVED.total))c=null}catch(e){}
 $('refresh').hidden=true;if(!force&&c&&Date.now()-c.at<36e5&&c.at<=Date.now())show(c.list,c.at,'live');
 else{show(savedCopy(),Date.parse(SAVED.on),'wait');
  try{const r=await fetch(API,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);const j=await r.json();if(!enough(j.results?.length,SAVED.total))throw Error('short');
   const at=Date.now(),l=build(j.results,at);l.forEach(a=>{if(a.t)a.t=a.t.slice(0,600)});try{localStorage.setItem(KEY,JSON.stringify({at,list:l}))}catch(e){}show(l,at,'live')}
  catch(e){show(savedCopy(),Date.parse(SAVED.on),'saved')}}
 $('refresh').hidden=false}
$('refresh').addEventListener('click',()=>load(true));
load();
}
