/* Aurum — Service Worker (Έκδοση 32.11)
   Στρατηγική offline-first, αποκλειστικά για τα αρχεία της εφαρμογής μέσα στο δικό της πεδίο (scope).
   · Δεν αποθηκεύει οικονομικά δεδομένα, εικόνες χρήστη, αρχεία JSON/CSV ή απαντήσεις σφάλματος.
   · Δεν αγγίζει την IndexedDB «oikonomika» (δεδομένα και αντίγραφα ασφαλείας).
   · Κάθε έκδοση έχει δική της προσωρινή αποθήκευση με τη δική της λίστα SHA-256.
   Έκδοση 31: καμία αλλαγή στη λογική του Service Worker (η εισαγωγή CSV είναι εξ ολοκλήρου στη σελίδα).
   Έκδοση 31.1: καμία αλλαγή στη λογική του Service Worker (μόνο νέα έκδοση, build και λίστα SHA-256).
   Έκδοση 31.2: ΜΙΑ πραγματική εργασία ενεργοποίησης ανά Service Worker σε αναμονή — ταυτόχρονα αιτήματα skipWaiting (π.χ. δύο σελίδες,
   οθόνη ανάκτησης και εφαρμογή) περιμένουν την ίδια εργασία και παίρνουν όλα την ίδια απάντηση· μετά από αποτυχία, νέο αίτημα = νέα εργασία.
   Έκδοση 30.2:
   · Κάθε αρχείο επαληθεύεται (SHA-256 + μέγεθος) ΠΡΙΝ σερβιριστεί από την Cache Storage.
   · Καμία μη επαληθευμένη λήψη από το δίκτυο (ούτε από την HTTP cache του περιηγητή).
   · Ελλιπής έκδοση κατά την ενεργοποίηση: καμία clients.claim(), καμία διαγραφή της προηγούμενης.
   · Όταν δεν υπάρχει καμία έγκυρη έκδοση: αυτοτελής οθόνη ανάκτησης με «ΝΕΑ ΠΡΟΣΠΑΘΕΙΑ».
   Έκδοση 30.3:
   · Προηγούμενη έκδοση = ΜΟΝΟ η έκδοση που ήταν πραγματικά ενεργή πριν από αυτή (καταγράφεται στην εγκατάσταση και στην
     επιτυχή ενεργοποίηση). Εκδόσεις σε εγκατάσταση ή σε αναμονή δεν θεωρούνται ποτέ προηγούμενες· η ημερομηνία δεν αρκεί.
   · Η επισκευή αρχείων δεν θεωρείται ενεργοποίηση. Τα αρχεία μιας σελίδας έρχονται από την ίδια έκδοση (καμία ανάμειξη).
   · Οθόνη ανάκτησης: επισκευή → αλλιώς έλεγχος για νεότερη έκδοση στον διακομιστή, ασφαλής εγκατάσταση, επαλήθευση,
     ενεργοποίηση μόνο αν είναι πλήρης, και μόνο τότε ανανέωση.
   · Συντονισμός ανοιχτών σελίδων μέσω clients.matchAll(): κάθε σελίδα της εφαρμογής (αυτού του πεδίου) πρέπει να απαντήσει
     ρητά ότι είναι σε ασφαλή κατάσταση· όποια δεν απαντά μετρά ως μη ασφαλής, όποια κλείσει παύει να μετρά.
   Έκδοση 30.4:
   · Η τελευταία λειτουργική έκδοση βρίσκεται ακολουθώντας ΚΑΙ τα previous ΚΑΙ τα installedOver (αποτυχημένες ενδιάμεσες
     ενεργοποιήσεις παρακάμπτονται), με προστασία από κύκλους. Δεκτή μόνο έκδοση με επιτυχή ενεργοποίηση (activatedAt) ή
     επιβεβαιωμένη ως ενεργή και πλήρη κατά την εγκατάσταση (confirmedActiveAt — π.χ. η 30.2). Οι 30 / 30.1 δεν έχουν SHA-256: ποτέ.
   · Συντονισμός: σφάλμα επικοινωνίας, αποτυχία καταγραφής, άκυρη/κενή/εκπρόθεσμη απάντηση = ΜΗ ασφαλής. «Κλειστή» μόνο όταν
     νεότερη επιτυχής καταγραφή των ανοιχτών σελίδων το επιβεβαιώσει. Μετρούν μόνο οι σελίδες της εφαρμογής (index.html).
   · Ποτέ αναγκαστική ενεργοποίηση παλαιότερης έκδοσης (skipWaiting / οθόνη ανάκτησης).
   Έκδοση 30.5:
   · ΕΝΙΑΙΑ επιλογή της τελευταίας λειτουργικής έκδοσης (lastFunctional) για status, εξυπηρέτηση ΚΑΙ ενεργοποίηση: αλυσίδα αναφορών
     και, αν δεν επαρκεί (χαμένα μεταδεδομένα/cache), αναζήτηση στις πραγματικά ενεργοποιημένες ή επιβεβαιωμένες εκδόσεις με πλήρη
     έλεγχο SHA-256 — ΠΡΙΝ από οποιαδήποτε διαγραφή. Αν ο έλεγχος δεν ολοκληρωθεί με βεβαιότητα, καμία καταστροφική εκκαθάριση.
   · Όταν υπάρχει ενεργός Service Worker αλλά η έκδοσή του δεν επιβεβαιώνεται (καμία/κενή/άκυρη απάντηση), καμία αναγκαστική
     ενεργοποίηση. Στην οθόνη ανάκτησης πρόσθετο όριο: η έκδοση του Service Worker που την παρήγαγε.
   Έκδοση 30.6:
   · Η τεχνική αποτυχία ανάγνωσης μεταδεδομένων ΔΕΝ ισοδυναμεί με απουσία: σε κάθε ανάγνωση που συμμετέχει σε απόφαση διατήρησης ή
     διαγραφής (επιλογή προηγούμενης, εκκαθάριση) το σφάλμα διαδίδεται και ο έλεγχος θεωρείται μη βέβαιος (καμία διαγραφή).
     Πραγματική απουσία ή αλλοιωμένο περιεχόμενο (μη έγκυρο JSON) = άκυρα μεταδεδομένα, όπως πριν.
   · Εκκαθάριση σε δύο φάσεις: πρώτα ΟΛΟΙ οι έλεγχοι, μετά οι διαγραφές· οποιοδήποτε σφάλμα στους ελέγχους = καμία διαγραφή. */
'use strict';
const VERSION='32.11';
const BUILD='287405ad65da';     // αποτύπωμα των αρχείων αυτής της έκδοσης
const ASSETS=[{"path": "index.html", "sha256": "4df5abb079b747e249c0dc2f551badcf8b72a4005485cc49193c68cb309b972a", "type": "text/html; charset=utf-8", "size": 987855}, {"path": "manifest.webmanifest", "sha256": "537f2e2738830bae9001044c7791c2b1c04c03f118f61b2e4aa8356b9498dab6", "type": "application/manifest+json", "size": 622}, {"path": "icon-192.png", "sha256": "bc4ecc796dddc4e93d51b0e92c17d497754d16c23f8f35beb66fd729f12eb0e2", "type": "image/png", "size": 52217}, {"path": "icon-512.png", "sha256": "322faca3bacd3600d316d534f3373b484933b66abd43ccff2303fd839268f3b2", "type": "image/png", "size": 420997}, {"path": "apple-touch-icon.png", "sha256": "e068e6c94814fecdcf97d44d9484a520793c7e528f72aa06fc5b6cbd64d09d33", "type": "image/png", "size": 45279}];   // [{path, sha256, type, size}]
const SCOPE=new URL(self.registration.scope);
const PREFIX='oikonomika-app:'+SCOPE.pathname+':';      // μόνο αυτή η εφαρμογή, σε αυτόν τον φάκελο
const CACHE=PREFIX+VERSION+'-'+BUILD;
const META_URL=new URL('__oikonomika_sw_meta__',SCOPE).href; // στοιχεία εγκατάστασης/ενεργοποίησης και λίστα SHA-256 (όχι αρχείο της εφαρμογής)
const urlOf=p=>new URL(p,SCOPE).href;
const byPath=new Map(ASSETS.map(a=>[a.path,a]));
let activationOk=null;       // αποτέλεσμα του ελέγχου στην ενεργοποίηση
let skipping=null;           // η ΜΙΑ εργασία ενεργοποίησης (skipWaiting) σε εξέλιξη: Promise του αποτελέσματος
const clientSrc=new Map();   // σελίδα (client id) → έκδοση από την οποία σερβιρίστηκε

async function sha256(buf){
  const h=new Uint8Array(await crypto.subtle.digest('SHA-256',buf));
  return Array.from(h,b=>b.toString(16).padStart(2,'0')).join('');
}
// Λήψη από το δίκτυο (χωρίς HTTP cache) και επαλήθευση: 200, ίδια προέλευση, χωρίς ανακατεύθυνση, σωστό μέγεθος και SHA-256
async function fetchVerified(a,ms=15000){
  const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),ms);
  try{
    const res=await fetch(new Request(urlOf(a.path),{cache:'reload',credentials:'same-origin',redirect:'error',signal:ctl.signal}));
    if(!res.ok||res.status!==200||res.type!=='basic') throw new Error(a.path+': HTTP '+res.status);
    const buf=await res.arrayBuffer();
    if(buf.byteLength!==a.size||await sha256(buf)!==a.sha256) throw new Error(a.path+': λάθος περιεχόμενο');
    return new Response(buf,{status:200,headers:{'Content-Type':a.type}});
  } finally { clearTimeout(t); }
}
// Ανάγνωση ενός αρχείου από μια προσωρινή αποθήκευση ΜΟΝΟ αν συμφωνεί με το SHA-256 της λίστας της
async function verifiedMatch(cache,a){
  try{
    const r=cache&&await cache.match(urlOf(a.path)); if(!r||r.status!==200) return null;
    const buf=await r.arrayBuffer();
    if(buf.byteLength!==a.size||await sha256(buf)!==a.sha256) return null;
    return buf;
  }catch(e){ return null; }
}
async function verifyCache(cache,assets=ASSETS){
  const files=[];
  for(const a of assets){ const b=await verifiedMatch(cache,a); files.push({path:a.path,ok:!!b,size:b?b.byteLength:0}); }
  return {ok:files.every(f=>f.ok),files};
}
// strict=true: τεχνική αποτυχία ανάγνωσης → σφάλμα (ΟΧΙ «δεν υπάρχουν μεταδεδομένα»). Πραγματική απουσία → null.
// Αλλοιωμένο περιεχόμενο (μη έγκυρο JSON / όχι αντικείμενο) → null (άκυρα μεταδεδομένα, όπως η απουσία).
async function readMeta(cache,strict=false){
  let r=null, t='';
  try{ r=cache?await cache.match(META_URL):null; if(r) t=await r.text(); }catch(e){ if(strict) throw e; return null; }
  if(!r) return null;
  try{ const m=JSON.parse(t); return m&&typeof m==='object'&&!Array.isArray(m)?m:null; }catch(e){ return null; }
}
async function writeMeta(cache,extra){
  const m={...(await readMeta(cache)||{}),version:VERSION,build:BUILD,assets:ASSETS,...extra};
  await cache.put(META_URL,new Response(JSON.stringify(m),{headers:{'Content-Type':'application/json'}}));
}
const openIf=async name=>(name&&await caches.has(name))?caches.open(name):null;
const ident=(name,m)=>({cache:name,version:m.version,build:m.build});
const GEN='30.4';   // γενιά μεταδεδομένων (για διάκριση από τα μεταδεδομένα της 30.2, που δεν έχουν activatedAt)
// αριθμητική σύγκριση εκδόσεων ανά τμήμα (30.10 > 30.9, 30.2.1 > 30.2)
function cmpVer(a,b){ const x=String(a||'').split('.').map(n=>parseInt(n,10)||0), y=String(b||'').split('.').map(n=>parseInt(n,10)||0);
  for(let i=0;i<Math.max(x.length,y.length);i++){ const d=(x[i]||0)-(y[i]||0); if(d) return d>0?1:-1; } return 0; }
// μεταδεδομένα 30.2: λίστα SHA-256 χωρίς πεδίο activatedAt (η 30.3+ το γράφει πάντα, έστω null)
// έγκυρη έκδοση: αριθμητικά τμήματα χωρισμένα με τελεία (π.χ. 30.5, 30.4.1)
const validVer=v=>typeof v==='string'&&/^\d+(\.\d+)*$/.test(v);
const legacyMeta=m=>!!(m&&!m.gen&&!('activatedAt' in m)&&Array.isArray(m.assets)&&m.assets.length);
// «λειτουργική» έκδοση: επιτυχής ενεργοποίηση, ή επιβεβαιωμένη ως ενεργή και πλήρης κατά την εγκατάσταση νεότερης,
// ή έκδοση 30.2 στην οποία φτάνουμε μέσω καταγεγραμμένης αναφοράς (ήταν η ενεργή όταν εγκαταστάθηκε η επόμενη)
const proven=(m,viaRef)=>!!(m&&(m.activatedAt||m.confirmedActiveAt||(viaRef&&legacyMeta(m))));

// Ποια έκδοση είναι ΠΡΑΓΜΑΤΙΚΑ ενεργή τη στιγμή της εγκατάστασης (ερώτηση στον ενεργό Service Worker — και στις 30.0–30.2)
function askWorker(w,msg,ms){
  return new Promise((res,rej)=>{ const ch=new MessageChannel(), t=setTimeout(()=>rej(new Error('timeout')),ms);
    ch.port1.onmessage=e=>{ clearTimeout(t); res(e.data); }; try{ w.postMessage(msg,[ch.port2]); }catch(err){ clearTimeout(t); rej(err); } });
}
async function activeAtInstall(){
  const a=self.registration.active; if(!a) return null;
  try{ const s=await askWorker(a,{type:'status'},10000); if(s&&s.cache&&s.cache.startsWith(PREFIX)&&s.cache!==CACHE) return {cache:s.cache,version:s.version,build:s.build}; }catch(e){}
  const l=await activatedList(); return l.length?ident(l[0].name,l[0].meta):null;   // εναλλακτικά: η τελευταία πραγματικά ενεργοποιημένη (30.3 και νεότερες)
}
// προσωρινές αποθηκεύσεις που ενεργοποιήθηκαν πραγματικά (έχουν ημερομηνία ενεργοποίησης), νεότερη πρώτη
async function activatedList(strict=false){
  const l=[];
  for(const k of await caches.keys()){
    if(!k.startsWith(PREFIX)||k===CACHE) continue;
    const c=await caches.open(k), m=await readMeta(c,strict);
    if(m&&(m.activatedAt||m.confirmedActiveAt)&&Array.isArray(m.assets)&&m.assets.length) l.push({name:k,cache:c,meta:m});
  }
  const t=m=>Math.max(m.activatedAt||0,m.confirmedActiveAt||0);
  return l.sort((a,b)=>t(b.meta)-t(a.meta));
}
// Ακολουθία προηγούμενων εκδόσεων (κάθε μία ήταν ενεργή πριν από την επόμενη): η πρώτη που επαληθεύεται ΠΛΗΡΩΣ με τη δική της λίστα SHA-256
// Πραγματική ακολουθία εκδόσεων: από κάθε έκδοση προς ΚΑΙ την previous (προηγούμενη επιτυχώς ενεργοποιημένη) ΚΑΙ την installedOver
// (ενεργή όταν εγκαταστάθηκε). Η πρώτη που είναι λειτουργική και επαληθεύεται ΠΛΗΡΩΣ με τη δική της λίστα SHA-256.
// Μια έκδοση με αποτυχημένη ενεργοποίηση ή ελλιπή αρχεία παρακάμπτεται (συνεχίζουμε στις δικές της αναφορές). Προστασία από κύκλους.
async function verifiedChain(refs){
  const queue=(Array.isArray(refs)?refs:[refs]).filter(Boolean), seen=new Set([CACHE]);
  for(let steps=0;queue.length&&steps<12;steps++){
    const ref=queue.shift(); if(!ref||!ref.cache||seen.has(ref.cache)) continue; seen.add(ref.cache);
    const c=await openIf(ref.cache), m=c&&await readMeta(c,true); if(!m) continue;   // αυστηρή ανάγνωση: σφάλμα → μη βέβαιος έλεγχος
    if(proven(m,true)&&Array.isArray(m.assets)&&m.assets.length&&(await verifyCache(c,m.assets)).ok) return {name:ref.cache,cache:c,meta:m};
    if(m.previous) queue.push(m.previous);
    if(m.installedOver) queue.push(m.installedOver);
  }
  return null;
}
// Η ενεργή έκδοση την ώρα της εγκατάστασης ήταν 30.2 (χωρίς activatedAt) και επαληθεύεται πλήρως: καταγραφή στα ΔΙΚΑ ΤΗΣ μεταδεδομένα,
// ώστε να αναγνωρίζεται ακόμη κι αν χαθούν τα μεταδεδομένα (ή όλη η cache) της νεότερης έκδοσης.
async function confirmLegacyActive(ref){
  try{
    const c=ref&&await openIf(ref.cache), m=c&&await readMeta(c);
    if(!legacyMeta(m)||m.confirmedActiveAt||!(await verifyCache(c,m.assets)).ok) return;
    await c.put(META_URL,new Response(JSON.stringify({...m,confirmedActiveAt:Date.now()}),{headers:{'Content-Type':'application/json'}}));
  }catch(e){}
}
// Προηγούμενη έκδοση αυτής της έκδοσης: καταγεγραμμένη στην ενεργοποίηση (ή, αν η ενεργοποίηση δεν ολοκληρώθηκε, η έκδοση που ήταν ενεργή
// στην εγκατάσταση). Αν χάθηκαν τα στοιχεία της τρέχουσας: μόνο εκδόσεις που ενεργοποιήθηκαν πραγματικά. Ποτέ έκδοση σε αναμονή/εγκατάσταση.
// ΕΝΙΑΙΑ επιλογή της τελευταίας πλήρως επαληθευμένης λειτουργικής έκδοσης (εκτός της τρέχουσας):
//  1. αλυσίδα αναφορών (previous / installedOver) — αποτυχημένες ενδιάμεσες εκδόσεις παρακάμπτονται
//  2. αν δεν επαρκεί (π.χ. χάθηκαν μεταδεδομένα ή cache ενδιάμεσης έκδοσης): εκδόσεις με επιτυχή ή επιβεβαιωμένη ενεργοποίηση,
//     νεότερη πρώτη, με πλήρη έλεγχο SHA-256. Εκδόσεις μόνο σε εγκατάσταση ή αναμονή δεν είναι ποτέ υποψήφιες.
// Επιστρέφει {prev, sure}: sure=false όταν ο έλεγχος δεν ολοκληρώθηκε με βεβαιότητα (τεχνικό σφάλμα, ή υπάρχουν υποψήφιες που δεν
// επαληθεύτηκαν ενώ δεν βρέθηκε καμία) — τότε δεν επιτρέπεται καταστροφική εκκαθάριση.
async function lastFunctional(m){
  try{
    const p=await verifiedChain(m?(m.activatedAt?[m.previous,m.installedOver]:[m.installedOver,m.previous]):[]);
    if(p) return {prev:p,sure:true};
    let unverified=0;
    for(const x of await activatedList(true)){ if((await verifyCache(x.cache,x.meta.assets)).ok) return {prev:x,sure:true}; unverified++; }
    return {prev:null,sure:unverified===0};
  }catch(e){ return {prev:null,sure:false}; }
}
async function previousValid(){
  const cur=await openIf(CACHE), m=cur&&await readMeta(cur);
  return (await lastFunctional(m)).prev;
}
// Επισκευή της τρέχουσας έκδοσης: λήψη και επαλήθευση μόνο όσων αρχείων λείπουν ή είναι άκυρα (ΔΕΝ είναι νέα ενεργοποίηση)
let repairing=null;
function repairCurrent(ms){
  if(!repairing) repairing=(async()=>{
    try{
      const existed=await caches.has(CACHE);
      const cache=await caches.open(CACHE), v=await verifyCache(cache);
      const bad=ASSETS.filter((a,i)=>!v.files[i].ok);
      if(bad.length){
        const got=await Promise.all(bad.map(a=>fetchVerified(a,ms)));
        for(let i=0;i<bad.length;i++) await cache.put(urlOf(bad[i].path),got[i]);
      }
      const v2=await verifyCache(cache); fullMemo={t:0,ok:false};
      if(v2.ok){ const m=await readMeta(cache);
        if(!m) await writeMeta(cache,{gen:GEN,updatedAt:Date.now(),repairedAt:Date.now(),installedAt:Date.now(),activatedAt:null,previous:null,installedOver:null});   // χαμένα μεταδεδομένα: η επισκευή ΔΕΝ είναι ενεργοποίηση
        else if(bad.length) await writeMeta(cache,{updatedAt:Date.now(),repairedAt:Date.now()}); }
      if(!v2.ok&&!existed){ const k=await cache.keys(); if(!k.length) await caches.delete(CACHE); }   // καμία κενή cache από αποτυχημένη επισκευή
      return v2.ok;
    }catch(e){ try{ if(!(await caches.has(CACHE))||!(await (await caches.open(CACHE)).keys()).length) await caches.delete(CACHE); }catch(_){} return false; }
    finally{ repairing=null; }
  })();
  return repairing;
}

// Εγκατάσταση: καταγραφή της έκδοσης που είναι ενεργή· όλα τα αρχεία λαμβάνονται και επαληθεύονται ΠΡΙΝ γραφτούν, μετά ξαναδιαβάζονται.
// Οποιαδήποτε αποτυχία → η προσωρινή αποθήκευση αυτής της έκδοσης διαγράφεται και η εγκατάσταση αποτυγχάνει.
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const over=await activeAtInstall();
    const got=await Promise.all(ASSETS.map(a=>fetchVerified(a)));
    // ίδια έκδοση και build με έκδοση που έχει ήδη ενεργοποιηθεί (π.χ. ο διακομιστής επανήλθε): συμπλήρωση με επαλήθευση,
    // ΧΩΡΙΣ διαγραφή και ΧΩΡΙΣ απώλεια των στοιχείων ενεργοποίησης/προηγούμενης έκδοσης
    const ex=await openIf(CACHE), em=ex&&await readMeta(ex);
    if(em&&em.activatedAt){
      for(let i=0;i<ASSETS.length;i++) if(!(await verifiedMatch(ex,ASSETS[i]))) await ex.put(urlOf(ASSETS[i].path),got[i]);
      if(!(await verifyCache(ex)).ok) throw new Error('επαλήθευση');
      fullMemo={t:0,ok:false}; await writeMeta(ex,{updatedAt:Date.now()}); return;
    }
    await caches.delete(CACHE);
    const cache=await caches.open(CACHE);
    try{
      for(let i=0;i<ASSETS.length;i++) await cache.put(urlOf(ASSETS[i].path),got[i]);
      if(!(await verifyCache(cache)).ok) throw new Error('επαλήθευση');
      const now=Date.now(); await writeMeta(cache,{gen:GEN,installedAt:now,updatedAt:now,installedOver:over,activatedAt:null,previous:null});
      await confirmLegacyActive(over);
    }catch(err){ await caches.delete(CACHE); throw err; }
  })());
});
// Ενεργοποίηση. Ένας Service Worker που εγκαταστάθηκε δεν μπορεί να «αρνηθεί» την ενεργοποίηση (ο κύκλος ζωής δεν το επιτρέπει)
// — π.χ. όταν ο περιηγητής τον ενεργοποιεί μόνος του αφού κλείσουν όλες οι σελίδες. Γι' αυτό: αν η έκδοση είναι ελλιπής,
// προσπάθεια επισκευής· αν αποτύχει, ΚΑΜΙΑ καταγραφή ενεργοποίησης, ΚΑΜΙΑ clients.claim() και ΚΑΜΙΑ διαγραφή· κάθε σελίδα
// εξυπηρετείται από την προηγούμενη πλήρως επαληθευμένη έκδοση (serve) ή από την οθόνη ανάκτησης.
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    let ok=(await verifyCache(await openIf(CACHE))).ok;
    if(!ok) ok=await repairCurrent(8000);
    activationOk=ok;
    if(!ok) return;
    const cache=await caches.open(CACHE);
    let m={}, ownOk=true;
    try{ m=await readMeta(cache,true)||{}; }catch(e){ ownOk=false; }   // τεχνική αποτυχία ανάγνωσης των δικών της μεταδεδομένων: καμία εκκαθάριση
    // προηγούμενη: ΕΝΙΑΙΑ επιλογή (ίδια με status/εξυπηρέτηση), ολοκληρώνεται ΠΡΙΝ από οποιαδήποτε διαγραφή
    await confirmLegacyActive(m.installedOver);
    const {prev,sure}=await lastFunctional(m);
    await writeMeta(cache,{gen:GEN,activatedAt:m.activatedAt||Date.now(),previous:prev?ident(prev.name,prev.meta):null});
    // κράτηση της τρέχουσας και μίας προηγούμενης. Εκκαθάριση ΜΟΝΟ όταν ο έλεγχος ολοκληρώθηκε με βεβαιότητα (βρέθηκε επαληθευμένη
    // προηγούμενη ή δεν υπάρχει καμία υποψήφια)· ποτέ μια νεότερη έκδοση σε εγκατάσταση.
    if(ownOk&&(prev||sure)){
      try{
        // φάση 1: ΟΛΟΙ οι έλεγχοι με αυστηρή ανάγνωση — ένα σφάλμα σε οποιονδήποτε έλεγχο ακυρώνει όλη την εκκαθάριση
        const del=[];
        for(const k of await caches.keys()){
          if(!k.startsWith(PREFIX)||k===CACHE||(prev&&k===prev.name)) continue;
          const km=await readMeta(await caches.open(k),true);
          if(km&&!km.activatedAt&&(km.installedAt||0)>(m.installedAt||0)) continue;          // νεότερη εγκατάσταση σε εξέλιξη/αναμονή
          if(!km){ const kv=k.slice(PREFIX.length).replace(/-[0-9a-f]+$/,''); if(!validVer(kv)||cmpVer(kv,VERSION)>0) continue; }   // χωρίς μεταδεδομένα: κρατείται αν είναι νεότερη (πιθανή εγκατάσταση σε εξέλιξη)
          del.push(k);
        }
        // φάση 2: διαγραφές, μόνο αφού ολοκληρώθηκαν όλοι οι έλεγχοι
        for(const k of del) await caches.delete(k);
      }catch(e){}
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const u=new URL(req.url);
  if(u.origin!==SCOPE.origin||!u.pathname.startsWith(SCOPE.pathname)) return;   // ό,τι δεν ανήκει στην εφαρμογή: ανέγγιχτο
  const rel=u.pathname.slice(SCOPE.pathname.length);
  if(req.mode==='navigate'){
    if(rel===''||rel==='index.html') e.respondWith(serve('index.html',true,e.resultingClientId||''));   // βασική διαδρομή και index.html
    return;
  }
  if(byPath.has(rel)) e.respondWith(serve(rel,false,e.clientId||''));                            // μόνο γνωστά αρχεία· ποτέ index.html στη θέση τους
});
// πλήρης έλεγχος της τρέχουσας έκδοσης· το αποτέλεσμα κρατιέται 1,5 δευτ. για τα αιτήματα της ίδιας φόρτωσης
// (το αρχείο που σερβίρεται επαληθεύεται ΠΑΝΤΑ ξεχωριστά)
let fullMemo={t:0,ok:false};
async function currentComplete(cur){
  if(Date.now()-fullMemo.t<1500) return fullMemo.ok;
  const ok=(await verifyCache(cur)).ok; fullMemo={t:Date.now(),ok}; return ok;
}
const resp=(buf,a,src)=>new Response(buf,{status:200,headers:{'Content-Type':a.type,'X-Oikonomika-Source':src}});
function remember(id,s){
  if(!id) return; clientSrc.set(id,s);
  if(clientSrc.size>40) self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{ const open=new Set(l.map(c=>c.id)); for(const k of clientSrc.keys()) if(!open.has(k)) clientSrc.delete(k); });
}
// Σειρά: τρέχουσα πλήρης έκδοση → επισκευή από το δίκτυο με επαλήθευση → προηγούμενη πλήρης έκδοση
//        → επαληθευμένο αρχείο της τρέχουσας (αν λείπει μόνο κάποιο άλλο αρχείο) → οθόνη ανάκτησης / σφάλμα
// Αρχεία μιας σελίδας (εικονίδια, manifest): από την ίδια έκδοση με τη σελίδα, αν αυτή επαληθεύεται.
async function serve(path,nav,client){
  if(!nav&&client&&clientSrc.has(client)){
    const s=clientSrc.get(client);
    if(s.cache!==CACHE){ const c=await openIf(s.cache), m=c&&await readMeta(c), pa=m&&Array.isArray(m.assets)&&m.assets.find(x=>x.path===path), pb=pa&&await verifiedMatch(c,pa);
      if(pb) return resp(pb,pa,s.source+':'+m.version); }
  }
  const a=byPath.get(path), cur=await openIf(CACHE);
  const mine=src=>{ if(nav) remember(client,{cache:CACHE,version:VERSION,build:BUILD,source:src}); };
  let buf=await verifiedMatch(cur,a);
  if(buf&&await currentComplete(cur)){ mine('current'); return resp(buf,a,'current:'+VERSION); }
  fullMemo={t:0,ok:false};
  if(await repairCurrent(nav?6000:8000)){ buf=await verifiedMatch(await openIf(CACHE),a); if(buf){ mine('current'); return resp(buf,a,'current:'+VERSION); } }
  const prev=await previousValid();
  if(prev){ const pa=prev.meta.assets.find(x=>x.path===path); const pb=pa&&await verifiedMatch(prev.cache,pa);
    if(pb){ if(nav) remember(client,{cache:prev.name,version:prev.meta.version,build:prev.meta.build,source:'previous'}); return resp(pb,pa,'previous:'+prev.meta.version); } }
  if(buf){ mine('partial'); return resp(buf,a,'partial:'+VERSION); }
  return nav?recoveryPage():Response.error();
}
// Αυτοτελής οθόνη ανάκτησης (δεν εξαρτάται από το index.html, που μπορεί να λείπει)
function recoveryPage(){
  const html=`<!DOCTYPE html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0B0B0D"><title>Aurum — ανάκτηση</title>
<style>html,body{margin:0;background:#0B0B0D;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
.w{padding:calc(env(safe-area-inset-top) + 32px) calc(env(safe-area-inset-right) + 24px) calc(env(safe-area-inset-bottom) + 24px) calc(env(safe-area-inset-left) + 24px);max-width:520px;margin:0 auto}
h1{font-size:24px;font-weight:600;letter-spacing:.04em;color:#E6C28A;margin:0 0 16px}p{font-size:16px;line-height:1.5;color:#D8D8DE;margin:0 0 14px}
button{background:#E6C28A;color:#1A1408;border:0;border-radius:12px;font-size:16px;font-weight:600;letter-spacing:.5px;padding:14px 20px;margin-top:8px;width:100%}
button:disabled{opacity:.55}#m{color:#fff;min-height:24px;margin-top:16px}</style></head><body><div class="w">
<h1>Aurum</h1>
<p>Η εφαρμογή δεν μπορεί να ανοίξει, γιατί δεν υπάρχει πλήρης και επαληθευμένη τοπική έκδοση των αρχείων της.</p>
<p>Τα οικονομικά σου δεδομένα και τα αντίγραφα ασφαλείας δεν επηρεάζονται· βρίσκονται στη βάση δεδομένων της συσκευής.</p>
<p>Συνδέσου στο διαδίκτυο και πάτησε «ΝΕΑ ΠΡΟΣΠΑΘΕΙΑ».</p>
<button id="recRetry">ΝΕΑ ΠΡΟΣΠΑΘΕΙΑ</button><div id="m" role="status"></div></div>
<script>
const b=document.getElementById('recRetry'), m=document.getElementById('m'), sw=navigator.serviceWorker;
const ask=(w,msg,ms)=>new Promise((res,rej)=>{ if(!w){ rej(new Error('-')); return; } const ch=new MessageChannel(), t=setTimeout(()=>rej(new Error('timeout')),ms);
  ch.port1.onmessage=e=>{ clearTimeout(t); res(e.data); }; try{ w.postMessage(msg,[ch.port2]); }catch(err){ clearTimeout(t); rej(err); } });
// στον συντονισμό των σελίδων η οθόνη ανάκτησης απαντά «ασφαλής» (δεν έχει στοιχεία προς αποθήκευση)
if(sw){ sw.addEventListener('message',e=>{ const d=e.data||{}; if(d.type==='pwa-ask'&&e.ports&&e.ports[0]) e.ports[0].postMessage({reqId:d.reqId,safe:true,ver:null,id:'recovery'}); }); try{ sw.startMessages(); }catch(_){} }
function cmpVer(a,b){ const x=String(a||'').split('.').map(n=>parseInt(n,10)||0), y=String(b||'').split('.').map(n=>parseInt(n,10)||0);
  for(let i=0;i<Math.max(x.length,y.length);i++){ const d=(x[i]||0)-(y[i]||0); if(d) return d>0?1:-1; } return 0; }
const validVer=v=>typeof v==='string'&&/^\\d+(\\.\\d+)*$/.test(v);   // (μέσα σε πρότυπο κειμένου: διπλή ανάστροφη κάθετος)
const SELF=${JSON.stringify(VERSION)};   // έκδοση του Service Worker που παρήγαγε αυτή την οθόνη
const settled=(w,ms)=>new Promise(res=>{ if(!w||w.state!=='installing'){ res(w); return; } const t=setTimeout(()=>res(null),ms);
  w.addEventListener('statechange',()=>{ if(w.state!=='installing'){ clearTimeout(t); res(w.state==='redundant'?null:w); } }); });
const activated=(reg,w,ms)=>new Promise(res=>{ if(w.state==='activated'){ res(true); return; } const t=setTimeout(()=>res(w.state==='activated'),ms);
  w.addEventListener('statechange',()=>{ if(w.state==='activated'||w.state==='redundant'){ clearTimeout(t); res(w.state==='activated'); } }); });
b.onclick=async()=>{
  b.disabled=true; m.textContent='Γίνεται προετοιμασία για χρήση χωρίς σύνδεση…';
  let ok=false, msg='Η προετοιμασία δεν ολοκληρώθηκε. Συνδέσου στο διαδίκτυο και δοκίμασε ξανά.';
  try{
    const reg=sw&&await sw.getRegistration();
    // 1. επισκευή της τρέχουσας έκδοσης (επαληθευμένα αρχεία)
    if(reg&&reg.active){ try{ ok=!!(await ask(reg.active,{type:'repair'},30000)).ok; }catch(e){} }
    // 2. η έκδοση δεν υπάρχει πια στον διακομιστή: νεότερος Service Worker (σε αναμονή, σε εγκατάσταση ή μετά από έλεγχο)
    if(!ok&&reg){
      m.textContent='Αναζήτηση νεότερης έκδοσης…';
      let w=reg.waiting||reg.installing;
      if(!w){ try{ await reg.update(); }catch(e){} w=reg.installing||reg.waiting; }
      w=await settled(w,60000);
      if(w&&w.state==='installed'){
        // 2α. ποτέ παλαιότερη έκδοση: σύγκριση με την εγκατεστημένη (ενεργή)· αν δεν είναι γνωστή η έκδοση του υποψηφίου, καμία ενεργοποίηση
        const cs=await ask(w,{type:'status'},15000).catch(()=>null), as=reg.active?await ask(reg.active,{type:'status'},15000).catch(()=>null):null;
        const cv=cs&&validVer(cs.version)?cs.version:null, av=as&&validVer(as.version)?as.version:null;
        // πρόσθετο όριο: η έκδοση του Service Worker που παρήγαγε αυτή την οθόνη
        const floor=av&&cmpVer(av,SELF)>0?av:SELF;
        // 2β. συντονισμός: απαιτείται ΕΓΚΥΡΗ καταγραφή όπου κάθε άλλη σελίδα είναι ρητά ασφαλής ή επιβεβαιωμένα κλειστή
        const coordOk=async x=>{ const id='recovery-'+Date.now()+'-'+Math.random().toString(36).slice(2), c=await ask(x,{type:'coord',reqId:id,ms:6000},12000).catch(()=>null);
          if(!c||typeof c!=='object'||c.reqId!==id||c.error||!Array.isArray(c.clients)) return null;
          return c.clients.every(y=>y&&(y.state==='safe'||y.state==='closed')); };
        let co=null;
        const known=!reg.active||!!av;
        if(cv&&known&&cmpVer(cv,floor)>=0) for(const x of [reg.active,w]){ if(!x) continue; co=await coordOk(x); if(co!==null) break; }
        if(!cv) msg='Δεν ήταν δυνατό να επιβεβαιωθεί η έκδοση που διαθέτει ο διακομιστής. Δοκίμασε ξανά αργότερα.';
        else if(cmpVer(cv,floor)<0) msg='Ο διακομιστής διαθέτει την έκδοση '+cv+', παλαιότερη από την εγκατεστημένη '+floor+'. Η εφαρμογή δεν επιστρέφει σε παλαιότερη έκδοση· δοκίμασε ξανά όταν δημοσιευτεί η '+floor+' ή νεότερη.';
        else if(!known) msg='Δεν ήταν δυνατό να επιβεβαιωθεί η έκδοση της εγκατεστημένης εφαρμογής, οπότε δεν είναι βέβαιο ότι η '+cv+' είναι νεότερη. Η νέα έκδοση δεν ενεργοποιήθηκε· δοκίμασε ξανά.';
        else if(co!==true) msg=co===false?'Υπάρχει άλλη ανοιχτή σελίδα της εφαρμογής με εργασία σε εξέλιξη ή που δεν απαντά. Ολοκλήρωσε ή κλείσε την και δοκίμασε ξανά.'
          :'Δεν ήταν δυνατός ο έλεγχος των άλλων ανοιχτών σελίδων της εφαρμογής. Η νέα έκδοση δεν ενεργοποιήθηκε· δοκίμασε ξανά.';
        else{
          // ο νέος Service Worker επαληθεύει (ή επισκευάζει με επαλήθευση) όλα τα αρχεία του και μόνο τότε ενεργοποιείται
          const r=await ask(w,{type:'skipWaiting'},30000).catch(()=>null);
          if(r&&r.unknown) msg='Δεν ήταν δυνατό να επιβεβαιωθεί η έκδοση της εγκατεστημένης εφαρμογής. Η νέα έκδοση δεν ενεργοποιήθηκε· δοκίμασε ξανά.';
          else if(r&&r.older) msg='Η διαθέσιμη έκδοση είναι παλαιότερη από την εγκατεστημένη και δεν ενεργοποιείται.';
          if(r&&r.ok&&await activated(reg,w,30000)){ const s=await ask(w,{type:'status'},15000).catch(()=>null); ok=!!(s&&s.ok&&reg.active===w); }
        }
      }
    }
  }catch(e){}
  if(ok){ location.reload(); return; }   // μία ανανέωση, μόνο μετά από επιβεβαιωμένη επιτυχία
  b.disabled=false; m.textContent=msg;
};
<\/script></body></html>`;
  return new Response(html,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Oikonomika-Source':'recovery'}});
}
// Συντονισμός: ερώτηση σε ΚΑΘΕ ανοιχτή σελίδα της εφαρμογής (αυτού του πεδίου), εκτός από αυτή που ρωτά.
// Κάθε αίτημα έχει δικό του αναγνωριστικό και δικό του κανάλι ανά σελίδα· καθυστερημένες απαντήσεις παλαιότερων αιτημάτων αγνοούνται.
// Καταστάσεις: safe (ρητή απάντηση), busy, noreply (δεν απάντησε εγκαίρως), closed (έκλεισε στο μεταξύ — δεν μετρά).
// σελίδα της εφαρμογής = μόνο η βασική διαδρομή ή το index.html αυτού του φακέλου (όχι άλλες εφαρμογές σε υποφακέλους ή αλλού)
function isAppClient(c){ try{ const u=new URL(c.url); return u.origin===SCOPE.origin&&(u.pathname===SCOPE.pathname||u.pathname===SCOPE.pathname+'index.html'); }catch(e){ return false; } }
// Καταστάσεις: safe (ρητή, έγκυρη απάντηση), busy, invalid (άκυρη απάντηση), error (αποτυχία επικοινωνίας), noreply (εκπρόθεσμη/καμία),
// closed (ΜΟΝΟ όταν νεότερη επιτυχής καταγραφή των ανοιχτών σελίδων δείχνει ότι η σελίδα έκλεισε). Ασφαλείς: μόνο safe και closed.
// Αν η αρχική καταγραφή αποτύχει, το αίτημα απορρίπτεται (σφάλμα) — δεν υπάρχει «κενή λίστα».
async function coord(fromId,reqId,ms){
  const all=()=>self.clients.matchAll({type:'window',includeUncontrolled:true});
  const list=(await all()).filter(c=>isAppClient(c)&&c.id!==fromId);
  const res=list.map(c=>({id:c.id,url:c.url,visibility:c.visibilityState,state:'pending'}));
  if(list.length) await new Promise(done=>{
    const t0=Date.now(); let iv=0, fin=false;
    const check=()=>{ if(fin) return; const pend=res.some(r=>r.state==='pending'), err=res.some(r=>r.state==='error');
      if(!pend&&(!err||Date.now()-t0>ms)){ fin=true; clearInterval(iv); done(); } };
    list.forEach((c,i)=>{ const r=res[i], ch=new MessageChannel();
      ch.port1.onmessage=ev=>{ const x=ev.data; if(!x||typeof x!=='object'||x.reqId!==reqId||r.state!=='pending') return;
        r.state=typeof x.safe!=='boolean'?'invalid':x.safe?'safe':'busy'; r.ver=typeof x.ver==='string'?x.ver:null; check(); };
      try{ c.postMessage({type:'pwa-ask',reqId,version:VERSION},[ch.port2]); }catch(e){ r.state='error'; r.error=String(e&&e.message||e); }
    });
    iv=setInterval(async()=>{
      try{ const open=new Set((await all()).map(c=>c.id));
        for(const r of res) if((r.state==='pending'||r.state==='error')&&!open.has(r.id)) r.state='closed'; }catch(e){}   // αποτυχία καταγραφής: καμία αλλαγή
      if(Date.now()-t0>ms) for(const r of res) if(r.state==='pending') r.state='noreply';
      check();
    },200);
    check();
  });
  return {reqId,clients:res};
}
self.addEventListener('message',e=>{
  const d=e.data||{}, port=e.ports&&e.ports[0];
  const reply=o=>{ try{ port&&port.postMessage(o); }catch(_){} };
  // Ενεργοποίηση μετά από «ΕΝΗΜΕΡΩΣΗ»: ΜΟΝΟ αν τα αρχεία της νέας έκδοσης επαληθεύονται πλήρως (ή επισκευάζονται με επαλήθευση).
  // Η επαλήθευση γίνεται ΠΡΙΝ την ενεργοποίηση, γιατί μετά δεν μπορεί να αναιρεθεί: με την ενεργοποίηση ο περιηγητής
  // περνά αυτόματα όλες τις ήδη ελεγχόμενες σελίδες στον νέο Service Worker, ακόμη και χωρίς clients.claim().
  // Ποτέ αναγκαστική ενεργοποίηση έκδοσης παλαιότερης από την ενεργή (η φυσιολογική ενεργοποίηση όταν κλείσουν όλες οι σελίδες
  // ανήκει στον κύκλο ζωής του περιηγητή και δεν μπορεί να εμποδιστεί από τον κώδικα).
  // (30.6) ένα αίτημα ενεργοποίησης τη φορά· κατά τη διάρκειά του κανένα παράλληλο αίτημα επισκευής (περιμένει να τελειώσει)
  if(d.type==='skipWaiting'){
    // 31.2: αν υπάρχει ήδη εργασία ενεργοποίησης σε εξέλιξη, το νέο αίτημα την περιμένει — ΚΑΜΙΑ δεύτερη επαλήθευση/επισκευή
    // ή δεύτερη κλήση self.skipWaiting(). Η εργασία δεν περιμένει ποτέ αίτημα αυτού του Service Worker (ούτε repair/status), άρα
    // δεν μπορεί να περιμένει τον εαυτό της. Μόλις ολοκληρωθεί (επιτυχία ή αποτυχία) η εργασία καθαρίζει: νέα προσπάθεια = νέα εργασία.
    if(!skipping){
      const job=(async()=>{
        // υπάρχει ενεργός: η έκδοσή του ΠΡΕΠΕΙ να επιβεβαιωθεί (λήξη χρόνου, null, κενή ή άκυρη απάντηση = άγνωστη → άρνηση)
        const a=self.registration.active; let av=null;
        if(a){ try{ const s=await askWorker(a,{type:'status'},10000); av=s&&validVer(s.version)?s.version:null; }catch(err){}
          if(!av) return {ok:false,unknown:true,version:VERSION,build:BUILD}; }
        if(av&&cmpVer(VERSION,av)<0) return {ok:false,older:true,version:VERSION,build:BUILD,active:av};
        let ok=(await verifyCache(await openIf(CACHE))).ok; if(!ok) ok=await repairCurrent(8000);
        if(ok) await self.skipWaiting();
        return {ok,version:VERSION,build:BUILD};
      })().catch(err=>({ok:false,version:VERSION,build:BUILD,error:String(err)}));
      skipping=job; job.then(()=>{ if(skipping===job) skipping=null; });   // μόνο όσο εκτελείται: μετά, κάθε αίτημα (π.χ. repair) λειτουργεί κανονικά
    }
    e.waitUntil(skipping.then(reply)); return; }
  if(d.type==='status') e.waitUntil(status().then(reply,err=>reply({version:VERSION,build:BUILD,ok:false,error:String(err)})));
  if(d.type==='repair') e.waitUntil((skipping?skipping.then(()=>status()):repairCurrent(15000).then(()=>status())).then(reply,err=>reply({version:VERSION,build:BUILD,ok:false,error:String(err)})));
  if(d.type==='whoami'){ const id=e.source&&e.source.id; reply({id:id||null,src:(id&&clientSrc.get(id))||null,version:VERSION,build:BUILD}); }
  if(d.type==='coord') e.waitUntil(coord(e.source&&e.source.id,String(d.reqId||''),Math.min(Math.max(+d.ms||6000,500),15000)).then(reply,err=>reply({reqId:d.reqId,error:String(err)})));
});
async function status(){
  const cache=await openIf(CACHE);
  const v=await verifyCache(cache), meta=await readMeta(cache), prev=await previousValid();
  return {version:VERSION,build:BUILD,cache:CACHE,ok:v.ok,files:v.files,total:ASSETS.reduce((s,a)=>s+a.size,0),
    installedAt:meta&&meta.installedAt||null,updatedAt:meta&&meta.updatedAt||null,activatedAt:meta&&meta.activatedAt||null,
    repairedAt:meta&&meta.repairedAt||null,installedOver:meta&&meta.installedOver||null,activationOk,
    prev:prev?{version:prev.meta.version,build:prev.meta.build,cache:prev.name,activatedAt:prev.meta.activatedAt||null,ok:true}:null};
}
