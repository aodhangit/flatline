/* Flatline's status rules. The site and the weekly job both use this file, so they can't disagree. */
(function(){
const {NOTES,SET_ASIDE}=typeof module!=='undefined'&&module.exports?require('./notes.js'):globalThis.Notes;
const GRACE=30,DARK=180,DAY=864e5;
/* A partial catalog would give wrong counts, so anything below 80% of the usual size is treated as a failed download. */
const enough=(n,usual)=>n>=usual*.8;
const strip=s=>(s||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>s.toLowerCase().replace(/^dqs\s+/,'').replace(/\(archived\)/,'').replace(/[^a-z0-9]/g,'');
/* Schedule text -> days. 0 = CDC says finished, null = no regular schedule. */
function period(f){const s=f.toLowerCase();if(/archiv|no longer|never|not updated|^none/.test(s))return 0;
 const m=s.match(/r\/p(\d+)([dwmy])/);if(m)return m[1]*{d:1,w:7,m:31,y:365}[m[2]];
 if(/dail|weekday/.test(s))return 1;if(/biweek/.test(s))return 14;if(/four weeks/.test(s))return 28;if(/week/.test(s))return 7;
 if(/quarter/.test(s))return 93;if(/month/.test(s))return 31;if(/annual|year/.test(s))return 365;return null}
function topic(n,c){const s=(n+' '+c).toLowerCase();
 if(/administrative|url mapping|relief fund|claims reimb|unaccompanied/.test(s))return'Relief funds & admin';
 if(/vaccin|immuniz|antibody/.test(s))return'Vaccines';
 if(/overdose|suicide|\bmental|anxiety|injur|violence|drug use|social connection|selected substances/.test(s))return'Mental health, overdose & injury';
 if(/pollen|pm2|ozone/.test(s))return'Air quality & pollen';
 if(/beam|serotype|botulism|outbreak reporting|select enteric/.test(s))return'Food & waterborne illness';
 if(/covid|respiratory|influenza|rsv|sars|nssp|wastewater|resp-|epidemic|seropreval/.test(s))return'Respiratory viruses & wastewater';
 if(/death|birth|mortality|vital|infant/.test(s))return'Births & deaths';
 return'Chronic illness & health surveys'}
/* CDC's "Last Updated" label is the later of two dates: when the data changed, and when the page's details were edited.
   Used only to show that label, never for a status. */
const label=r=>[r.metadata_updated_at||r.updatedAt,r.data_updated_at].map(d=>d.slice(0,10)).sort().pop();
const judge=(a,now)=>{a.age=Math.max(0,Math.floor((now-Date.parse(a.d))/DAY));a.over=a.age-a.p-GRACE;a.s=a.over<=0?'ok':a.over>DARK?'dark':'late';return a};

/* A description closes a dataset only if CDC's exact words are saved in notes.js and are still there. Similar wording
   can be about something else, such as an older system, so it is only marked (u) as not reviewed. */
const saysEnded=a=>{const n=NOTES[a.id];return!!(n&&n.where==='description'&&n.words.every(w=>a.t.includes(w)))};
const ENDING=/no longer (be |being )?updated|(is|was|are|were) archived|archived on|discontinued|no new data/i;
/* An approved closing note counts only if no data arrived after the end date it gives. */
const ended=(id,d)=>{const n=NOTES[id];return!!(n&&n.closes&&d<=(n.through||n.end))};
/* The author decided this dataset covers a finished period. It counts only while CDC's title still says so. */
const finished=a=>{const n=NOTES[a.id];return!!(n&&n.finished&&n.words.every(w=>a.n.includes(w)))};

function build(results,now){const newest={};
 const all=results.filter(x=>x.resource.data_updated_at).map(x=>{const r=x.resource,m=x.classification.domain_metadata||[],g=k=>((m.find(a=>a.key===k)||{}).value||'').trim();
  return{id:r.id,n:strip(r.name).replace(/,(?=[A-Z])/g,', '),f:g('Common-Core_Update-Frequency')||g('Common-Core-3_Update-Frequency')||g('Data-Quality_Update-Frequency'),d:r.data_updated_at.slice(0,10),m:label(r),v:r.page_views?.page_views_last_month||0,c:x.classification.domain_category||'',t:strip(r.description)}});
 all.forEach(a=>{const k=norm(a.n);if(!newest[k]||a.d>newest[k].d)newest[k]=a});
 return all.map(a=>{a.p=a.f?period(a.f):null;if(a.p===null)return{id:a.id,n:a.n,d:a.d,m:a.m,v:a.v,s:'none'};a.topic=topic(a.n,a.c);judge(a,now);
  const T=(SET_ASIDE[a.id]||[]).reduce((t,w)=>t.replace(w,''),a.n+' '+a.t).replace(/archived data (are|is) (available )?here/ig,''),nw=newest[norm(a.n)];
  const yr=[...a.n.matchAll(/\b((?:19|20)\d\d)\s*[-–─]\s*((?:19|20)\d\d)\b/g)].pop()||a.n.match(/()\b\w+ (20\d\d)\s*$/);
  const close=(w,r)=>{a.s='closed';a.w=w;a.r=r};
  if(a.p===0||/archived?\b/i.test(a.n))close('CDC marks this dataset as finished.');
  else if(ended(a.id,a.d))close("CDC says on the dataset's page that it is no longer updated.");
  else if(finished(a))close('It covers a fixed period that has passed.');
  else if(a.s==='ok');
  else if(nw!==a)close('A newer version with the same name exists.',nw.id);
  else if(saysEnded(a))close('CDC says in the description that it ended.');
  else if(yr&&+yr[2]<new Date(now).getUTCFullYear())close('It covers a fixed period that has passed.');
  if(a.s!=='closed'&&a.s!=='ok'&&ENDING.test(T))a.u=1;
  a.t=a.t.slice(0,600);return a})}
const Rules={GRACE,DARK,enough,strip,period,topic,judge,ended,build};
if(typeof module!=='undefined'&&module.exports)module.exports=Rules;else globalThis.Rules=Rules;
})();
