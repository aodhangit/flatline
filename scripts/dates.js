/* Reads the newest date inside CDC's tables and writes dates.js. Run: node scripts/dates.js [--all]
   Each entry in dates.js names the column it came from. This script only re-reads those columns: it never guesses
   a column for a new dataset, so a dataset without an entry shows "not known".
   By default it reads only tables whose data changed since the last reading. --all reads every one (about 6 minutes).
   A table that can't be read keeps its old entry and its old reading date. */
const fs=require('fs'),path=require('path'),file=path.join(__dirname,'..','dates.js');
const MONTHS='jan feb mar apr may jun jul aug sep oct nov dec'.split(' '),pad=x=>String(x).padStart(2,'0');
const month=s=>MONTHS.indexOf(s.toLowerCase())+1,MON=k=>MONTHS[k-1][0].toUpperCase()+MONTHS[k-1].slice(1),last=(y,k)=>new Date(Date.UTC(+y,+k,0)).toISOString().slice(0,10);
/* One cell -> [sortable date, text to show if it is a season or a span of years], or null. */
function parse(v){const s=String(v??'').trim();let m;
 if(m=s.match(/^((?:19|20)\d\d)-(\d\d)-(\d\d)/))return[m[0]];
 if(m=s.match(/^(\d{1,2})\/(\d{1,2})\/((?:19|20)\d\d)\b/))return+m[1]<13&&+m[2]<32?[`${m[3]}-${pad(m[1])}-${pad(m[2])}`]:null;
 /* "2024-06" is June, since a season can't end before it starts. "2023-24" is a season. */
 if((m=s.match(/^20(\d\d)-(0[1-9]|1[0-2])$/))&&+m[2]<=+m[1])return[last('20'+m[1],+m[2]),`${MON(+m[2])} 20${m[1]}`];
 if(m=s.match(/^((?:19|20)\d\d)\s*[-–\/]\s*((?:19|20)?\d\d)$/)){const end=m[2].length===4?m[2]:m[1].slice(0,2)+m[2];return+end>+m[1]?[end,`${m[1]}–${m[2]}`]:null}
 if(m=s.match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? ((?:19|20)\d\d)$/i)){const k=MONTHS.indexOf(m[1].toLowerCase());return k<0?null:[`${m[3]}-${pad(k+1)}-${pad(m[2])}`]}
 if(m=s.match(/^(\d\d)([A-Z]{3})((?:19|20)\d\d)$/i)){const k=month(m[2]);return k?[`${m[3]}-${pad(k)}-${m[1]}`]:null}
 if(m=s.match(/^((?:19|20)\d\d) (?:Q|Quarter )([1-4])$/i))return[last(m[1],m[2]*3),`${m[1]} Q${m[2]}`];
 if(m=s.match(/^([a-z]{3})[a-z]*\.? ((?:19|20)\d\d)$/i)){const k=month(m[1]);return k?[last(m[2],k),`${MON(k)} ${m[2]}`]:null}
 /* Spans with months: "8/2021-8/2023", "2017-3/2020", "Jul.-Dec. 2025". */
 if(m=s.match(/^(?:(\d{1,2})\/)?((?:19|20)\d\d)-(\d{1,2})\/((?:19|20)\d\d)$/)){if(+m[3]<1||+m[3]>12||+m[1]>12)return null;return[last(m[4],+m[3]),`${m[1]?MON(+m[1])+' ':''}${m[2]}–${MON(+m[3])} ${m[4]}`]}
 if(m=s.match(/^([a-z]{3})[a-z]*\.?-([a-z]{3})[a-z]*\.? ((?:19|20)\d\d)$/i)){const j=month(m[1]),k=month(m[2]);return j&&k?[last(m[3],k),`${MON(j)}–${MON(k)} ${m[3]}`]:null}
 if(m=s.match(/^((?:19|20)\d\d)(?:\.0+)?$/))return[m[1]];
 return null}
const newest=cells=>cells.map(parse).filter(Boolean).sort((a,b)=>a[0]<b[0]?1:a[0]>b[0]?-1:0)[0]||null;
const write=(c,on)=>`/* Newest date inside each CDC table, written by scripts/dates.js. Don't edit by hand.\n   id: [newest date or year, column it came from ("name" = the year in the title), day it was read, season or span as CDC writes it] */\n(function(){\nconst DATES={"on":"${on}","in":{\n${Object.keys(c).sort().map(k=>JSON.stringify(k)+':'+JSON.stringify(c[k])).join(',\n')}\n}};\nif(typeof module!=='undefined'&&module.exports)module.exports=DATES;else globalThis.DATES=DATES;\n})();\n`;
async function cells(id,col,text){const c='`'+col+'`',q=text?`$select=${c} as m&$group=${c}&$limit=50000`:`$select=max(${c}) as m`;
 for(let k=0;;k++)try{const r=await fetch(`https://data.cdc.gov/resource/${id}.json?${encodeURI(q)}`,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error(r.status);return(await r.json()).map(x=>x.m)}catch(e){if(k)throw e}}
async function main(){const old=require(file).in,on=new Date().toISOString().slice(0,10),all=process.argv.includes('--all'),out={},failed=[];
 const j=await(await fetch('https://api.us.socrata.com/api/catalog/v1?domains=data.cdc.gov&only=dataset&limit=5000')).json();if(!(j.results?.length>=800))throw Error('The catalog download is incomplete.');
 const todo=[];for(const x of j.results){const r=x.resource,e=old[r.id];if(!e)continue;out[r.id]=e;const i=r.columns_field_name.indexOf(e[1]);if(e[1]!=='name'&&i>=0&&(all||(r.data_updated_at||'').slice(0,10)>=e[2]))todo.push([r.id,e[1],r.columns_datatype[i]==='Text'])}
 let n=0;const work=async()=>{for(let t;t=todo.shift();){const[id,col,text]=t;try{const v=newest(await cells(id,col,text));if(v){out[id]=[v[0],col,on,...(v[1]?[v[1]]:[])];n++}else failed.push(id)}catch(e){failed.push(id)}}};
 await Promise.all(Array.from({length:8},work));fs.writeFileSync(file+'.tmp',write(out,on));fs.renameSync(file+'.tmp',file);
 console.log(`Read ${n} tables.${failed.length?' Kept the old entry for '+failed.join(', ')+'.':''}`)}
module.exports={parse,newest,write};
if(require.main===module)main().catch(e=>{console.error('Nothing was changed. '+e.message);process.exit(1)});
