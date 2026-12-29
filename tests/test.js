/* Tests for the status rules and the weekly job. Run: node tests/test.js */
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const {period,build,enough}=require('../rules.js'),{NOTES,UNRATED,SET_ASIDE}=require('../notes.js'),W=require('../scripts/weekly.js');
const NOW=Date.parse('2026-12-23T12:00:00Z'),DAY=864e5,ago=n=>new Date(NOW-n*DAY).toISOString();
let n=0;const test=(name,f)=>{f();n++;console.log('ok  '+name)};
const item=(id,name,freq,age,description='')=>({resource:{id,name,description,data_updated_at:ago(age),metadata_updated_at:ago(1),page_views:{page_views_last_month:5}},classification:{domain_metadata:freq?[{key:'Common-Core_Update-Frequency',value:freq}]:[]}});
const status=(...a)=>build([item('aaaa-0001',...a)],NOW)[0].s;

test('schedule wording becomes days',()=>{for(const[t,d]of[['R/P1D',1],['R/P1W ',7],['Weekly (Tuesday)',7],['Biweekly',14],['Four Weeks',28],['Monthly',31],['R/P3M',93],['Annual (R/P1Y)',365],['R/P4Y',1460],['Archived',0],['No longer being updated',0],['irregular',null],['n/a',null]])assert.strictEqual(period(t),d,t)});
test('limits: one period + 30 days, then 180 more',()=>{for(const[age,s]of[[37,'ok'],[38,'late'],[217,'late'],[218,'dark']])assert.strictEqual(status('Weekly counts','Weekly',age),s,String(age))});
test('no schedule gets no rating',()=>assert.strictEqual(status('Some data','irregular',2000),'none'));
test('closed: marked finished, or says so in the description',()=>{assert.strictEqual(status('A','Archived',5),'closed');assert.strictEqual(status('Old counts - ARCHIVED','Weekly',900),'closed')});
/* gvsb-yw6g is about current data, but its description says an older system's data "are archived". It was once at risk of closing by mistake. */
const described=(id,text)=>build([item(id,'Hospital counts','Weekly',900,text)],NOW)[0],OLDER='Data from the earlier system are archived at health.data.gov.',ENDS='As of September 12, 2025, this dataset is archived, and no new data will be added.';
test('a description that mentions an archive does not close a dataset',()=>{for(const t of[OLDER,'This dataset is no longer updated.','Reporting was discontinued.']){const a=described('gvsb-yw6g',t);assert.deepStrictEqual([a.s,a.u],['dark',1],t)}});
test('a description closes only with the exact saved words, still in place',()=>{assert(!NOTES['gvsb-yw6g']);assert.strictEqual(described('2ew6-ywp6',ENDS).s,'closed');assert.strictEqual(described('2ew6-ywp6',OLDER).s,'dark');assert.strictEqual(described('gvsb-yw6g',ENDS).s,'dark')});
/* CDC's "Last Updated" label is the later of the page edit and the data change. */
test('CDC\'s label is the later of the two dates, and never changes a status',()=>{const at=(meta,d)=>{const x=item('8yup-c35n','Counts','Weekly',1);x.resource.metadata_updated_at=meta+'T06:00:00Z';x.resource.data_updated_at=d+'T06:00:00Z';const a=build([x],NOW)[0];return[a.m,a.d,a.s]};
 assert.deepStrictEqual(at('2026-09-10','2026-11-20'),['2026-11-20','2026-11-20','ok']);assert.deepStrictEqual(at('2026-12-14','2024-10-04'),['2026-12-14','2024-10-04','dark'])});
test('a link to an older archive is not a closing note',()=>assert.strictEqual(status('A','Weekly',900,'Archived data are here: https://example.org'),'dark'));
test('closed: a fixed period that has passed, but not while on time',()=>{assert.strictEqual(status('Deaths, 2014-2019','Monthly',900),'closed');assert.strictEqual(status('Deaths, 2015-2019','R/P4Y',900),'ok')});
test('closed: newer version with the same name',()=>{const r=build([item('aaaa-0001','Asthma rates','Yearly',900),item('bbbb-0002','DQS Asthma rates','Yearly',10)],NOW);assert.deepStrictEqual([r[0].s,r[0].r,r[1].s],['closed','bbbb-0002','ok'])});
test('closed: an approved note, but not if data arrived after its end date',()=>{const at=(id,d)=>{const x=item(id,'Doses','Daily',1);x.resource.data_updated_at=d+'T06:00:00Z';return build([x],NOW)[0].s};assert.strictEqual(at('unsk-b7fc','2023-05-12'),'closed');assert.strictEqual(at('unsk-b7fc','2023-05-13'),'dark');assert.strictEqual(at('unsk-b7fc','2026-12-23'),'ok');assert.strictEqual(at('hwk8-wu83','2023-10-14'),'closed');assert.strictEqual(at('hwk8-wu83','2023-10-15'),'dark')});
test('every note has words, a place and a real end date or none',()=>{for(const[id,n]of Object.entries(NOTES)){assert(/^\w{4}-\w{4}$/.test(id)&&n.words.length&&n.words.every(w=>w.trim())&&n.where,id);assert(n.end===null||/^\d{4}-\d\d(-\d\d)?$/.test(n.end)&&!isNaN(Date.parse(n.end)),id);if(n.closes)assert(/^\d{4}-\d\d-\d\d$/.test(n.end),id)}});
test('a partial catalog is refused',()=>{assert(!enough(400,1103));assert(!enough(undefined,1103));assert(enough(1000,1103))});

/* The weekly job, in a throwaway folder. */
const catalog=(k=100)=>{const results=Array.from({length:k},(_,i)=>item('d'+String(i).padStart(3,'0')+'-aaaa','Dataset '+i+'x',i%2?'Weekly':'',i));return{results,resultSetSize:k}};
const seed=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'flatline-'));fs.writeFileSync(path.join(d,'saved.js'),'var SAVED='+JSON.stringify({on:'2026-12-14',total:100,rows:catalog().results.map((x,i)=>[x.resource.id,'',null,'','',0,'',i%2?'ok':'none'])})+';\n');return d};
const go=(d,c,now=NOW)=>W.run(c,{from:d,out:d,now}),look=d=>fs.readdirSync(d,{recursive:true}).sort().map(f=>{const p=path.join(d,f);return fs.statSync(p).isFile()?[f,fs.readFileSync(p,'utf8')]:f});

test('a good run updates the backup and the history',()=>{const d=seed();go(d,catalog());const s=W.readSaved(path.join(d,'saved.js')),h=fs.readFileSync(path.join(d,'data/history.csv'),'utf8').trim().split('\n');assert.deepStrictEqual([s.on,s.total,s.rows.length,h.length],['2026-12-23',100,100,101]);assert.strictEqual(h[0],'date,id,status,data_last_changed');assert(h[2].startsWith('2026-12-23,d001-aaaa,current,'))});
test('same day twice: no repeats. Next week: added below',()=>{const d=seed();go(d,catalog());go(d,catalog());const f=path.join(d,'data/history.csv'),c=()=>fs.readFileSync(f,'utf8').trim().split('\n').length;assert.strictEqual(c(),101);go(d,catalog(),NOW+7*DAY);assert.strictEqual(c(),201)});
const bad={'far fewer datasets':()=>catalog(60),'cut-off download':()=>({...catalog(95),resultSetSize:100}),'not a catalog':()=>({error:'busy'}),'empty reply':()=>null,'no datasets':()=>({results:[],resultSetSize:0}),
 'schedules vanished':()=>{const c=catalog();c.results.forEach(r=>r.classification.domain_metadata=[]);return c},'dates vanished':()=>{const c=catalog();delete c.results[3].resource.data_updated_at;return c},'repeated IDs':()=>{const c=catalog();c.results[1].resource.id=c.results[0].resource.id;return c}};
for(const[name,make]of Object.entries(bad))test('changes nothing and fails: '+name,()=>{const d=seed();go(d,catalog());const before=look(d);assert.throws(()=>go(d,make(),NOW+7*DAY));assert.deepStrictEqual(look(d),before)});

/* Closing notes: flagged for a person, never acted on. */
const rated=()=>build([item('aaaa-0001','Counts','Weekly',900),item('unsk-b7fc','Doses','Daily',1500),item('hwk8-wu83','Doses 2','Daily',1000)],NOW),kinds=(c,l=rated())=>W.findNotes(l,c).map(f=>f.id+' '+f.kind);
const CARD='Announcement: This dataset is no longer being updated as of ',good={'aaaa-0001':[],'unsk-b7fc':[CARD+'May 12, 2023.'],'hwk8-wu83':[CARD+'October 13, 2023.']};
test('notes: a data change that was accepted is not flagged',()=>{const x=item('hwk8-wu83','Doses 2','Daily',1);x.resource.data_updated_at='2023-10-14T06:00:00Z';assert.deepStrictEqual(kinds(good,build([x],NOW)),[])});
test('notes: a known note is quiet, data after its end date is not',()=>assert.deepStrictEqual(kinds(good),['hwk8-wu83 data after end date']));
test('notes: a new one is flagged and the status stays',()=>{const l=rated();assert.deepStrictEqual(kinds({...good,'aaaa-0001':[CARD+'June 1, 2026.']},l),['aaaa-0001 new note','hwk8-wu83 data after end date']);assert.strictEqual(l[0].s,'dark')});
test('notes: an ordinary card is not flagged',()=>assert.deepStrictEqual(kinds({...good,'aaaa-0001':['Dashboard: Interactive tool, updated weekly']}),['hwk8-wu83 data after end date']));
test('notes: one that disappears is flagged',()=>assert.deepStrictEqual(kinds({...good,'unsk-b7fc':[]}),['unsk-b7fc note gone','hwk8-wu83 data after end date']));
test('notes: descriptions are flagged for review, and the status stays',()=>{const desc=t=>{const d=seed(),c=catalog();c.results[1].resource.description=t;const last=()=>W.readSaved(path.join(d,'saved.js')).rows.map(r=>r[7]).join(),was=build(catalog().results,NOW).map(a=>a.s).join();const m=W.run(c,{from:d,out:d,now:NOW,cards:Object.fromEntries(c.results.map(x=>[x.resource.id,[]]))}),s=W.readSaved(path.join(d,'saved.js'));
  assert.strictEqual(last(),was);return[m.found.map(f=>f.kind+' '+f.text),s.flagged,fs.readFileSync(path.join(d,'data/to-review.md'),'utf8')]};
 const[f,g,l]=desc('Weekly counts. This dataset is no longer updated. More text.');assert.deepStrictEqual([f,g],[['new description note “This dataset is no longer updated.”'],['d001-aaaa']]);assert(/In the description/.test(l)&&/no longer updated/.test(l));
 for(const t of['Weekly counts.','Archived data are here: https://example.org','An archive of weekly trends.'])assert.deepStrictEqual(desc(t).slice(0,2),[[],[]],t)});
test('notes: set-aside sentences stay quiet until the wording changes or a new note appears',()=>{
 for(const id of['5c6r-xi2t','gvsb-yw6g']){const w=SET_ASIDE[id],text=w.join(' ')+' More.',f=(t,cards={[id]:[]})=>{const l=build([item(id,'Counts','Weekly',5,t)],NOW);assert.strictEqual(l[0].s,'ok');return W.findNotes(l,cards,{[id]:t}).map(x=>x.kind)};
  assert.deepStrictEqual(f(text),[]);
  assert.deepStrictEqual(f(text.replace(w[0],w[0].slice(0,-1)+' for good.')),['new description note','new wording']);
  assert.deepStrictEqual(f('Counts by week.'),w.map(()=>'new wording'));
  assert.deepStrictEqual(f(text+' This dataset is no longer updated.'),['new description note']);
  assert.deepStrictEqual(f(text,{[id]:[w[0]]}),['new note']);
  /* Setting a sentence aside is not a rating: the usual rules still apply if the data stops changing. */
  const late=build([item(id,'Counts','Weekly',900,text)],NOW)[0];assert.deepStrictEqual([late.s,late.u],['dark',undefined])}});
test('notes: a full run saves the list, the flag and the check date, and changes no status',()=>{const d=seed(),c=catalog(),with_=t=>Object.fromEntries(c.results.map(x=>[x.resource.id,x.resource.id==='d001-aaaa'?[t]:[]]));
 const run=(t,now)=>{W.run(c,{from:d,out:d,now,cards:t&&with_(t)});return W.readSaved(path.join(d,'saved.js'))},st=s=>s.rows.map(r=>r[7]).join(),file=path.join(d,'data/to-review.md');
 const a=run('Weekly tool',NOW);assert.deepStrictEqual([a.cards,a.flagged],['2026-12-23',[]]);assert(/Nothing to review/.test(fs.readFileSync(file,'utf8')));
 const b=run('This dataset has been retired. <script>',NOW);assert.deepStrictEqual(b.flagged,['d001-aaaa']);assert.strictEqual(st(a),st(b));const list=fs.readFileSync(file,'utf8');assert(/d001-aaaa/.test(list)&&!/[^\\]<script/.test(list));
 /* Pages unreadable the next week: old date, flags and list are kept. */
 const e=run(null,NOW+7*DAY);assert.deepStrictEqual([e.on,e.cards,e.flagged],['2026-12-30','2026-12-23',['d001-aaaa']]);assert.strictEqual(fs.readFileSync(file,'utf8'),list)});

test('one day is written "1 day" everywhere the page shows an age',()=>{const page=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),get=k=>page.match(new RegExp('^const '+k+'=.*;$','m'))[0];
 const {days,span}=new Function(get('num')+get('days')+get('span')+'return{days,span}')();
 assert.deepStrictEqual([0,1,2,1234].map(days),['0 days','1 day','2 days','1,234 days']);assert.deepStrictEqual([1,2,59,60,800].map(span),['1 day','2 days','59 days','2 months','2.2 years']);
 assert(!/\} days/.test(page),'an age is written without days()')});
test('the backup copy in this folder is complete and readable by the site',()=>{const s=W.readSaved(path.join(__dirname,'..','saved.js'));assert.strictEqual(s.rows.length,s.total);assert(s.total>=800);assert(s.rows.every(r=>r[4]>=r[3]),'a label is earlier than its data date');assert(s.rows.every(r=>/^\w{4}-\w{4}$/.test(r[0])&&r[1]&&/^\d{4}-\d\d-\d\d$/.test(r[3])&&['ok','late','dark','closed','none'].includes(r[7])))});
/* Checker: pasted text. */
const C=require('../checker.js'),KNOWN=new Set(['unsk-b7fc','5xkq-dg7x','8pt5-q6wp']),has=x=>KNOWN.has(x),ids=t=>C.read(t,has).ids,failed=t=>C.read(t,has).unread.length;
const PAGE=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
test('split links: rejoined wherever the line breaks',()=>{const u='https://data.cdc.gov/Vaccinations/COVID-19-Vaccinations-in-the-US/unsk-b7fc';
 for(const br of['\n','\r\n','\n   ','\n> ','\n\n'])for(let i='https://'.length+1;i<u.length;i++){const r=C.read('1. CDC. '+u.slice(0,i)+br+u.slice(i)+' Accessed May 2.',has);assert.deepStrictEqual([r.ids,r.unread],[['unsk-b7fc'],[]],JSON.stringify(u.slice(0,i)+br))}});
test('split links: several breaks, and hyphens added or lost at the break',()=>{for(const t of['https://data.cdc.gov/Vaccin\nations/COVID-19/un\nsk-b7\nfc.','https://data.cdc.gov/d/un-\nsk-b7fc','https://data.cdc.gov/d/unsk\nb7fc','https://data.cdc.gov/d/unsk- b7fc','(https://data.cdc.gov/d/unsk-\nb7fc)','https://data.cdc.gov/resource/unsk-\nb7fc.json'])assert.deepStrictEqual([ids(t),failed(t)],[['unsk-b7fc'],0],t)});
test('split links: accepted only if the ID is in the catalog, otherwise reported',()=>{for(const t of['https://data.cdc.gov/d/zzz2-\nzz3z','https://data.cdc.gov/d/unsk-\nCDC. Another report.','https://data.cdc.gov/Vaccinations/COVID-19-Vac','https://data.cdc.gov/d/unsk-b7'])assert.deepStrictEqual([ids(t),failed(t)],[[],1],t)});
test('split links: one that fails does not hide or borrow the next reference',()=>{
 for(const next of['2. CDC. https://data.cdc.gov/d/5xkq-dg7x','https://data.cdc.gov/d/5xkq-dg7x','2. NORS. 5xkq-dg7x'])assert.deepStrictEqual([ids('1. https://data.cdc.gov/Health/Some-\n'+next),failed('1. https://data.cdc.gov/Health/Some-\n'+next)],[['5xkq-dg7x'],1],next);
 assert.deepStrictEqual(ids('https://data.cdc.gov/d/zzz2-zz3z\n5xkq-dg7x'),['zzz2-zz3z','5xkq-dg7x'])});
test('links: ordinary ones still work, and other pages are not called failed datasets',()=>{
 for(const t of['unsk-b7fc','https://data.cdc.gov/d/UNSK-B7FC','https://data.cdc.gov/Vaccinations/x/unsk-b7fc/about_data','https://data.cdc.gov%2Fd%2Funsk-b7fc','https://web.archive.org/web/2023/https://data.cdc.gov/d/unsk-b7fc','[a](https://data.cdc.gov/d/unsk-b7fc)'])assert.deepStrictEqual([ids(t),failed(t)],[['unsk-b7fc'],0],t);
 for(const t of['See data.cdc.gov.','https://data.cdc.gov/','https://data.cdc.gov/browse?q=flu','data.cdc.gov, 2024','https://www.cdc.gov/flu/abcd-1234','pages 2019-2020 and ISSN 1234-567x'])assert.deepStrictEqual([ids(t),failed(t)],[[],0],t)});
test('summary: a count of each status',()=>{const l=['ok','dark','late','missing','none','dark','closed'].map(s=>({s}));
 assert.strictEqual(C.summary(l),'6 CDC datasets found: 2 stalled, 1 overdue, 1 closed, 1 with no regular schedule, 1 current. 1 ID not found.');
 assert.strictEqual(C.summary([{s:'ok'},{s:'missing'},{s:'missing'}],1),'1 CDC dataset found: 1 current. 2 IDs not found. 1 dataset link could not be read.');
 assert.strictEqual(C.summary([],2),'No CDC datasets found. 2 dataset links could not be read.');
 assert(PAGE.includes("This checks the datasets, not the report's claims. An older dataset can still be right for a past period. References without a data.cdc.gov link or ID were not checked."))});
test('list: problems first, pasted order kept within a status',()=>assert.deepStrictEqual(C.arrange([['a','ok'],['b','none'],['c','missing'],['d','closed'],['e','late'],['f','dark'],['g','dark']].map(([id,s])=>({id,s}))).map(a=>a.id).join(''),'fgedcba'));
test('page: new line under the title, and a sample report of five real datasets',()=>{
 assert(PAGE.includes('<p class="sub">Paste a link, a reference list or a whole report to see which CDC datasets are still being updated.</p>'));assert(!PAGE.includes('A reference list</button>'));
 const eg=PAGE.match(/data-eg="([^"]*)">A sample report<\/button>/)[1].replace(/&#10;/g,'\n'),rows=new Map(W.readSaved(path.join(__dirname,'..','saved.js')).rows.map(r=>[r[0],r[7]])),r=C.read(eg,x=>rows.has(x));
 assert(/made up/.test(eg));assert.deepStrictEqual([r.ids.length,r.unread.length],[5,0]);
 /* The weekly job runs these tests, and statuses change over time, so these two only warn. */
 if(!r.ids.every(x=>rows.has(x)))console.log('note: a dataset in the sample report has left the catalog');
 if(new Set(r.ids.map(x=>rows.get(x))).size<5)console.log('note: the sample report no longer shows five different statuses')});
console.log(n+' tests passed');
