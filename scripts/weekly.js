/* Weekly refresh. Downloads CDC's catalog, updates the backup copy (saved.js)
   and adds every dataset's status to data/history.csv. Also reads each
   scheduled dataset's description and the "Featured Content" cards on its page, and
   lists possible closing notes in data/to-review.md. Those are for a person to check: they never change a status.

     node scripts/weekly.js              update this folder
     node scripts/weekly.js --out DIR    write to another folder instead (a trial run)

   If the download fails or looks incomplete, nothing is changed and the run fails. */
const fs=require('fs'),path=require('path'),{build,enough,strip}=require('../rules.js'),{NOTES,SET_ASIDE}=require('../notes.js');
const API='https://api.us.socrata.com/api/catalog/v1?domains=data.cdc.gov&only=dataset&limit=5000';
const HEADER='date,id,status,data_last_changed\n',NAMES={ok:'current',late:'overdue',dark:'stalled',closed:'closed',none:'no schedule'};

async function download(tries=3){for(let i=1;;i++)try{
  const r=await fetch(API,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('CDC answered '+r.status);return await r.json()}
 catch(e){if(i>=tries)throw Error('Download failed: '+e.message);await new Promise(f=>setTimeout(f,5000*i))}}

/* Every card on every scheduled dataset's page, eight at a time. Returns null if any page can't be read. */
async function readCards(ids,get=fetch){const cards={},queue=[...ids];let ok=true;
 const one=async id=>{for(let i=1;;i++)try{
   const r=await get(`https://data.cdc.gov/api/views/${id}/featured_content.json`,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);
   const l=await r.json();if(!Array.isArray(l))throw Error('not a list');return l.map(c=>[c.title,c.description].filter(Boolean).join(': ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim())}
  catch(e){if(i>=3)throw e;await new Promise(f=>setTimeout(f,1000*i))}};
 await Promise.all(Array.from({length:8},async()=>{while(ok&&queue.length){const id=queue.shift();try{cards[id]=await one(id)}catch(e){ok=false}}}));
 return ok?cards:null}

/* What a person should look at. Loose on purpose: a false alarm costs a minute, a missed note stays wrong. */
const ENDING=/no longer|not be(ing)? updated|discontinu|archiv|retired|replaced|paused|sunset|ceased|stopped|suspended|has ended|ended on|final (update|version|release)|last update[ds]? (on|as of|was)/i;
/* Sentences in a description that may say the dataset ended. Links to older archived data are common and say nothing about this one. */
const sentences=t=>(strip(t).replace(/archived data (are|is) (available )?here|an archive of/ig,'').match(/.+?[.!?](?=\s|$)|.+$/g)||[]).map(s=>s.trim()).filter(s=>ENDING.test(s));
function findNotes(all,cards,text={}){const out=[],add=(a,kind,text)=>out.push({id:a.id,n:a.n,kind,text});
 for(const a of all){if(a.s==='none')continue;const n=NOTES[a.id],mine=cards?.[a.id]||[];
  if(n?.closes){
   if(a.d>(n.through||n.end))add(a,'data after end date',`CDC's note gives ${n.end} as the end date, but the data changed on ${a.d}.`);
   if(cards&&!n.words.every(w=>mine.some(t=>t.includes(w))))add(a,'note gone',`CDC's page no longer shows: “${n.words.join(' … ')}”`)}
  else if(a.s==='closed'){if(!n&&!a.r)add(a,'no words saved',`Closed by the rules (${a.w}) but notes.js has no exact words from CDC.`)}
  if(a.s!=='closed')mine.filter(t=>ENDING.test(t)&&!n?.words.some(w=>t.includes(w))).forEach(t=>add(a,'new note',`“${t}”`));
  if(a.s!=='closed')sentences(text[a.id]).filter(t=>!n?.words.some(w=>t.includes(w))&&!SET_ASIDE[a.id]?.includes(t)).forEach(t=>add(a,'new description note',`“${t.length>400?t.slice(0,400)+'…':t}”`));
  /* A sentence the author set aside counts only while CDC's wording is exactly the same. */
  if(a.s!=='closed'&&a.id in text)(SET_ASIDE[a.id]||[]).filter(w=>!strip(text[a.id]).includes(w)).forEach(w=>add(a,'new wording',`CDC no longer shows: “${w}”`))}
 return out}
const TITLES={'new note':'New: may say the dataset ended','new description note':'In the description: may say the dataset ended','new wording':'Wording that was set aside has changed','data after end date':'Has an end date, but data arrived later','note gone':'Closing note no longer on CDC\'s page','no words saved':'Closed, but CDC\'s words are not saved yet'};
function reviewList(on,found,cardsOn){const safe=s=>s.replace(/([\\`*_[\]<>|#])/g,'\\$1');
 return`# Closing notes to review\n\nWritten by scripts/weekly.js on ${on}. Nothing here has changed a status. Page cards last read in full on ${cardsOn}.\n`+(found.length?Object.keys(TITLES).filter(k=>found.some(f=>f.kind===k)).map(k=>`\n## ${TITLES[k]}\n\n`+found.filter(f=>f.kind===k).map(f=>`- [ ] [${safe(f.n)}](https://data.cdc.gov/d/${f.id}) \`${f.id}\`: ${safe(f.text)}\n`).join('')).join(''):'\nNothing to review.\n')+'\nIf a dataset has ended, add CDC\'s words and end date to notes.js. For words on a page card, include `"closes": true`. For words in a description, use `"where": "description"` without it. If the words are about something else, add the exact sentence to SET_ASIDE in notes.js and it won\'t be listed again unless it changes.\n'}

function readSaved(file){return JSON.parse(fs.readFileSync(file,'utf8').replace(/^[^{]*/,'').replace(/;\s*$/,''))}

/* Throws unless the download is complete and close to the size of the last good copy. */
function verify(catalog,last){const R=catalog?.results;
 if(!Array.isArray(R))throw Error('The download is not a catalog.');
 if(R.length<catalog.resultSetSize)throw Error(`Only ${R.length} of ${catalog.resultSetSize} datasets arrived.`);
 if(new Set(R.map(x=>x.resource?.id)).size!==R.length)throw Error('Some dataset IDs are missing or repeated.');
 if(R.some(x=>!/^\d{4}-\d\d-\d\d/.test(x.resource.data_updated_at||'')))throw Error('Some datasets have no date for their last data change.');
 if(!enough(R.length,last.total))throw Error(`Only ${R.length} datasets, against ${last.total} last time.`)}

function make(catalog,last,now,cards){verify(catalog,last);
 const all=build(catalog.results,now),on=new Date(now).toISOString().slice(0,10),rated=l=>l.filter(s=>s!=='none').length;
 /* If CDC renames its schedule field, datasets stay but their schedules vanish. */
 const have=rated(all.map(a=>a.s)),had=rated(last.rows.map(r=>r[7]));
 if(!enough(have,had))throw Error(`Only ${have} datasets have a schedule, against ${had} last time.`);
 all.sort((a,b)=>a.id<b.id?-1:1);
 /* If the pages couldn't all be read, keep the last date and flags rather than claim a check that didn't finish. */
 const text=Object.fromEntries(catalog.results.map(x=>[x.resource.id,x.resource.description])),found=findNotes(all,cards,text),cardsOn=cards?on:last.cards||last.on,flagged=[...new Set([...(cards?[]:last.flagged||[]),...found.filter(f=>f.kind.startsWith('new')).map(f=>f.id)])];
 const rows=all.map(a=>JSON.stringify(a.s==='none'?[a.id,a.n,null,a.d,a.m,a.v,'','none']:[a.id,a.n,a.p,a.d,a.m,a.v,a.topic,a.s,...(a.s==='closed'?[a.w,...(a.r?[a.r]:[])]:[])]));
 return{on,all,found,review:reviewList(on,found,cardsOn),saved:`/* Backup copy of CDC's catalog, written by scripts/weekly.js. Don't edit by hand. */\nvar SAVED={"on":"${on}","cards":"${cardsOn}","flagged":${JSON.stringify(flagged)},"total":${all.length},"rows":[\n${rows.join(',\n')}\n]};\n`,
  history:all.map(a=>`${on},${a.id},${NAMES[a.s]},${a.d}\n`).join('')}}

/* Running twice on one day replaces that day's lines instead of repeating them. */
function addHistory(old,on,lines){return HEADER+old.split('\n').slice(1).filter(l=>l&&!l.startsWith(on+',')).map(l=>l+'\n').join('')+lines}

function run(catalog,{from,out,now,cards}){const m=make(catalog,readSaved(path.join(from,'saved.js')),now,cards),hist=path.join(out,'data','history.csv');
 const history=addHistory(fs.existsSync(hist)?fs.readFileSync(hist,'utf8'):HEADER,m.on,m.history);
 /* Everything is ready before the first write, and each file is swapped in whole. */
 fs.mkdirSync(path.dirname(hist),{recursive:true});
 const files=[[path.join(out,'saved.js'),m.saved],[hist,history]];
 /* An unfinished page check leaves last week's list in place. */
 if(cards)files.push([path.join(out,'data','to-review.md'),m.review]);
 files.forEach(([f,t])=>fs.writeFileSync(f+'.tmp',t));files.forEach(([f])=>fs.renameSync(f+'.tmp',f));
 return m}

async function main(){const root=path.join(__dirname,'..'),i=process.argv.indexOf('--out'),out=i>0?path.resolve(process.argv[i+1]):root;
 const now=Date.now(),catalog=await download();verify(catalog,readSaved(path.join(root,'saved.js')));
 const cards=await readCards(build(catalog.results,now).filter(a=>a.s!=='none').map(a=>a.id));
 const m=run(catalog,{from:root,out,now,cards}),n={};m.all.forEach(a=>n[NAMES[a.s]]=(n[NAMES[a.s]]||0)+1);
 console.log(`Saved ${m.all.length} datasets for ${m.on}:`,JSON.stringify(n));
 /* "::warning::" makes GitHub show the line at the top of the run. */
 const warn=t=>console.log((process.env.GITHUB_ACTIONS?'::warning::':'To review: ')+t);
 if(!cards)warn('Some CDC pages could not be read, so closing notes on page cards were not checked this time.');
 m.found.forEach(f=>warn(`${f.id} ${TITLES[f.kind]}. ${f.text}`))}

module.exports={run,verify,make,findNotes,readCards,addHistory,readSaved};
if(require.main===module)main().catch(e=>{console.error('Nothing was changed. '+e.message);process.exit(1)});
