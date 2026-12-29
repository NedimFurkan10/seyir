'use strict';
const cfg=window.SEYIR_FIREBASE||{};
const cloudMode=!!(cfg.projectId&&cfg.apiKey&&cfg.appId);
const gate=document.getElementById('gate'),statusLine=document.getElementById('cloudStatus');
let auth,api,db,ref,stopListener,started=false,cacheKey,onlineReady=false,writing=false,timer,conflict=null,queued=null;
let cache={rev:0,dirty:false,payload:''};
function cloudStatus(s){statusLine.textContent=s}
function block(msg){gate.hidden=false;document.querySelector('#gateMsg').textContent=msg}
function storeCache(){try{localStorage.setItem(cacheKey,JSON.stringify(cache));return true}catch{cloudStatus('Cihazda alan yok. Yedek indir.');return false}}
function persist(){
 const payload=JSON.stringify(state);
 if(!cloudMode){localStorage.setItem('seyir-v1',payload);return}
 if(!started||payload===cache.payload)return;
 cache.payload=payload;cache.dirty=true;storeCache();
 if(!conflict)cloudStatus('Kaydediliyor…');
 clearTimeout(timer);timer=setTimeout(pushArchive,700)
}
function launch(){
 if(started)return;
 started=true;gate.hidden=true;document.body.classList.remove('locked');
 startSeyir();
}
function accept(remote){
 const checked=checkBackup(remote.payload);
 cache={rev:remote.rev,dirty:false,payload:remote.payload};state=checked;storeCache();
 if(started){if(view==='detail'&&!itemBy(selected))nav('home');else render()}
 cloudStatus('Senkronize ✓')
}
function receive(remote){
 if(!remote||remote.rev<=cache.rev)return;
 if(conflict&&remote.rev<=conflict.rev)return;
 if(writing||busy||dialog.open){if(!queued||remote.rev>queued.rev)queued=remote;return}
 if(cache.dirty&&remote.payload!==cache.payload){
  conflict=remote;cloudStatus('İki farklı kayıt var');$('#resolve').hidden=false;return
 }
 accept(remote)
}
function drain(){if(queued&&!writing&&!busy&&!dialog.open){const r=queued;queued=null;receive(r)}}
async function pushArchive(){
 if(!onlineReady||writing||conflict||!cache.dirty)return;
 const {rev,payload}=cache;
 if(new TextEncoder().encode(payload).length>900000){cloudStatus('Arşiv çok büyük. JSON yedeği indir.');return}
 writing=true;let again=false;
 try{
 const other=await api.runTransaction(db,async tx=>{
  const snap=await tx.get(ref),remote=snap.exists()?snap.data():null;
  if((remote?.rev||0)!==rev)return remote||{missing:true};
  tx.set(ref,{payload,rev:rev+1,updatedAt:api.serverTimestamp()});return null
 });
 if(other?.missing){cloudStatus('Bulut kaydı bulunamadı. Yedek indir.');return}
 if(other){queued=other;return}
 cache.rev=rev+1;cache.dirty=cache.payload!==payload;storeCache();again=cache.dirty;
 cloudStatus(again?'Kaydediliyor…':'Senkronize ✓')
 }catch{cloudStatus('Gönderilemedi · Tekrar dene')}
 finally{writing=false;drain();if(again)setTimeout(pushArchive,300)}
}
function resolveArchive(){
 if(!conflict)return;
 showModal(mhead('İki cihazda değişiklik var','Bir sürüm seçmeden önce cihazdaki kaydı yedekleyebilirsin.')+'<div class="actions"><button class="quiet" data-action="export">Cihaz yedeği indir</button><button class="secondary" id="remote">Buluttakini kullan</button><button class="primary" id="local">Bu cihazı kullan</button></div>');
 $('#remote').onclick=()=>{if(!confirm('Bu cihazdaki değişiklikler bulut sürümüyle değiştirilsin mi?'))return;accept(conflict);conflict=null;$('#resolve').hidden=true;closeModal()};
 $('#local').onclick=()=>{if(!confirm('Buluttaki arşiv bu cihazın kaydıyla değiştirilsin mi?'))return;cache.rev=conflict.rev;conflict=null;storeCache();$('#resolve').hidden=true;closeModal();pushArchive()}
}
async function connect(user){
 cacheKey='seyir10:'+cfg.projectId+':'+user.uid;
 ref=api.doc(db,'seyir','archive');
 try{
 const snap=await api.getDocFromServer(ref);
 const saved=JSON.parse(localStorage.getItem(cacheKey)||'null');
 if(saved){try{state=checkBackup(saved.payload);cache=saved}catch{if(saved.dirty)throw Error('invalid pending archive')}}
 if(snap.exists()){
  const remote=snap.data();
  if(!saved||!saved.dirty||saved.payload===remote.payload)accept(remote);else if(saved.rev===remote.rev)cloudStatus('Gönderiliyor…');
  else receive(remote)
 }else{
  if(!saved){state=fresh();state.items.forEach(enrichStarterArtwork);state.lastSync=null}
  cache={rev:0,dirty:true,payload:JSON.stringify(state)};storeCache()
 }
 onlineReady=true;
 stopListener=api.onSnapshot(ref,{includeMetadataChanges:true},s=>{
 if(!s.metadata.hasPendingWrites&&!s.metadata.fromCache&&s.exists())receive(s.data())
 },()=>{onlineReady=false;cloudStatus('Bağlantı kesildi · Yeniden aç')});
 launch();if(cache.dirty)pushArchive()
 }catch(e){
 block(e.code==='permission-denied'?'Bu hesaba arşiv izni verilmemiş. Firebase UID ve kuralları kontrol et.':'Arşiv açılamadı. İnternet bağlantısını ve Firebase ayarlarını kontrol et.');
 $('#exitGate').hidden=false;$('#login').hidden=true
 }
}
async function boot(){
 $('#resolve').onclick=resolveArchive;
 if(!cloudMode){block('Firebase ayarları okunamadı.');return}
 if(location.protocol==='file:'){block('ZIP klasöründeki Baslat.bat dosyasını çalıştır veya GitHub Pages adresini aç.');return}
 try{
 const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-';
 const [app,authSDK,fire]=await Promise.all(['app','auth','firestore'].map(n=>import(base+n+'.js')));
 api=fire;const project=app.initializeApp(cfg);auth=authSDK.getAuth(project);db=fire.getFirestore(project);
 const leave=async()=>{
 if((cache.dirty||writing)&&!confirm('Henüz gönderilmemiş değişikliklerin var. Bu tarayıcıda bekletip çıkmak istiyor musun?'))return;
 if(stopListener)stopListener();if(cacheKey&&!cache.dirty&&!writing)localStorage.removeItem(cacheKey);await authSDK.signOut(auth);location.reload()
 };
 $('#logout').onclick=leave;$('#exitGate').onclick=leave;
 $('#login').onsubmit=async e=>{
 e.preventDefault();block('Giriş yapılıyor…');
 try{await authSDK.signInWithEmailAndPassword(auth,$('#mail').value.trim(),$('#pass').value);$('#pass').value=''}
 catch{block('Giriş başarısız. Hesap bilgilerini ve bağlantını kontrol et.')}
 };
 authSDK.onAuthStateChanged(auth,user=>{
 if(started&&(!user||cacheKey!=='seyir10:'+cfg.projectId+':'+user.uid)){location.reload();return}
 if(user){$('#login').hidden=true;block('Arşiv alınıyor…');connect(user)}
 else{block('Kişisel arşivine giriş yap.');$('#login').hidden=false}
 });
 statusLine.onclick=()=>{if(!onlineReady)location.reload();else if(conflict)resolveArchive();else if(cache.dirty)pushArchive()};
 addEventListener('online',pushArchive);
 setInterval(()=>{drain();if(cache.dirty&&navigator.onLine)pushArchive()},15000);
 dialog.addEventListener('close',drain)
 }catch{block('Firebase yüklenemedi. Web ayarlarını ve internet bağlantını kontrol et.')}
}
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
