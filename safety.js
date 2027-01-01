// A synchronous primary and mirror survive reloads. IndexedDB keeps earlier
// versions independently of localStorage. Neither store leaves this device.
const MIRROR=KEY+'-copy',ARCHIVE=KEY+'-history';
let lastRaw=null,recovering=false,mirrorOK=false,recovered=false,database=null;
let pendingHistory=[],historyOpening=false;
let historyOK=false,revisionQueue=Promise.resolve(),writeConflict=false;
let folder=null,folderState='',folderQueue=Promise.resolve(),persistAttempted=false;
const pack=list=>JSON.stringify({version:2,services:list});
function unpack(raw){
 if(!raw)return null;
 try{return validate(JSON.parse(raw))}catch{return null}
}
function rememberSelection(){
 if(!demo&&selected)try{localStorage.setItem(KEY+'-service',selected)}catch{}
}
function startService(list){
 let id;
 try{id=localStorage.getItem(KEY+'-service')}catch{}
 return (list.find(s=>s.id===id&&!s.stopped)||list.find(s=>!s.stopped)||list[0])?.id
}
const checkpoint=KEY+'-protected',upgrade=KEY+'-original';
function verifiedCopy(k,raw){
 if(!unpack(raw))throw Error('Unreadable copy');
 localStorage.setItem(k,raw);
 if(localStorage.getItem(k)!==raw)throw Error('Copy not verified')
}
function stampCopy(kind){
 try{localStorage.setItem(KEY+'-'+kind,Date.now().toString())}catch{}
}
function backupStatus(){
 const lines=[];
 for(const [kind,label] of [['local',t('इस डिवाइस पर कॉपी','Device copy')],['folder',t('फ़ोल्डर में कॉपी','Folder backup')],['export',t('डाउनलोड शुरू किया','Download requested')]]){
  try{
   const time=+localStorage.getItem(KEY+'-'+kind);
   if(time)lines.push(label+' · '+new Date(time).toLocaleString(t('hi-IN','en-IN'),{dateStyle:'medium',timeStyle:'short'}))
  }catch{}
 }
 return lines.length?'<small class="backup-times">'+lines.join('<br>')+'</small>':''
}
function openHistory(name=ARCHIVE){
 try{
  if(!window.indexedDB)return null;
  const request=indexedDB.open(name,1);
  return new Promise(resolve=>{
   request.onupgradeneeded=()=>{
    request.result.createObjectStore('copies');
    request.result.createObjectStore('options')
   };
   request.onsuccess=()=>resolve(request.result);
   request.onblocked=request.onerror=()=>resolve(null)
  })
 }catch{return null}
}
function transact(store,mode,fn){
 return new Promise((resolve,reject)=>{
  const tx=database.transaction(store,mode);
  tx.onabort=tx.onerror=()=>reject(tx.error);
  const result=fn(tx.objectStore(store));
  tx.oncomplete=()=>resolve(result?.result)
 })
}
function keepHistory(raw,previous,reason,important=false){
 if(!raw)return;
 if(historyOpening){pendingHistory.push([raw,previous,reason,important]);return}
 if(!database)return;
 const stamp=Date.now(),day=key(new Date(stamp));
 revisionQueue=revisionQueue.then(async()=>{
  await transact('copies','readwrite',store=>{
   const entry={time:stamp,raw};
   if(localStorage.getItem(KEY)===raw){
    store.put(entry,'latest');
    store.put(entry,'day-'+day)
   }
   if(previous&&previous!==raw){
    const prior={time:stamp,raw:previous,reason};
    const mark=String(stamp)+'-'+uid();
    store.put(prior,'before-'+mark);
    if(important)store.put(prior,'safe-'+mark)
   }
   const keys=store.getAllKeys();
   keys.onsuccess=()=>{
    for(const [prefix,n] of [['day-',30],['before-',15],['safe-',10]]){
     for(const k of keys.result.filter(k=>k.startsWith(prefix)).slice(0,-n))store.delete(k)
    }
   }
  });
  historyOK=true
 }).catch(()=>{historyOK=false;storageWarning()})
}
function storageWarning(){
 const node=$('#protection');
 if(!node)return;
 node.textContent=demo||recovering?'':folderState==='error'?
  t('फ़ोल्डर में कॉपी नहीं बनी। सेटिंग्स में फ़ोल्डर फिर चुनें।','Folder backup paused. Choose the folder again in Settings.'):
  !storageError&&!mirrorOK&&!historyOK?t('एक ही कॉपी बची है। सेटिंग्स में हिसाब की कॉपी सेव करें।','Only one copy is available. Save a backup in Settings.'):''
}
function mirror(raw){
 try{localStorage.setItem(MIRROR,raw);mirrorOK=localStorage.getItem(MIRROR)===raw;if(mirrorOK)stampCopy("local")}
 catch{mirrorOK=false}
}
function requestProtection(){
 if(persistAttempted||!navigator.storage?.persist)return;
 persistAttempted=true;
 try{navigator.storage.persist().catch(()=>{})}catch{}
}
async function upgradeFolder(){
 const old=await openHistory(OLD+'-history');
 if(!old)return;
 try{
  const previous=await new Promise((resolve,reject)=>{
   const tx=old.transaction('options','readonly'),request=tx.objectStore('options').get('folder');
   tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error)
  });
  if(!previous?.handle||folder)return;
  // Keep the user's chosen parent folder but never overwrite files from v1.
  const config={handle:previous.handle,name:'HomeTally-'+uid()};
  await transact('options','readwrite',store=>store.add(config,'folder'));
  folder=config
 }finally{old.close()}
}
async function previousHistory(){
 const old=await openHistory(OLD+'-history');
 if(!old)return [];
 try{
  return await new Promise((resolve,reject)=>{
   const tx=old.transaction('copies','readonly'),rows=tx.objectStore('copies').getAll();
   tx.oncomplete=()=>resolve(rows.result);tx.onabort=()=>reject(tx.error)
  })
 }finally{old.close()}
}
function initializeRecords(){
 if(demo){data=real=sample();selected=data[0]?.id;month=currentPeriod();return Promise.resolve()}
 let primary=null,spare=null,old=null,original=null,protectedCopy=null,started=false;
 try{
  hi=localStorage.getItem('ht-lang')!=='en';
  lastRaw=localStorage.getItem(KEY);
  primary=unpack(lastRaw);
  spare=localStorage.getItem(MIRROR);
  started=!!localStorage.getItem(KEY+'-active');
  protectedCopy=localStorage.getItem(checkpoint);
  original=localStorage.getItem(upgrade);
  if(!started&&!lastRaw&&!spare){
   const a=localStorage.getItem(OLD),b=localStorage.getItem(OLD+'-copy');
   old=unpack(a)?a:b||a
  }
 }catch{storageError=true}
 const start=lastRaw;
 const open=openHistory();historyOpening=Boolean(open);
 function finish(records){
  data=records;real=records;selected=startService(data);
  const next=pack(data);
  try{
   if(localStorage.getItem(KEY)!==lastRaw)throw Error();
   if(old&&unpack(old)&&!original)verifiedCopy(upgrade,old);
   if(lastRaw!==next)verifiedCopy(KEY,next);
   localStorage.setItem(KEY+'-active','1');
   lastRaw=next;storageError=false;
   if(spare!==next)mirror(next);else mirrorOK=true
  }catch{storageError=true}
 }
 if(primary)finish(primary);
 else if(open){recovering=true;data=real=[]}
 else if(unpack(spare)){recovered=true;finish(unpack(spare))}
 else if(unpack(old))finish(unpack(old));
 else if(unpack(protectedCopy)||unpack(original))finish(unpack(protectedCopy)||unpack(original));
 else if(!storageError&&!started&&!old&&lastRaw===null&&spare===null)finish(defaults());
 else{storageError=true;data=real=[]}
 if(!open)return;
 return open.then(async db=>{
  database=db;
  if(db)db.onversionchange=()=>{db.close();database=null;historyOK=false;storageWarning()};
  let latest=null,failed=!db;
  if(db)try{
   latest=await transact('copies','readonly',s=>s.get('latest'));
   historyOK=true
  }catch{failed=true}
  if(recovering){
   let restored=unpack(spare)||unpack(latest?.raw);
   if(!restored&&db){
    try{
     const old=await listCopies();
     restored=unpack(old[0]?.raw)
    }catch{failed=true}
   }
   if(!restored&&!started&&!unpack(old)&&db){
    try{
     const versions=await previousHistory();
     old=versions.sort((a,b)=>b.time-a.time).find(e=>unpack(e.raw))?.raw||old;
     if(versions.length&&!old)failed=true
    }catch{failed=true}
   }
   restored??=unpack(protectedCopy)||unpack(original)||unpack(old);
   let current=start;
   try{current=localStorage.getItem(KEY)}catch{failed=true}
   if(current!==start){
    lastRaw=current;restored=unpack(current);failed=true
   }
   if(restored){recovered=true;finish(restored)}
   else if(!failed&&!storageError&&!started&&!old&&start===null&&spare===null&&!latest)finish(defaults());
   else if(!db&&!storageError&&!started&&!old&&start===null&&spare===null)finish(defaults());
   else storageError=true;
   recovering=false;render();
   if(recovered)toast(t('कॉपी से हिसाब वापस आ गया','Diary recovered from a saved copy'))
  }
  historyOpening=false;
  const pending=pendingHistory.splice(0);
  if(pending.length)for(const args of pending)keepHistory(...args);
  else if(!storageError&&db&&lastRaw&&latest?.raw!==lastRaw){
   keepHistory(lastRaw,unpack(latest?.raw)?latest.raw:null,t('पिछला हिसाब','Previous diary'),true)
  }
  if(db)try{
   folder=await transact('options','readonly',s=>s.get('folder'));
   if(!folder&&!started&&old&&!storageError)await upgradeFolder();
   if(folder&&!storageError&&lastRaw)writeFolder(lastRaw)
  }catch{folderState='error'}
  storageWarning()
 })
}
async function clearDatabase(name){
 if(!window.indexedDB)return true;
 const db=name===ARCHIVE&&database?database:await openHistory(name);
 if(!db)return false;
 const ok=await new Promise(resolve=>{
  try{
   const tx=db.transaction(['copies','options'],'readwrite');
   tx.objectStore('copies').clear();tx.objectStore('options').clear();
   tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>resolve(false)
  }catch{resolve(false)}
 });
 if(name===ARCHIVE)database=db;else db.close();
 return ok
}
async function prepareDataReset(){
 if(demo)return;
 const hasData=JSON.stringify(data)!==JSON.stringify(defaults());
 if(hasData){
  show(t('आख़िरी कॉपी सेव हो रही है','Saving the final backup'),'<p>'+t('डाउनलोड शुरू हो रहा है। इसे पूरा होने दें।','Starting the download. Let it finish.')+'</p>');
  if(!exportDiary(true)){
   show(t('कॉपी सेव नहीं हुई','Backup did not start'),'<p>'+t('डेटा रीसेट नहीं किया। डाउनलोड की अनुमति जाँचकर फिर कोशिश करें।','No data was reset. Check download permissions and try again.')+'</p>'+btn('settings',t('वापस','Back'),'soft wide'));return
  }
  await new Promise(resolve=>setTimeout(resolve,800));
  if(!modal.open)return
 }
 confirmDialog(t('पक्का रीसेट करें?','Confirm reset?'),t('सिर्फ़ पहली पाँच सेवाएं बचेंगी।','Only the five default services will remain.'),t('रीसेट करें','Reset all'),resetDiary)
}
async function resetDiary(){
 if(demo)return;
 show(t('रीसेट हो रहा है','Resetting'),'<p>'+t('पुरानी कॉपी और सेव किया हुआ हिसाब हटाया जा रहा है।','Clearing the old diary and saved copies.')+'</p>');
 const previousFolder=folder;folder=null;folderState='';
 try{await folderQueue}catch{}
 try{await revisionQueue}catch{}
 const names=[...new Set([ARCHIVE,OLD+'-history'])];
 for(const name of names){
  if(await clearDatabase(name))continue;
  folder=previousFolder;folderState=previousFolder?'error':'';
  show(t('रीसेट पूरा नहीं हुआ','Reset did not finish'),'<p>'+t('पुरानी कॉपी हट नहीं सकी। दूसरी खुली HomeTally विंडो बंद करके फिर कोशिश करें। डाउनलोड की गई सुरक्षा कॉपी सुरक्षित है।','Earlier copies could not be cleared. Close other HomeTally tabs and try again. The downloaded safety copy is safe.')+'</p>'+btn('settings',t('वापस','Back'),'soft wide'));return
 }
 try{
  for(const name of [KEY,MIRROR,checkpoint,upgrade,KEY+'-active',KEY+'-service',KEY+'-local',KEY+'-folder',KEY+'-export',OLD,OLD+'-copy',OLD+'-active',OLD+'-service',OLD+'-local',OLD+'-folder',OLD+'-export'])localStorage.removeItem(name)
 }catch{
  show(t('रीसेट पूरा नहीं हुआ','Reset did not finish'),'<p>'+t('ब्राउज़र ने पुराना हिसाब मिटाने की अनुमति नहीं दी। डाउनलोड की गई सुरक्षा कॉपी सुरक्षित है।','The browser did not allow the saved diary to be cleared. The downloaded safety copy is safe.')+'</p>'+btn('settings',t('वापस','Back'),'soft wide'));return
 }
 lastRaw=null;recovering=false;storageError=false;mirrorOK=false;historyOK=false;recovered=false;writeConflict=false;pendingHistory=[];
 if(!database)database=await openHistory();
 if(database)database.onversionchange=()=>{database?.close();database=null;historyOK=false;storageWarning()};
 const ok=change(t('हिसाब रीसेट हुआ','Diary reset'),()=>{data=defaults();selected=data[0]?.id;month=currentPeriod()},true);
 if(!ok){storageError=true;show(t('रीसेट पूरा नहीं हुआ','Reset did not finish'),'<p>'+t('सुरक्षा कॉपी डाउनलोड हुई है। जगह खाली करके फिर कोशिश करें।','The safety copy was downloaded. Free some storage and try again.')+'</p>'+btn('settings',t('वापस','Back'),'soft wide'));return}
 folder=null;folderState='';hideToast();render();toast(t('हिसाब रीसेट हुआ','Diary reset'))
}
function save(reason='',important=false){
 if(demo)return true;
 writeConflict=false;
 if(storageError||recovering)return false;
 try{
  const previous=lastRaw;
  if(localStorage.getItem(KEY)!==previous){writeConflict=true;return false}
  if(important&&previous&&unpack(previous))verifiedCopy(checkpoint,previous);
  const raw=pack(data);
  if(!unpack(raw))return false;
  localStorage.setItem(KEY,raw);
  if(localStorage.getItem(KEY)!==raw){writeConflict=true;return false}
  lastRaw=raw;real=data;
  mirror(raw);keepHistory(raw,previous,reason,important);writeFolder(raw);
  requestProtection();
  return true
 }catch{return false}
}
async function listCopies(){
 await revisionQueue;
 const entries=database?await transact('copies','readonly',s=>s.getAll()):[];
 try{
  for(const [k,title] of [[checkpoint,t('बड़े बदलाव से पहले','Before major change')],[upgrade,t('अपडेट से पहले','Before upgrade')]]){
   const raw=localStorage.getItem(k);
   if(raw)entries.push({time:0,raw,title})
  }
  if(database&&localStorage.getItem(upgrade))entries.push(...await previousHistory())
 }catch{}
 const seen=new Set([lastRaw]);
 return entries.filter(e=>e&&typeof e.raw==='string').sort((a,b)=>b.time-a.time)
  .filter(e=>{if(seen.has(e.raw)||!unpack(e.raw))return false;seen.add(e.raw);return true})
}
function restorePrompt(raw){
 const list=unpack(raw);
 if(!list)return;
 const names=list.map(nameOf).join(', ')||t('खाली हिसाब','Empty diary');
 const period=today.slice(0,7);
 const bills=list.filter(s=>s.type!=='remind').map(s=>bill(s,period));
 const amount=money(bills.reduce((sum,b)=>sum+Math.round(b.amount*100),0)/100);
 const paid=bills.filter(b=>b.paid).length;
 const summary=fmt(today,{month:'long',year:'numeric'})+' · '+amount+' · '+t(paid+' बिल चुकाए',paid+' paid');
 const note=demo?t('सिर्फ़ डेमो बदलेगा।','Only the demo will change.'):
  t('इस फ़ोन का मौजूदा हिसाब बदल जाएगा।','This will replace the diary on this device.');
 confirmDialog(t('यह हिसाब वापस लाएं?','Restore this diary?'),names+'\n'+summary+'\n\n'+note,t('वापस लाएं','Restore'),()=>replaceAll(list));
 modal.querySelector('p').className='restore-note'
}
async function historySheet(){
 if(demo)return;
 show(t('पुराना हिसाब','Earlier copies'),'<div id="versions" class="stack"></div>');
 const host=$('#versions');
 try{
  const entries=await listCopies();
  if(!host.isConnected||!modal.open)return;
  if(!entries.length)host.textContent=t('पहले बदलाव के बाद पुरानी कॉपी यहाँ मिलेगी।','Your first change will create a recovery copy.');
  for(const e of entries){
   const label=new Date(e.time).toLocaleString(t('hi-IN','en-IN'),{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
   const row=document.createElement('button');
   row.type='button';row.className='soft copy-row';
   const previous=e.reason?t('इससे पहले','Before')+' · '+e.reason:'';
   row.textContent=e.title||label+(previous?'\n'+previous:'');
   row.onclick=()=>{if(row.isConnected&&modal.open&&!demo)restorePrompt(e.raw)};
   host.append(row)
  }
 }catch{host.textContent=t('पुरानी कॉपी नहीं खुली।','Could not read earlier copies.')}
}
function safetyOptions(){
 if(demo)return '';
 const history=btn('history',ic('clock')+t('पुराना हिसाब वापस लाएं','Earlier copies'),'outline');
 const auto=database&&typeof window.showDirectoryPicker==='function'?
  btn('folder',ic('down')+(folder&&folderState!=='error'?t('फ़ोल्डर की कॉपी बंद करें','Stop folder backups'):t('फ़ोल्डर में अपने आप कॉपी रखें','Back up automatically to a folder')),'outline'):'';
 const note=folderState==='error'?t('फ़ोल्डर की अनुमति जाँचें या कॉपी डाउनलोड करें।','Check folder permission or download a backup.'):folderState==='ok'?t('फ़ोल्डर में भी कॉपी सेव है।','A copy is saved in your folder.'):
  t('फ़ोन बदलने या ब्राउज़र का डेटा मिटने पर हिसाब बचाने के लिए एक कॉपी फ़ोन से बाहर भी रखें।','Keep a backup outside this device in case it is lost or browser data is cleared.');
 return backupStatus()+history+auto+'<small class="muted">'+note+'</small>'
}
// A folder is used only after an explicit choice in Settings. One verified file
// per day, inside a unique directory, never overwrites an unrelated user file.
function writeFolder(raw){
 const config=folder;
 if(!config||!raw)return;
 const day=key(new Date());
 folderQueue=folderQueue.then(async()=>{
  if(config!==folder||raw!==lastRaw)return;
  try{
   if(localStorage.getItem(KEY)!==raw)return;
   if(await config.handle.queryPermission({mode:'readwrite'})!=='granted')throw Error();
   const sub=await config.handle.getDirectoryHandle(config.name,{create:true});
   const file=await sub.getFileHandle('HomeTally-'+day+'.json',{create:true});
   if((await (await file.getFile()).text())!==raw){
    const writer=await file.createWritable();
    await writer.write(raw);await writer.close();
    if((await (await file.getFile()).text())!==raw)throw Error()
   }
   if(config===folder){folderState='ok';stampCopy('folder')}
  }catch{if(config===folder)folderState='error'}
  storageWarning()
 })
}
async function chooseFolder(){
 if(demo||!database||!window.showDirectoryPicker)return;
 const stop=folder&&folderState!=='error';
 try{
  if(stop){
   await transact('options','readwrite',s=>s.delete('folder'));
   folder=null;folderState=''
  }else{
   const handle=await window.showDirectoryPicker({mode:'readwrite'});
   if(!modal.open||demo)return;
   const config={handle,name:'HomeTally-'+uid()};
   await transact('options','readwrite',s=>s.put(config,'folder'));
   folder=config;writeFolder(lastRaw);await folderQueue
  }
  storageWarning();
  if(modal.open)settings()
 }catch(err){
  if(err.name!=='AbortError')show(t('फ़ोल्डर नहीं खुला','Folder unavailable'),'<p>'+t('हिसाब की कॉपी अलग से सेव करें।','Save a backup instead.')+'</p>'+btn('settings',t('वापस','Back'),'soft'))
 }
}
