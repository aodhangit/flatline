/* Reads pasted text for the checker: finds dataset IDs, repairs links split across lines, and counts and orders the results.
   Everything runs in the page. Nothing here is sent or stored. */
(function(){
const ID=/^[a-z0-9]{4}-[a-z0-9]{4}$/,toks=s=>(s.toLowerCase().match(/[a-z0-9-]+/g)||[]).map(x=>x.replace(/^-+|-+$/g,'')).filter(x=>ID.test(x));
/* IDs in plain text also look like year ranges, page ranges and ISSNs, so an unknown one counts only if it could be a real CDC ID. */
const likely=x=>/^[2-9a-kmnp-z-]+$/.test(x)&&/\d/.test(x)&&/[a-z]/.test(x)&&!/^([a-z])\d{3}-\1\d{3}$/.test(x)&&!/^\d{4}-\d{3}x$/.test(x)&&!/^\d\d(st|nd|rd|th)-/.test(x);
const tidy=s=>s.replace(/\r\n?/g,'\n').replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g,'').replace(/[\u2010-\u2013\u2212]/g,'-').replace(/%2f/gi,'/').replace(/%3a/gi,':').replace(/%3f/gi,'?');
/* "data.cdc.gov", even with a line break inside it. */
const HOST=new RegExp([...'data.cdc.gov'].map(c=>c==='.'?'\\.':c).join('(?:[ \\t]*\\n[\\s>|]*)?'),'gi');
const CHUNK=/^[^\s<>"'()\[\],;]*/,GAP=/^(?:[ \t]*\n[\s>|]*|[ \t]+)/,PIECES=6;
/* Pages on data.cdc.gov that are not datasets, so a link to one is not a failed dataset link. */
const OTHER=/^\/(?:$|[?#]|(?:browse|about|login|signup|profile|developers|stories|videos|nominate)(?:[\/?#]|$))/i;
/* The catalog ID in a rejoined link. It must be a whole part of the address, with its hyphen or with the hyphen lost at the line break. */
function whole(path,has){for(const m of path.toLowerCase().matchAll(/(?<=\/)([a-z0-9]{4})-?([a-z0-9]{4})(?![a-z0-9-])/g)){const id=m[1]+'-'+m[2];if(has(id))return id}return null}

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
 if(last&&(/\d/.test(last)||/^\/d\//i.test(path)))return{ids:[last],used};
 return{ids:[],used,unread:!!path&&!OTHER.test(path.replace(/[.:!?]+$/,''))}}

/* ids: every dataset ID, in the order pasted. unread: dataset links with no ID we could read. words: how much other text there was. */
function read(text,has){const t=tidy(text),unread=[];let out='',at=0,m;HOST.lastIndex=0;const linked=new Set();
 while((m=HOST.exec(t))){const end=m.index+m[0].length,r=readLink(t.slice(end),has);
  out+=t.slice(at,m.index)+' '+r.ids.join(' ')+' ';r.ids.forEach(x=>linked.add(x));at=end+r.used;HOST.lastIndex=at;
  if(r.unread)unread.push('data.cdc.gov'+t.slice(end,at).replace(/\s+/g,''))}
 HOST.lastIndex=0;
 out=(out+t.slice(at)).replace(/https?:\/\/[^\s<>"'()\[\],;]*/gi,' ');const all=out.trim().toLowerCase();
 const ids=[...new Set(toks(out).filter(x=>has(x)||linked.has(x)||likely(x)||(x===all&&/\d/.test(x)&&/[a-z]/.test(x))))];
 return{ids,unread:[...new Set(unread)],words:(all.match(/[a-z]{2,}/g)||[]).length}}

/* The order of the compact list, and the words for each count. */
const ORDER=['dark','late','closed','missing','none','ok'],WORDS={dark:'stalled',late:'overdue',closed:'closed',none:'with no regular schedule',ok:'current'};
const arrange=l=>[...l].sort((a,b)=>ORDER.indexOf(a.s)-ORDER.indexOf(b.s));
function summary(l,unread=0){const n=s=>l.filter(a=>a.s===s).length,miss=n('missing'),hit=l.length-miss;
 return[hit?`${hit} CDC dataset${hit===1?'':'s'} found: ${ORDER.filter(s=>WORDS[s]&&n(s)).map(s=>`${n(s)} ${WORDS[s]}`).join(', ')}.`:'No CDC datasets found.',
  miss&&`${miss} ID${miss===1?'':'s'} not found.`,unread&&`${unread} dataset link${unread===1?'':'s'} could not be read.`].filter(Boolean).join(' ')}
const Checker={read,arrange,summary,ORDER};
if(typeof module!=='undefined'&&module.exports)module.exports=Checker;else globalThis.Checker=Checker;
})();
