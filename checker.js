/* Reads pasted text for the checker: finds dataset IDs, repairs links split across lines, and counts and orders the results.
   Everything runs in the page. Nothing here is sent or stored. */
(function(){
const ID=/^[a-z0-9]{4}-[a-z0-9]{4}$/,toks=s=>(s.toLowerCase().match(/[a-z0-9-]+/g)||[]).map(x=>x.replace(/^-+|-+$/g,'')).filter(x=>ID.test(x));
/* IDs in plain text also look like year ranges, page ranges and ISSNs, so an unknown one counts only if it could be a real CDC ID. */
const likely=x=>/^[2-9a-kmnp-z-]+$/.test(x)&&/\d/.test(x)&&/[a-z]/.test(x)&&!/^([a-z])\d{3}-\1\d{3}$/.test(x)&&!/^\d{4}-\d{3}x$/.test(x)&&!/^\d\d(st|nd|rd|th)-/.test(x)&&!/-(type|like|fold|week|year|days|hour|dose|cell|base|rich|free|step|part|page|site|side|wave|rate|mice|item|well|plus)$/.test(x);
const tidy=s=>s.replace(/\r\n?/g,'\n').replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g,'').replace(/[\u2010-\u2013\u2212]/g,'-').replace(/%2f/gi,'/').replace(/%3a/gi,':').replace(/%3f/gi,'?');
/* "data.cdc.gov", even with a line break inside it, or as "data-cdc-gov" in a university library's proxy address. */
const HOST=new RegExp([...'data.cdc.gov'].map(c=>c==='.'?'[.-]':c).join('(?:[ \\t]*\\n[\\s>|]*)?'),'gi');
const CHUNK=/^[^\s<>"'()\[\],;]*/,GAP=/^(?:[ \t]*\n[\s>|]*|[ \t]+)/,PIECES=6;
/* Pages on data.cdc.gov that are not datasets, so a link to one is not a failed dataset link. */
const OTHER=/^\/(?:$|[?#]|(?:browse|about|login|signup|profile|developers|stories|videos|nominate)(?:[\/?#]|$))/i;
/* The catalog ID in a rejoined link. It must be a whole part of the address, with its hyphen or with the hyphen lost at the line break. */
function whole(path,has){for(const m of path.toLowerCase().matchAll(/(?<=\/)([a-z0-9]{4})-?([a-z0-9]{4})(?![a-z0-9-])/g)){const id=m[1]+'-'+m[2];if(has(id))return id}return null}

const decode=s=>{try{return decodeURIComponent(s)}catch(e){return s}};
/* Reads one link. rest is the text right after "data.cdc.gov". Returns its IDs, or unread:true, and how much text it used. */
function readLink(rest,has){let used=CHUNK.exec(rest)[0].length,first=rest.slice(0,used);
 /* The break can fall right after "gov". */
 if(!first){const g=GAP.exec(rest);if(g&&rest[g[0].length]==='/'){first=CHUNK.exec(rest.slice(g[0].length))[0];used=g[0].length+first.length}}
 const path=first.replace(/^[^\/]*/,''),known=toks(path).filter(has);
 if(known.length)return{ids:known,used};
 const solo=whole(path,has);if(solo)return{ids:[solo],used};
 /* Add the following pieces one at a time. A hyphen at the break may belong to the ID or only mark the break, so try both. */
 if(path){let joins=[path],at=used;
  for(let i=0;i<PIECES;i++){const g=GAP.exec(rest.slice(at));if(!g)break;const from=at+g[0].length,piece=CHUNK.exec(rest.slice(from))[0];
   if(!piece||/^(?:https?:|www\.)/i.test(piece)||HOST.test(piece)){HOST.lastIndex=0;break}HOST.lastIndex=0;
   joins=[...new Set(joins.flatMap(j=>[j+piece,j.replace(/-$/,'')+piece]))];at=from+piece.length;
   for(const j of joins){const id=whole(j,has);if(id)return{ids:[id],used:at,joined:true}}}}
 /* A complete ID that is not in the catalog is reported as not found. */
 const last=toks(path.split(/[?#]/)[0]).pop();
 if(last&&(/\d/.test(last)||/^\/d\//i.test(path)))return{ids:[last],used,slug:decode(path).split(last)[0].split('/').filter(Boolean).pop()||''};
 const other=OTHER.test(path.replace(/[.:!?]+$/,''));return{ids:[],used,unread:!!path&&!other,general:!path||other}}

/* ids: every dataset ID, in the order pasted. unread: dataset links with no ID we could read. words: how much other text there was.
   general: how often data.cdc.gov is mentioned without saying which dataset. slugs: the title inside the link of an unknown ID.
   elsewhere: unknown IDs that belong to another site, such as healthdata.gov. */
function read(text,has){const t=tidy(text),unread=[],slugs={},elsewhere={};let general=0,out='',at=0,m;HOST.lastIndex=0;const linked=new Set();
 while((m=HOST.exec(t))){const end=m.index+m[0].length,r=readLink(t.slice(end),has);
  out+=t.slice(at,m.index)+' '+r.ids.join(' ')+' ';r.ids.forEach(x=>linked.add(x));at=end+r.used;HOST.lastIndex=at;
  if(r.general)general++;if(r.slug&&/[a-z]{3}/i.test(r.slug)&&!/^(resource|views|widgets|dataset|d)$/i.test(r.slug))slugs[r.ids[0]]=r.slug.replace(/[-_]+/g,' ').trim();
  if(r.unread)unread.push('data.cdc.gov'+t.slice(end,at).replace(/\s+/g,''))}
 HOST.lastIndex=0;
 /* Links to other sites are dropped, unless one carries a catalog ID, as healthdata.gov does for CDC tables. */
 out=(out+t.slice(at)).replace(/https?:\/\/[^\s<>"'()\[\],;]*/gi,u=>{const id=whole(u,has);if(!id){const x=u.toLowerCase().split(/[?#]/)[0].match(/\/([a-z0-9]{4}-[a-z0-9]{4})(?=\/|$)/)?.[1];if(x&&/\d/.test(x)&&/[a-z]/.test(x))elsewhere[x]=u.replace(/^https?:\/\/(www\.)?/i,'').split('/')[0].toLowerCase()}return' '+(id||'')+' '});
 /* An ID on its own, split across lines, is rejoined only if it is in the catalog. */
 out=out.replace(/(?<![a-z0-9-])([a-z0-9-]{1,8})[ \t]*\n[\s>|]*([a-z0-9-]{1,8})(?![a-z0-9-])/gi,(m,a,b)=>has((a+b).toLowerCase())?a+b:m);
 const all=out.trim().toLowerCase();
 const ids=[...new Set(toks(out).filter(x=>has(x)||linked.has(x)||(likely(x)&&!elsewhere[x])||(x===all&&/\d/.test(x)&&/[a-z]/.test(x))))];
 return{ids,unread:[...new Set(unread)],general,slugs,elsewhere,words:(all.match(/[a-z]{2,}/g)||[]).length}}

/* The order of the compact list, and the words for each count. */
const ORDER=['dark','late','closed','missing','none','ok'],WORDS={dark:'stalled',late:'overdue',closed:'closed',none:'with no regular schedule',ok:'current'};
const arrange=l=>[...l].sort((a,b)=>ORDER.indexOf(a.s)-ORDER.indexOf(b.s));
function summary(l,unread=0){const n=s=>l.filter(a=>a.s===s).length,miss=n('missing'),hit=l.length-miss;
 return[hit?`${hit} CDC dataset${hit===1?'':'s'} found: ${ORDER.filter(s=>WORDS[s]&&n(s)).map(s=>`${n(s)} ${WORDS[s]}`).join(', ')}.`:'No CDC datasets found.',
  miss&&`${miss} ID${miss===1?'':'s'} not found.`,unread&&`${unread} dataset link${unread===1?'':'s'} could not be read.`].filter(Boolean).join(' ')}
/* References in a pasted list or report, so the ones without a dataset link can be named instead of skipped.
   Uses the part after a "References" heading if there is one. Numbered lists are split at the numbers, others at blank lines or line ends. */
const HEAD=/(?:^|\n)[^\S\n]*(?:\d+\.?[^\S\n]*)?(?:references|bibliography|works cited|literature cited|sources|endnotes|reference list)[^\S\n]*:?[^\S\n]*(?=\n|$)/gi;
const MARK=/^\s*(?:\[\d{1,3}\]|\(?\d{1,3}[.)])\s+(?=\S)/,LINKED=/https?:|www\.|\bdoi\b|\b10\.\d{4,}\//i,YEAR=/\b(?:19|20)\d\d\b/;
const isRef=(e,strict)=>e.length>=15&&e.length<(strict?500:1200)&&/[.,:]/.test(e)&&(LINKED.test(e)||YEAR.test(e));
/* Text with its line breaks lost: "References 1. ... 2. ... 3. ..." */
function inline(s){const at=[];let from=0;for(let k=1;k<400;k++){const m=new RegExp(`(?:^|\\s)(?:\\[${k}\\]|${k}[.)])\\s+(?=[A-Z“"‘(])`).exec(s.slice(from));if(!m)break;at.push(from+m.index);from+=m.index+m[0].length}return at.length>1?at.map((x,i)=>s.slice(x,at[i+1])):null}
function references(text){const t=tidy(text);let head=null;
 /* Exports from reference managers: BibTeX ("@article{...") and RIS ("TY  - JOUR"). */
 for(const start of[/^\s*@\w+\s*\{/m,/^TY\s+-/m])if(start.test(t))return t.split(new RegExp('(?='+start.source+')','m')).map(e=>e.trim()).filter(e=>start.test(e)&&!/^@(?:comment|string|preamble)/i.test(e));
for(const m of t.matchAll(HEAD))if(t.slice(m.index+m[0].length).trim())head=m.index+m[0].length;
 if(head===null){const m=/\b(?:References|Bibliography|Works Cited)\s+(?=\[?1[\].)]\s)/.exec(t);if(m)head=m.index+m[0].length}
 const zone=head===null?t:t.slice(head),lines=zone.split('\n'),bare=lines.map(l=>/^\s*(\d{1,3})\s+[A-Z“"]/.exec(l)?.[1]).filter(Boolean);
 /* Footnotes: "1 Smith, ...", counted only if the numbers run 1, 2, 3. */
 const foot=bare.length>1&&bare.every((x,i)=>+x===i+1)?/^\s*\d{1,3}\s+(?=[A-Z“"])/:null,BULLET=/^\s*[•*‣▪–-]\s+/,marks=lines.filter(l=>MARK.test(l)).length;let out=[];
 if(marks>1||(marks&&head!==null&&lines.length>1)){for(const l of lines)if(MARK.test(l))out.push(l);else if(out.length)out[out.length-1]+='\n'+l}
 else if(foot||lines.filter(l=>BULLET.test(l)).length>1){for(const l of lines)if((foot||BULLET).test(l))out.push(l.replace(foot||BULLET,''));else if(out.length)out[out.length-1]+='\n'+l}
 else if(inline(zone))out=inline(zone);
 else{const paras=zone.split(/\n\s*\n/).filter(x=>x.trim());
  if(paras.length>1&&head!==null)out=paras;
  else for(const l of lines){if(!l.trim())continue;const last=out[out.length-1];if(last===undefined||(/(?:[.\/)]|\d|https?:\S+)\s*$/.test(last)&&/^\s*(?:[•*–-]\s*)?["“A-Z]/.test(l)))out.push(l);else out[out.length-1]+='\n'+l}
  if(head===null&&(out.length<2||out.filter(e=>isRef(e,true)).length<out.length*.6))return[]}
 return out.map(e=>e.trim()).filter(e=>isRef(e,head===null))}
const flat=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/* References with no dataset link or ID. cdc: it mentions CDC. match: a dataset whose full title appears in it. names: [[id, title], ...] */
function unlinked(text,has,names=[]){const list=long(names);
 return references(text).filter(e=>{const r=read(e,has);return!r.ids.length&&!r.unread.length}).map(e=>{const s=(/\btitle\s*=\s*[{"]+([^}"]+)/i.exec(e)?.[1]||/^(?:TI|T1)\s+-\s*(.+)$/m.exec(e)?.[1]||e.replace(MARK,'')).replace(/\s+/g,' ').trim(),f=' '+flat(e)+' ';
  return{text:s,cdc:/\bcdc\b|cdc\.gov|centers for disease control|\bnchs\b|national center for health statistics/i.test(e),match:list.find(x=>f.includes(' '+x[1]+' '))?.[0]||null}}).sort((a,b)=>(!!b.match-!!a.match)||(b.cdc-a.cdc))}
/* Topic search over dataset names. A word matches the start of a word in the name, and a short one
   the whole word, so "hiv" does not match "archived" and "lead" does not match "leading".
   Everyday words also match the ones CDC uses. */
const STOP=new Set('the of and in for by to from on with or is are at an cdc data dataset datasets'.split(' '));
const terms=s=>[...new Set((s.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(x=>x.length>1&&!STOP.has(x)))];
const ALSO={vaccine:'vaccin',vaccination:'vaccin',immunization:'immuniz vaccin',shot:'vaccin',flu:'flu influenza',influenza:'influenza flu',death:'death mortality',mortality:'mortality death',covid:'covid sars',coronavirus:'covid sars',mpox:'mpox monkeypox',monkeypox:'monkeypox mpox',std:'std sti chlamydia gonorrhea syphilis',sti:'sti std chlamydia gonorrhea syphilis',teen:'teen adolescent',overdose:'overdose poisoning',opioid:'opioid drug',gun:'gun firearm',firearm:'firearm gun',child:'child children',kid:'child children',children:'child children',tobacco:'tobacco smoking cigarette',smoking:'smoking tobacco',vaping:'vaping cigarette',vape:'vaping cigarette',sewage:'wastewater',maternal:'maternal'};
const stems=x=>{const w=x.length>3?x.replace(/s$/,''):x;return(ALSO[x]||ALSO[w]||w).split(' ')};
/* Every word if possible. Otherwise the names matching the rarest of the words, and part is true. */
function search(words,all){if(!words.length)return[];const names=all.map(a=>' '+a.n.toLowerCase().replace(/[^a-z0-9]+/g,' ')),hit=words.map(x=>{const s=stems(x);return names.map(n=>s.some(y=>y.length>4?n.includes(' '+y):n.includes(' '+y+' ')||n.includes(' '+y+'s ')))}),by=l=>l.sort((a,b)=>b.v-a.v);
 const every=all.filter((a,i)=>hit.every(h=>h[i]));if(every.length)return by(every);
 const rare=hit.map(h=>{const n=h.filter(Boolean).length;return n?Math.log(1+all.length/n):0}),score=all.map((a,i)=>hit.reduce((s,h,k)=>s+(h[i]?rare[k]:0),0)),best=Math.max(...score);
 /* Half of the words, by weight, must have matched. A word CDC never uses counts as the rarest of all. */
 const need=rare.reduce((s,r)=>s+(r||Math.log(1+all.length)),0)/2;if(!best||best<need)return[];
 const l=by(all.filter((a,i)=>score[i]>best-1e-9));l.part=true;return l}
/* Datasets whose full title appears in the text, longest titles first. A title inside a longer one that also matched is not counted again. */
const long=names=>names.map(([id,n])=>[id,flat(n)]).filter(x=>x[1].split(' ').length>3).sort((a,b)=>b[1].length-a[1].length);
function titled(text,names){let f=' '+flat(text)+' ';const out=[];for(const[id,n]of long(names)){const k=' '+n+' ';if(f.includes(k)){out.push(id);f=f.split(k).join(' | ')}}return out}
const Checker={titled,read,terms,search,arrange,summary,references,unlinked,ORDER};
if(typeof module!=='undefined'&&module.exports)module.exports=Checker;else globalThis.Checker=Checker;
})();
