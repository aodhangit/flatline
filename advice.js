/* The words Flatline uses about a dataset: is it still updated, when did it last change, what is the newest date
   inside it, and what to do next. Also the note for a paper and the copied summary. Statuses come from rules.js. */
(function(){
const node=typeof module!=='undefined'&&module.exports;
const {NOTES,UNRATED}=node?require('./notes.js'):globalThis.Notes,DATES=node?require('./dates.js'):globalThis.DATES;
const Checker=node?require('./checker.js'):globalThis.Checker;
/* Replacements the author has confirmed by hand: old ID -> new ID. None yet. Candidates are in review.md. */
const CONFIRMED={};
const fmt=o=>d=>new Date(d).toLocaleDateString('en-US',{year:'numeric',day:'numeric',timeZone:'UTC',...o}),date=fmt({month:'short'}),full=fmt({month:'long'});
const num=n=>Number(n).toLocaleString('en-US'),days=n=>num(n)+(n===1?' day':' days');
const span=d=>d<60?days(d):d<730?Math.round(d/30.4)+' months':(d/365).toFixed(1).replace('.0','')+' years';
const every=p=>({0:'Finished',1:'Daily',7:'Weekly',14:'Every 2 weeks',28:'Every 4 weeks',31:'Monthly',62:'Every 2 months',93:'Quarterly',186:'Twice a year',365:'Yearly',730:'Every 2 years',1460:'Every 4 years'})[p]||'Every '+p+' days';
const pace=a=>every(a.p).toLowerCase(),url=id=>'https://data.cdc.gov/d/'+id;
const LABEL={dark:'Stalled',late:'Overdue',ok:'Current',closed:'Closed',none:'No schedule',missing:'Not found'};
const endDate=(e,f=date)=>e.length>7?f(e):new Date(e+'-01').toLocaleDateString('en-US',{year:'numeric',month:'long',timeZone:'UTC'});

/* The newest date inside the table. later: the data changed on or after the day it was read, so there may be newer rows. */
function inside(a,f=date){const e=DATES.in[a.id];if(!e)return null;const[v,col,read,label]=e;return{year:+v.slice(0,4),read,title:col==='name',kind:label?'period':v.length>4?'date':'year',show:label||(v.length>4?f(v):v),later:a.d>=read}}
const newest=(a,f)=>{const i=inside(a,f);return i?i.show+(i.later?' or later':'')+(i.title?' (from its title)':''):''};

/* c: on = day the catalog was read, cards = day CDC's pages were checked for closing notes, flagged = IDs with a note nobody has reviewed, cat = every dataset by ID */
const why=(a,c)=>NOTES[a.id]?.closes?`CDC's page says updates ended ${endDate(NOTES[a.id].end)}, but the data changed after that date, so it is not marked Closed.`
 :c.flagged?.includes(a.id)?"CDC's page has a new note that Flatline's author has not reviewed yet."
 :a.u?"CDC's description mentions an archive or an ending. Nobody has reviewed yet whether that means this dataset."
 :`An automated check of CDC's listing and page on ${date(c.cards)} found no closing note.`;
const ageOf=(a,c)=>Math.max(0,Math.floor((Date.parse(c.on)-Date.parse(a.d))/864e5));
const HEAD={ok:'Yes',late:'It is late',dark:'Probably not',closed:'No',none:"We can't tell"};
function updated(a,c){const s=a.s;return HEAD[s]+'. '+(s==='ok'?`The data changed within the time its schedule allows (${pace(a)}).`
 :s==='late'?`Its schedule is ${pace(a)}, and it is ${span(a.over)} past the limit. Some seasonal datasets pause between seasons.`
 :s==='dark'?`Its schedule is ${pace(a)}, but the data has not changed for ${span(a.age)}. ${why(a,c)}`
 :s==='closed'?a.w:(UNRATED[a.id]||'CDC lists no update schedule for it, so there is no date to hold it to.')+(ageOf(a,c)<7?' Its data changed in the past week.':` Its data last changed ${span(ageOf(a,c))} ago.`))}

const old=(a,c)=>{const i=inside(a);return!!i&&!i.later&&i.year<=+c.on.slice(0,4)-2||!!i&&i.year<=+c.on.slice(0,4)-3};
const through=a=>{const i=inside(a);return i?`State in your text that the newest data is from ${newest(a)}.`:'Open the table, find its last date and state it in your text.'};
/* What to do next, most useful first. A replacement is suggested only if the author confirmed it. */
function steps(a,c){const s=a.s,out=[],r=CONFIRMED[a.id];
 if(r)out.push(`Use the replacement instead: ${c.cat?.get(r)?.n||r} (${r}).`);
 if(s==='ok')out.push(old(a,c)?`${through(a)} The table changed recently, but its numbers are older.`:inside(a)?'You can cite it as up to date. Give the date you accessed it.':'Check the last date in the table before you call the numbers current.','Check it again just before you submit or publish.');
 if(s==='late')out.push("Look for a notice about a delay on CDC's page.",through(a),"Don't call the numbers current.");
 if(s==='dark')out.push("Look for a closing note or a newer dataset on CDC's page.",through(a),'It can still be right for a past period. For current numbers, find another source.');
 if(s==='closed'){const b=!r&&a.r&&c.cat?.get(a.r);out.push('Use it only for the period it covers.',through(a));
  if(b)out.push(`CDC has another dataset with the same name and newer data (${b.id}), ${b.s==='closed'?'but that one is closed too':b.s==='none'?'which has no update schedule':'which is '+LABEL[b.s].toLowerCase()}. Check that it covers what you need before you switch.`)}
 if(s==='none')out.push(through(a),"Look on CDC's page for how often it is updated, and whether there is a newer release.",...(ageOf(a,c)>730?["Don't call the numbers current unless CDC's page says this is the latest release."]:[]));
 return out}
/* The same advice in one line, for lists. */
function next(a,c){const r=CONFIRMED[a.id];if(r)return`Use the confirmed replacement, ${r}.`;
 return a.s==='ok'?old(a,c)?`State that the newest data is from ${newest(a)}.`:inside(a)?'Cite it as up to date, and check again before you publish.':'Check the last date in the table before you call it current.'
 :a.s==='late'?"Look for a delay notice on CDC's page, and state where the data ends."
 :a.s==='dark'?"Look for a closing note or newer dataset on CDC's page, and state where the data ends."
 :a.s==='closed'?'Use it only for the period it covers, and state where the data ends.'
 :a.s==='missing'?"Open its link. CDC may have removed it or made it private, or it may be a chart, a map or a wrong ID."
 :ageOf(a,c)>730?`Unchanged for ${span(ageOf(a,c))}. State where the data ends, and look on CDC's page for a newer release.`:"State where the data ends, and look on CDC's page for how often it is updated."}

/* No agency is named: some datasets on data.cdc.gov come from other parts of HHS. */
const cite=(a,today)=>`${a.n}. data.cdc.gov. ${url(a.id)}. Data last changed ${date(a.d)}. Accessed ${date(today)}.`;
/* A dated statement for a paper. Every clause comes from the catalog, CDC's own words or a dated check. */
function paper(a,c,today){const i=inside(a,full),n=NOTES[a.id],on='As of '+full(c.on)+', ';let t=`The data in “${a.n}” (data.cdc.gov, ${a.id}) last changed on ${full(a.d)}.`;
 if(i&&!i.title)t+=` The newest ${i.kind} in the table was ${i.show} when it was read on ${full(i.read)}.`;
 t+=' '+(a.s==='ok'?`${on}it was within its published update schedule (${pace(a)}).`
 :a.s==='late'?`${on}it was more than 30 days past its published update schedule (${pace(a)}).`
 :a.s==='dark'?`${on}it was more than 210 days past its published update schedule (${pace(a)}). `+(n?.closes?`CDC's page says updates ended ${endDate(n.end,full)}, although the data changed after that date.`:c.flagged?.includes(a.id)||a.u?"CDC's listing has wording that may refer to an ending, which has not been reviewed.":`An automated check on ${full(c.cards)} found no closing note from CDC.`)
 :a.s==='closed'?n&&n.where!=='title'?`CDC's ${n.where==='description'?'description':n.where==='Featured Content card'?'dataset page':n.where} says: ${n.words.map(w=>`“${w}”`).join(' and ')}.`.replace(/\.”\.$/,'.”'):a.r?`${on}CDC also listed a dataset with the same name and newer data (${a.r}).`:/fixed period/.test(a.w)?`Its title gives a fixed period that has passed.`:`${on}CDC marked it as archived or finished.`
 :`CDC lists no regular update schedule for it, so whether it is up to date could not be determined.`);
 return t+'\n\n'+cite(a,today)}

const ABOUT="This checks the datasets, not the report's claims. An older dataset can still be right for a past period. References without a data.cdc.gov link or ID were not checked.";
/* A whole pasted report as plain text. l: datasets in list order, with {id, s:'missing'} for unknown IDs. */
function report(l,unread,refs,c,extra=[]){const o=[`CDC datasets checked with Flatline, ${full(c.on)}`,Checker.summary(l,unread.length),''];
 for(const a of l)o.push(`${LABEL[a.s].toUpperCase()}: ${a.n||a.id}${a.slug?` (linked as “${a.slug}”)`:''}`,...(a.s==='missing'?[]:[`  Data last changed: ${date(a.d)}. Newest date inside: ${newest(a)||'not known'}.`]),`  Next: ${next(a,c)}`,'  '+url(a.id),'');
 if(extra.length)o.push('ALSO NAMED IN THE TEXT, WITHOUT A LINK',...extra.map(a=>`  ${LABEL[a.s]}: ${a.n}. Data last changed ${date(a.d)}. ${url(a.id)}`),'');
 if(unread.length)o.push('LINKS THAT COULD NOT BE READ',...unread.map(u=>'  '+u),'');
 if(refs.length)o.push('REFERENCES NOT CHECKED (no data.cdc.gov link or ID)',...refs.map(r=>'  '+r.text+(r.match?` [title matches ${r.match}]`:'')),'');
 return o.join('\n')+'\n'+ABOUT}
const Advice={CONFIRMED,LABEL,ABOUT,date,full,num,days,span,every,endDate,inside,newest,updated,steps,next,cite,paper,report,url};
if(node)module.exports=Advice;else globalThis.Advice=Advice;
})();
