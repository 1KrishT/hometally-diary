// Installation is browser-managed. A dismissed strip never removes the Settings option.
const displayMode=window.matchMedia?.('(display-mode: standalone)');
let installEvent=null,installed=false,installDismissed=false,hasUpdate=false;
try{if(!demo)installDismissed=sessionStorage.getItem('ht-dismiss-install')==='yes'}catch{}
function standalone(){
 return installed||displayMode?.matches===true||navigator.standalone===true
}
function installLabel(){
 return t('ऐप इंस्टॉल करें','Install App')
}
function installUI(){
 const done=standalone();
 const strip=$('#installStrip');
 strip.innerHTML=!done&&installEvent&&!installDismissed?
  btn('install',ic('install',22)+t('होम स्क्रीन पर ऐप की तरह जोड़ें','Install App'),'offer')+
  iconBtn('dismiss-install','x',t('अभी नहीं','Not now')):'';
 if(done){
  modal.querySelector('[data-act="install"]')?.remove();
  if(modal.open&&modal.querySelector('.install-steps'))modal.close()
 }
}
function manualInstall(){
 const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const steps=ios?[
  t('Safari में शेयर बटन पर टैप करें।','Tap Share in Safari.'),
  t('“होम स्क्रीन पर जोड़ें” चुनें और “जोड़ें” दबाएं।','Choose “Add to Home Screen”, then tap “Add”.')
 ]:[
  t('Chrome में ऊपर तीन डॉट वाला मेन्यू खोलें।','Open the three-dot menu in Chrome.'),
  t('“होम स्क्रीन पर जोड़ें” या “ऐप इंस्टॉल करें” चुनें और “इंस्टॉल करें” दबाएं।','Choose “Add to Home screen” or “Install app”, then confirm “Install”.')
 ];
 show(installLabel(),'<ol class="install-steps">'+steps.map(step=>'<li>'+step+'</li>').join('')+'</ol>'+btn('settings',t('वापस','Back'),'soft wide'))
}
async function requestInstall(){
 if(standalone()){installUI();return}
 if(!installEvent){manualInstall();return}
 const prompt=installEvent;
 installEvent=null;
 try{
  // No asynchronous work before prompt(): keep the original tap activation.
  const outcome=prompt.prompt();
  if(modal.open)modal.close();
  installUI();
  const choice=await outcome||await prompt.userChoice;
  if(choice?.outcome==='accepted')installed=true;
  installUI()
 }catch{
  installUI();
  if(!standalone())manualInstall()
 }
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 if(!standalone()){installEvent=event;installUI()}
});
window.addEventListener('appinstalled',()=>{
 installed=true;installEvent=null;installUI()
});
displayMode?.addEventListener?.('change',installUI);

function updateUI(){
 $('#updateNotice').innerHTML=hasUpdate?
  '<div><span>'+t('नया अपडेट उपलब्ध है','Update available')+' •</span>'+
  btn('refresh',t('रीफ्रेश करें','Refresh'))+
  iconBtn('dismiss-update','x',t('बंद करें','Dismiss'))+'</div>':''
}
function registerWorker(){
 if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
 const service=navigator.serviceWorker;
 let controller=service.controller;
 service.addEventListener('controllerchange',()=>{
  if(controller&&service.controller&&controller!==service.controller){
   hasUpdate=true;updateUI()
  }
  controller=service.controller
 });
 service.register('./sw.js',{scope:'./'}).catch(()=>{
  if(!service.controller&&navigator.onLine)toast(t('ऑफ़लाइन सेव नहीं हुआ। दोबारा खोलें।','Offline setup failed. Reopen while connected.'))
 })
}
window.addEventListener('load',registerWorker,{once:true});

// Only the bill preview needs network guidance. Calls and local actions stay enabled.
function updateOfflineBill(){
 const note=modal.querySelector('.offline-note');
 if(!note||!modal.open)return;
 const offline=!navigator.onLine;
 note.hidden=!offline;
 note.textContent=offline?t('इंटरनेट बंद है — फोटो सेव कर लें, नेटवर्क आने पर WhatsApp भेज दें',"You're offline — save the bill photo now and send on WhatsApp once back online"):'';
 const share=modal.querySelector('[data-act="send"]');
 const extraSave=modal.querySelector('.offline-save');
 if(offline&&share&&!extraSave){
  share.insertAdjacentHTML('afterend',savePhotoButton());
  share.nextElementSibling.classList.add('offline-save');
  share.nextElementSibling.onclick=share.saveOffline
 }else if(!offline)extraSave?.remove()
}
window.addEventListener('online',updateOfflineBill);
window.addEventListener('offline',updateOfflineBill);
window.addEventListener('pageshow',updateOfflineBill);
