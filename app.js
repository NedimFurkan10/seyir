'use strict';
const $=s=>document.querySelector(s), page=$('#page'), dialog=$('#dialog'), modal=$('#modal');
const official='https://www.primevideo.com/-/tr/detail/0K4Z310R4DX8NQG2BPAS4A5WHM?tr=tr';
const seed={id:'esref-tek',mazeId:96169,name:'Eşref Tek',kind:'series',year:'2026',genre:'Dram · Gerilim',image:'esref-tek.jpg',description:'Eşref’in İstanbul’un yeraltı dünyasına girişini ve Kadir’le dostluğunun başlangıcını anlatan, Eşref Rüya’dan önce geçen hikâye.',source:official,status:'Prime Video · Devam ediyor',episodes:[
{id:'tek-1',season:1,number:1,name:'1. Bölüm',date:'2026-12-15',runtime:113,image:'episode-1.jpg'},
{id:'tek-2',season:1,number:2,name:'2. Bölüm',date:'2026-12-22',runtime:89,image:'episode-2.jpg'},
{id:'tek-3',season:1,number:3,name:'3. Bölüm',date:'2026-12-29',runtime:106,image:'episode-3.png'}
]};
// Official broadcaster numbering is cumulative; TVmaze numbers restart each season.
const broadcasterOffsets={89250:[0,16],53847:[0,14,48,79,111,148,184]};
function broadcasterNumber(mazeId,e){
 const match=String(e.name||'').match(/^\s*(\d+)\s*\.\s*Bölüm\b/i);
 if(match)return Number(match[1]);
 const offset=broadcasterOffsets[mazeId]?.[(e.season||1)-1];
 return offset===undefined?null:offset+Number(e.number);
}
function starterEpisodes(id,counts){
 let cumulative=0;
 return counts.flatMap((count,i)=>Array.from({length:count},(_,j)=>{
  const number=j+1,n=++cumulative;
  return {id:'officialep-'+id+'-'+(i+1)+'-'+number,season:i+1,number,name:n+'. Bölüm'};
 }));
}
const yeralti={id:'yeralti',mazeId:89250,name:'Yeraltı',kind:'series',year:'2026',genre:'Dram',description:'Haydar Ali’nin geçmişiyle yüzleştiği yeraltı dünyasında geçen bir hikâye.',source:'https://www.nowtv.com.tr/yeralti/bolumler',status:'NOW · Devam ediyor',episodes:starterEpisodes(89250,[16,12])};
const teskilat={id:'teskilat',mazeId:53847,name:'Teşkilat',kind:'series',year:'2021',genre:'Aksiyon · Dram',description:'Milli istihbarat ekibinin görevlerini ve mücadelelerini konu alan dizi.',source:'https://www.trt1.com.tr/diziler/teskilat/bolum',status:'TRT 1 · Devam ediyor',episodes:starterEpisodes(53847,[14,34,31,32,37,36,15])};
const starters=[seed,yeralti,teskilat];
const fresh=()=>({items:structuredClone(starters),favorites:[],seen:{},lastSync:null,auto:true,sourceVersion:4});
let state;try{state=cloudMode?fresh():JSON.parse(localStorage.getItem('seyir-v1'))||fresh();if(!Array.isArray(state.items)||!Array.isArray(state.favorites)||!state.seen)state=fresh()}catch{state=fresh()}
// Replace only the incorrect V1 starter entry, preserving other titles.
if(state.items.some(x=>x.id==='esref'&&x.name==='Eşref Rüya')){
 const old=state.items.find(x=>x.id==='esref');
 state.items=state.items.filter(x=>x!==old);
 if(!state.items.some(x=>x.id===seed.id))state.items.unshift(structuredClone(seed));
 state.favorites=state.favorites.map(x=>x==='esref'?seed.id:x);
 for(const e of old.episodes||[])delete state.seen[e.id];
 try{localStorage.setItem('seyir-v1',JSON.stringify(state))}catch{}
}
const tekEntry=state.items.find(x=>x.id===seed.id);if(tekEntry)tekEntry.mazeId=96169;
// Add new starter titles once, without resetting existing watch history.
if(state.sourceVersion!==4){
 for(const item of [yeralti,teskilat]){
  const old=state.items.find(x=>x.mazeId===item.mazeId||normEarly(x.name)===normEarly(item.name));
  if(old){old.mazeId=item.mazeId;old.source=item.source;old.episodes=mergeEpisodes(old.episodes||[],item.episodes);}
  else state.items.push(structuredClone(item));
 }
 state.sourceVersion=4;
 try{localStorage.setItem('seyir-v1',JSON.stringify(state))}catch{}
}
// Initial public artwork: TVmaze posters and available episode artwork.
const starterArtwork={
  53847:{poster:'https://static.tvmaze.com/uploads/images/medium_portrait/643/1607624.jpg',episodes:{'7:15':'https://cdn-i.pr.trt.com.tr/trt1/webp/w800/h450/q75/199-bolum-25-21773966.jpeg','7:14':'https://cdn-i.pr.trt.com.tr/trt1/webp/w800/h450/q75/198-bolum-34-21771023.jpeg'}},
  89250:{poster:'https://static.tvmaze.com/uploads/images/medium_portrait/607/1518721.jpg',episodes:{'2:12':'https://static.tvmaze.com/uploads/images/large_landscape/659/1647755.jpg'}}
};
function enrichStarterArtwork(x){
 const art=starterArtwork[x.mazeId];if(!art)return;
 if(!x.image)x.image=art.poster;
 for(const e of x.episodes||[])if(!e.image&&art.episodes[e.season+':'+e.number])e.image=art.episodes[e.season+':'+e.number];
}
for(const x of [...starters,...state.items])enrichStarterArtwork(x);
function normEarly(s){return String(s||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i')}
function mergeEpisodes(oldRows,newRows){
 const merged=new Map(oldRows.map(e=>[e.season+':'+e.number,e]));
 for(const e of newRows){
  const key=e.season+':'+e.number,old=merged.get(key);
  merged.set(key,old?{...e,...old,name:e.name||old.name,date:e.date||old.date,runtime:e.runtime||old.runtime,image:e.image||old.image}:e);
 }
 return [...merged.values()];
}
let view='home',selected=null,season='all',sort='desc',query='',catalogKind='series',results=[],busy=false,activeVideoUrl=null,searchToken=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>{try{const x=new URL(u);return x.protocol==='https:'?x.href:''}catch{return ''}};
// User-entered bookmarks are never fetched or embedded by Seyir.
function bookmarkUrl(value){
 try{const u=new URL(String(value||'').trim());return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
// A template is stored per series. It makes navigation URLs only, without requests to the source.
function templateOrigin(raw){
 const t=String(raw||'').trim();
 if(t.length>2048||!/^https:\/\//i.test(t)||!(/\{(?:episode|total|title)\}/.test(t)))return '';
 const authority=t.match(/^https:\/\/([^/?#]+)/i)?.[1]||'';
 if(/[{}]/.test(authority))return '';
 const example=t.replace(/\{(?:season|episode|total|title)\}/g,'1');
 if(/[{}]/.test(example))return '';
 const url=bookmarkUrl(example);
 return url?new URL(url).origin:'';
}
function templateUrl(x,e,raw=x.linkTemplate){
 const origin=templateOrigin(raw);if(!origin||!e)return '';
 const season=Number(e.season),episode=Number(e.number);
 if(!Number.isSafeInteger(season)||season<1||!Number.isSafeInteger(episode)||episode<1)return '';
 const order=ascendingEpisodes(x),index=order.findIndex(a=>a.id===e.id);
 if(index<0)return '';
 // An episode-only template cannot distinguish seasons. Use only the first season in that case.
 if(!raw.includes('{season}')&&!raw.includes('{total}')&&!raw.includes('{title}')&&season!==Number(order[0].season))return '';
 const number=[89250,53847].includes(x.mazeId)?broadcasterNumber(x.mazeId,e):index+1;
 const rendered=String(raw).trim().replace(/\{title\}/g,String(titleNumber(x,e))).replace(/\{season\}/g,String(season)).replace(/\{episode\}/g,String(episode)).replace(/\{total\}/g,String(number??index+1));
 const url=bookmarkUrl(rendered);
 return url&&new URL(url).origin===origin?url:'';
}
function dynamicSeason(tail){
 const first=tail.replace(/(^|[\/_.-])\d+(?=[._-]+(?:sezon|season)\b)/i,'$1{season}')
 return first!==tail?first:tail.replace(/(\b(?:sezon|season)[/_.=-]+)\d+(?!\d)/i,'$1{season}');
}
function suggestTemplate(raw){
 const url=bookmarkUrl(raw);if(!url)return '';
 const parsed=new URL(url);
 let tail=dynamicSeason(parsed.pathname+parsed.search+parsed.hash);
 const token=tail.includes('{season}')?'{episode}':'{total}';
 const marked=tail.replace(/(^|[\/_.-])\d+(?=[._-]+(?:bolum|episode)\b)/i,'$1'+token);
 if(marked!==tail)return parsed.origin+marked;
 const after=tail.replace(/(\b(?:bolum|episodes?|ep)[/_.=-]+)\d+(?!\d)/i,'$1'+token);
 if(after!==tail)return parsed.origin+after;
 const last=[...tail.split(/[?#]/)[0].matchAll(/\d+/g)].at(-1);
 return last?parsed.origin+tail.slice(0,last.index)+token+tail.slice(last.index+last[0].length):'';
}
function titleNumber(x,e){
 const match=normEarly(e.name).match(/(?:^|\s)(\d+)\s*\.?\s*bolum\b|\bbolum\s*[:.-]?\s*(\d+)/);
 const n=Number(match?.[1]||match?.[2]);
 return Number.isSafeInteger(n)&&n>0?n:broadcasterNumber(x.mazeId,e)??e.number;
}
function upgradeSeasonTemplates(){
 let changed=false;
 for(const x of state.items){
  const old=x.linkTemplate;
  if(old?.includes('{season}')&&old.includes('{title}')&&!x.seasonFormatV2){
   x.linkTemplate=old.replaceAll('{title}','{episode}');x.seasonFormatV2=true;changed=true;continue;
  }
  if(!old||old.includes('{season}')||!old.includes('{total}')||!templateOrigin(old))continue;
  const originEnd=old.indexOf('/',8);
  if(originEnd<0)continue;
  const proposed=old.slice(0,originEnd)+dynamicSeason(old.slice(originEnd));
  if(proposed!==old&&templateOrigin(proposed)){
   x.linkTemplate=proposed.replace('{total}','{episode}');changed=true;
  }
 }
 if(changed)save();
}
function editTemplate(){
 const x=itemBy(selected);if(!x||x.kind!=='series'||!x.episodes?.length)return;
 const existing=x.linkTemplate||'';
 let approved='';
 showModal(mhead('Bağlantı şablonu',x.name)+`<div class="field"><label for="templateSample">Örnek bölüm adresi (isteğe bağlı)</label><div class="formrow"><input id="templateSample" type="url" placeholder="https://example.org/episodes/1"><button class="secondary" id="templateSuggest">Şablon öner</button></div></div><div class="field"><label for="templateInput">Bağlantı şablonu</label><input id="templateInput" type="text" maxlength="2048" value="${esc(existing)}" placeholder="https://example.org/episodes/{total}" spellcheck="false"><small class="muted"><code>{season}</code>: sezon · <code>{episode}</code>: sezon içi bölüm · <code>{total}</code>: genel bölüm sırası · <code>{title}</code> bölüm başlığındaki sayı.</small></div><p class="muted bulk-note">Sezonlu adreslerde numara her sezon 1’den başlar. Genel sıra için {total} kullan. Gerekirse şablonu kendin düzenle. Yalnızca erişim yetkin olan yayın sayfaları için kullan; adreslerin gerçekten mevcut olup olmadığı kontrol edilmez.</p><div class="actions"><button class="secondary" id="templatePreview">Önizle</button><button class="primary" id="templateSave" disabled>Şablonu kaydet</button>${existing?'<button class="danger" id="templateRemove">Şablonu sil</button>':''}</div><div id="templateResult" class="bulk-result" aria-live="polite"></div>`);
 const field=$('#templateInput'),result=$('#templateResult'),saveButton=$('#templateSave');
 const invalidate=()=>{approved='';saveButton.disabled=true;result.innerHTML=''};
 field.oninput=invalidate;
 $('#templateSuggest').onclick=()=>{
  const suggestion=suggestTemplate($('#templateSample').value);
  if(!suggestion){invalidate();result.textContent='Geçerli, içinde bölüm numarası bulunan bir HTTPS örneği gir.';return}
  field.value=suggestion;invalidate();result.textContent='Öneriyi kontrol edip önizle.';
 };
 $('#templatePreview').onclick=()=>{
  invalidate();
  const current=itemBy(x.id),raw=field.value.trim();
  if(!current||!templateOrigin(raw)){result.textContent='HTTPS şablonunda {title}, {episode} veya {total} bulunmalı. Alan adında değişken kullanılamaz.';return}
  const rows=ascendingEpisodes(current).map(e=>({e,url:templateUrl(current,e,raw)}));
  const urls=rows.filter(r=>r.url);
  if(!urls.length||new Set(urls.map(r=>r.url)).size!==urls.length){result.textContent='Şablon bölümleri benzersiz adreslere eşleştiremiyor. {season} veya {total} kullan.';return}
  if(urls.length!==rows.length){result.textContent='Birden fazla sezon var. Şablonda {season} veya {total} kullan.';return}
  approved=raw;saveButton.disabled=false;
  result.innerHTML='<strong>'+urls.length+' bölüm için adres · Manuel bağlantılar önceliklidir</strong><div class="bulk-preview">'+urls.map(r=>'<div><b>'+esc(episodeLabel(r.e))+'</b><span>'+esc(r.url)+'</span></div>').join('')+'</div>';
 };
 saveButton.onclick=()=>{
  const current=itemBy(x.id);
  if(!current||!approved||approved!==field.value.trim())return;
  current.seasonFormatV2=true;current.linkTemplate=approved;save();closeModal();render();toast('Şablon kaydedildi. Yeni bölümlerde de kullanılacak.');
 };
 const remove=$('#templateRemove');
 if(remove)remove.onclick=()=>{const current=itemBy(x.id);if(current)delete current.linkTemplate;save();closeModal();render();toast('Şablon silindi. Manuel bağlantılar korundu.')};
}
function sourceFor(x,e){
 const custom=bookmarkUrl(e?e.customSource:x.customSource);
 if(custom)return {url:custom,label:'İzle',direct:true,custom:true};
 const generated=templateUrl(x,e);if(generated)return {url:generated,label:'İzle',direct:true,template:true};
 const n=e?broadcasterNumber(x.mazeId,e):null;
 if(e&&Number.isSafeInteger(n)&&n>0){
  if(x.mazeId===89250)return {url:'https://www.nowtv.com.tr/Yeralti/bolum/'+n,label:'NOW’da izle',direct:true};
  if(x.mazeId===53847)return {url:'https://www.trt1.com.tr/diziler/teskilat/bolum/'+n+'-bolum',label:'TRT 1’de izle',direct:true};
 }
 if(x.mazeId===96169||x.id===seed.id)return {url:official,label:e?'Prime Video · Bölüm listesi':'Prime Video’da izle',direct:false};
 const url=safeUrl(e?.source)||safeUrl(x.source);
 return url?{url,label:e?(safeUrl(e.source)?'Kaynakta izle':'Yayın sayfasını aç'):'Yayın sayfasını aç',direct:!!safeUrl(e?.source)}:null;
}
function sourceButton(x,e){
 const source=sourceFor(x,e);
 const id=e?.id||x.id;
 return source?'<a class="primary" data-open="'+esc(id)+'" href="'+esc(source.url)+'" target="_blank" rel="noopener noreferrer">▶ '+esc(source.label)+'</a>':'<button class="primary" data-action="local" data-id="'+esc(id)+'">▶ Aç</button>';
}
function bookmarkButton(x,e){
 const id=e?.id||x.id;
 const existing=bookmarkUrl(e?e.customSource:x.customSource);
 return '<button class="quiet bookmark-edit" data-action="editBookmark" data-id="'+esc(id)+'">'+(existing?'Bağlantıyı düzenle':'＋ Bağlantı ekle')+'</button>';
}
function ascendingEpisodes(x){return [...(x.episodes||[])].sort((a,b)=>a.season-b.season||a.number-b.number)}
function episodeLabel(e){return e.season+'. Sezon · '+e.number+'. Bölüm'+(e.name&&e.name!==e.number+'. Bölüm'?' ('+e.name+')':'')}
function bulkPlan(episodes,startId,raw,overwrite){
 const links=String(raw||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 const start=episodes.findIndex(e=>e.id===startId);
 if(start<0)return {error:'Başlangıç bölümü seç.'};
 if(!links.length)return {error:'En az bir bağlantı yapıştır.'};
 if(links.length>episodes.length-start)return {error:'Bağlantı sayısı seçilen bölümden sonraki bölüm sayısını aşıyor.'};
 const rows=[];
 for(let i=0;i<links.length;i++){
  const url=links[i].length<=2048?bookmarkUrl(links[i]):'';
  if(!url)return {error:(i+1)+'. bağlantı geçersiz. HTTPS adresi gir.'};
  const e=episodes[start+i];
  rows.push({id:e.id,label:episodeLabel(e),url,previous:e.customSource||'',skip:!overwrite&&!!bookmarkUrl(e.customSource)});
 }
 return {rows,ready:rows.filter(r=>!r.skip).length,skipped:rows.filter(r=>r.skip).length};
}
function bulkBookmarks(){
 const x=itemBy(selected);if(!x||x.kind!=='series'||!x.episodes?.length)return;
 const order=ascendingEpisodes(x);
 const defaultIndex=order.findIndex(e=>!bookmarkUrl(e.customSource));
 const initial=order[defaultIndex<0?0:defaultIndex].id;
 let preview=null;
 showModal(mhead('Toplu bağlantı ekle',x.name+' · '+order.length+' bölüm')+`<div class="field"><label for="bulkStart">İlk bağlantının ait olduğu bölüm</label><select id="bulkStart">${order.map(e=>'<option value="'+esc(e.id)+'" '+(e.id===initial?'selected':'')+'>'+esc(episodeLabel(e))+'</option>').join('')}</select></div><div class="field"><label for="bulkInput">Bağlantıları bölüm sırasına göre yapıştır</label><textarea id="bulkInput" rows="7" spellcheck="false" placeholder="https://example.org/bolum-1&#10;https://example.org/bolum-2"></textarea><small class="muted">Her satıra bir HTTPS adresi. Boş satırlar atlanır; adresler en eskiden en yeniye eşleştirilir.</small></div><label class="bulk-check"><input type="checkbox" id="bulkOverwrite"> Önceden kayıtlı bağlantıların üzerine yaz</label><div class="actions"><button class="secondary" id="bulkPreview">Önizle</button><button class="primary" id="bulkApply" disabled>Bağlantıları kaydet</button></div><div id="bulkResult" class="bulk-result" aria-live="polite"></div><p class="muted bulk-note">Yalnızca erişim hakkına sahip olduğun bağlantıları gir. Seyir adres üretmez, video çekmez veya siteleri taramaz.</p>`);
 const start=$('#bulkStart'),input=$('#bulkInput'),overwrite=$('#bulkOverwrite'),result=$('#bulkResult'),apply=$('#bulkApply');
 const invalidate=()=>{preview=null;apply.disabled=true;result.innerHTML=''};
 start.onchange=invalidate;input.oninput=invalidate;overwrite.onchange=invalidate;
 $('#bulkPreview').onclick=()=>{
  const current=itemBy(x.id);if(!current){invalidate();return}
  // Keep the ordering shown at dialog open and read the latest bookmark state.
  const currentById=new Map(current.episodes.map(e=>[e.id,e]));
  if(order.some(e=>!currentById.has(e.id))){invalidate();result.textContent='Bölüm listesi değişti. Pencereyi yeniden aç.';return}
  const plan=bulkPlan(order.map(e=>currentById.get(e.id)),start.value,input.value,overwrite.checked);
  if(plan.error){invalidate();result.textContent=plan.error;return}
  preview=plan;apply.disabled=!plan.ready;
  result.innerHTML='<strong>'+plan.ready+' kaydedilecek · '+plan.skipped+' mevcut bağlantı korunacak</strong><div class="bulk-preview">'+plan.rows.map(r=>'<div><b>'+esc(r.label)+'</b><span>'+esc(r.skip?'Atlanacak (kayıtlı)':r.url)+'</span></div>').join('')+'</div>';
 };
 apply.onclick=()=>{
  if(!preview||!preview.ready)return;
  const current=itemBy(x.id);if(!current)return;
  const byId=new Map(current.episodes.map(e=>[e.id,e]));
  if(preview.rows.some(r=>!byId.has(r.id)||(byId.get(r.id).customSource||'')!==r.previous)){invalidate();result.textContent='Kayıtlar değişti; yeniden önizle.';return}
  for(const r of preview.rows)if(!r.skip)byId.get(r.id).customSource=r.url;
  const n=preview.ready;save();closeModal();render();toast(n+' bağlantı kaydedildi.');
 };
}
function editBookmark(id){
 const x=itemBy(selected);if(!x)return;
 const entry=x.kind==='series'?(x.episodes||[]).find(e=>e.id===id):x.id===id?x:null;
 if(!entry)return;
 const existing=bookmarkUrl(entry.customSource);
 showModal(mhead('Bağlantıyı '+(existing?'düzenle':'ekle'),x.name+(entry===x?'':' · '+entry.name))+ `<form id="bookmarkForm"><div class="field"><label for="bookmarkInput">İzleme sayfasının bağlantısı</label><input type="url" id="bookmarkInput" name="url" maxlength="2048" placeholder="https://..." value="${esc(existing)}" required></div><div class="notice">Erişim hakkına sahip olduğun bir HTTPS adresi gir. Bağlantı yeni sekmede açılır; Seyir video indirmez veya gömmez.</div><div class="actions"><button type="submit" class="primary">Kaydet</button>${existing?'<button type="button" class="danger" id="deleteBookmark">Bağlantıyı sil</button>':''}<button type="button" class="secondary" data-action="close">Vazgeç</button></div></form>`);
 $('#bookmarkForm').onsubmit=event=>{
  event.preventDefault();const url=bookmarkUrl($('#bookmarkInput').value);
  if(!url){toast('Geçerli bir HTTPS bağlantısı gir.');return}
  // Sync may have replaced the episode object while the dialog was open.
  const item=itemBy(x.id);const current=item?.kind==='series'?item.episodes.find(e=>e.id===id):item;
  if(!current){closeModal();toast('İçerik artık arşivde değil.');return}
  current.customSource=url;save();closeModal();render();toast('Bağlantı kaydedildi.');
 };
 const del=$('#deleteBookmark');
 if(del)del.onclick=()=>{
  const item=itemBy(x.id);const current=item?.kind==='series'?item.episodes.find(e=>e.id===id):item;
  if(current)delete current.customSource;
  save();closeModal();render();toast('Bağlantı silindi. Varsayılan kaynak kullanılacak.');
 };
}
const img=u=>['esref-tek.jpg','episode-1.jpg','episode-2.jpg','episode-3.png'].includes(u)?u:safeUrl(u);
function episodeThumbnail(x,e){
 const photo=img(e.image),poster=img(x.image),src=photo||poster;
 return src?'<img loading="lazy" decoding="async" src="'+esc(src)+'" alt="'+esc(photo?episodeLabel(e)+' görseli':x.name+' afişi')+'" onerror="this.remove()">'+(photo?'':'<span class="poster-fallback">Dizi afişi</span>'):'<span aria-label="Görsel yok">▶</span>';
}
const norm=s=>String(s||'').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');
const icon=(s)=>s==='series'?'▤':'▣';
const type=s=>s==='series'?'Dizi':'Film';
const plain=s=>{const doc=new DOMParser().parseFromString(s||'','text/html');return doc.body.textContent.trim().slice(0,600)};
const save=()=>{try{persist()}catch{toast('Arşiv tarayıcıya kaydedilemedi.')}};
const fmt=d=>d?new Date(d).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'}):'Henüz kontrol edilmedi';
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
function showModal(html){modal.innerHTML=html;if(!dialog.open)dialog.showModal()}
function closeModal(){dialog.close()}
dialog.addEventListener('close',()=>{searchToken++; if(activeVideoUrl){URL.revokeObjectURL(activeVideoUrl);activeVideoUrl=null} modal.innerHTML=''});
dialog.addEventListener('click',e=>{if(e.target===dialog)closeModal()});
const mhead=(title,sub='')=>`<div class="modalhead"><div><h2>${esc(title)}</h2>${sub?'<p>'+esc(sub)+'</p>':''}</div><button class="close" data-action="close" aria-label="Kapat">×</button></div>`;
function itemBy(id){return state.items.find(x=>x.id===id)}
function countSeen(x){return x.kind==='series'?x.episodes.filter(e=>state.seen[e.id]?.done).length:Number(!!state.seen[x.id]?.done)}
function total(x){return x.kind==='series'?x.episodes.length:1}
function covered(x){return `<div class="cover">${img(x.image)?'<img src="'+esc(img(x.image))+'" alt="" onerror="this.remove()">':'<span class="letter">'+esc(x.name[0])+'</span>'}<span class="type">${type(x.kind)}</span></div>`}
function tile(x){const n=countSeen(x),t=total(x);return `<button class="tile" data-action="detail" data-id="${esc(x.id)}">${covered(x)}<div class="tilebody"><h3>${esc(x.name)}</h3><p>${x.kind==='series'?(t?t+' bölüm':'Bölüm bilgisi yok'):(x.year||'Film')} · ${x.kind==='series'?n+' izlendi':n?'İzlendi':'İzlenmedi'}</p><div class="progress"><div style="width:${t?Math.min(100,n/t*100):0}%"></div></div></div></button>`}
const addTile=()=>`<button class="addtile" data-action="catalog"><span class="addcircle">＋</span><b>İçerik ekle</b><small>Yeni dizi veya film seç</small></button>`;
function intro(title,sub){return `<div class="intro"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div>`}
function empty(title,sub,button=true){return `<div class="empty"><h3>${esc(title)}</h3><p>${esc(sub)}</p>${button?'<button class="primary" data-action="catalog">＋ İçerik ekle</button>':''}</div>`}
function render(){
 badge();
 document.querySelectorAll('.nav[data-nav]').forEach(b=>b.classList.toggle('active',b.dataset.nav===view));
 if(view==='detail'){renderDetail();return}
 let items=state.items;
 if(query){items=items.filter(x=>norm(x.name+' '+(x.alias||'')).includes(norm(query)));page.innerHTML=intro('Arama sonuçları',query+' için '+items.length+' içerik')+(items.length?'<div class="shelf">'+items.map(tile).join('')+'</div>':empty('Sonuç bulunamadı','Başka bir isimle ara veya kataloğa bak.'));return}
 if(extraPage(view))return;
 if(view==='home'){
  let x=items[slide%items.length]||items[0];
  let hero=x?`<section class="hero" style="${img(x.image)?'--hero-image:url('+esc(img(x.image))+')':'--hero-image:none'}"><div class="herocontent"><div class="eyebrow">KİŞİSEL ARŞİVİN</div><h1>${esc(x.name)}</h1><div class="meta">${x.alias?'<span>'+esc(x.alias)+'</span><span>·</span>':''}<span>${esc(x.year||type(x.kind))}</span><span>·</span><span>${esc(x.genre||type(x.kind))}</span>${x.kind==='series'?'<span class="pill">'+new Set(x.episodes.map(e=>e.season)).size+' Sezon</span>':''}</div><p>${esc(x.description||'Kütüphanene eklediğin bu içeriği takip et.')}</p><div class="actions"><button class="primary" data-action="detail" data-id="${esc(x.id)}">▶ ${x.kind==='series'?'Bölümlere git':'İçeriği aç'}</button><button class="secondary" data-action="favorite" data-id="${esc(x.id)}">${state.favorites.includes(x.id)?'✓ Listemde':'＋ Listeme ekle'}</button></div></div>${items.length>1?'<div class="slider"><button data-action="prevSlide" aria-label="Önceki içerik">‹</button><button data-action="nextSlide" aria-label="Sonraki içerik">›</button></div>':''}</section>`:empty('Arşivin hazır','İlk içeriğini ekleyerek başlayabilirsin.');
  page.innerHTML=intro('Hoş geldin, Nedim','Film ve dizilerin, tek bir yerde.')+hero+resumePanel()+`<div class="sectionhead"><h2>Arşivim</h2><p>${items.length} içerik</p></div><div class="shelf">${items.map(tile).join('')}${addTile()}</div><div class="statusbar"><div class="statusleft"><span class="syncicon">↻</span><div><strong>Bölüm güncellemeleri</strong><p>${state.auto?'Site açıkken otomatik kontrol etkin':'Otomatik kontrol kapalı'} · ${fmt(state.lastSync)}</p></div></div><button class="quiet" data-action="sync">${busy?'Kontrol ediliyor…':'Şimdi kontrol et'}</button></div>`;
 }else if(view==='history'){
  const entries=[];for(const x of items){if(x.kind==='series'){for(const e of x.episodes){if(state.seen[e.id]?.done)entries.push({x,e,time:state.seen[e.id].time})}}else if(state.seen[x.id]?.done)entries.push({x,e:null,time:state.seen[x.id].time})}
  entries.sort((a,b)=>b.time-a.time);
  page.innerHTML=intro('İzleme geçmişi','İzlendi olarak işaretlediğin içerikler.')+(entries.length?'<div class="episode-list">'+entries.map(({x,e,time})=>`<div class="episode"><div class="thumb">✓</div><div class="eptext"><h3>${esc(x.name)}${e?' · '+esc(e.name):''}</h3><small>${fmt(time)}</small></div><button class="quiet" data-action="detail" data-id="${esc(x.id)}">Aç</button></div>`).join('')+'</div>':empty('Henüz izleme geçmişin yok','Bir bölüm veya filmi izlendi olarak işaretle.',false));
 } else{
  const name=view==='series'?'Dizilerim':view==='movies'?'Filmlerim':'Listem';items=items.filter(x=>view==='watch'?state.favorites.includes(x.id):x.kind===view.slice(0,-1)+(view==='series'?'s':''));
  if(view==='series')items=state.items.filter(x=>x.kind==='series');if(view==='movies')items=state.items.filter(x=>x.kind==='movie');
  page.innerHTML=intro(name,items.length+' içerik')+'<div class="shelf">'+items.map(tile).join('')+(view!=='watch'?addTile():'')+'</div>'+(!items.length&&view==='watch'?empty('Listen boş','Bir içeriği açıp Listeme ekle düğmesini kullan.',false):'');
 }
}
function renderDetail(){let x=itemBy(selected);if(!x){nav('home');return}let eps=x.episodes||[],seasons=[...new Set(eps.map(e=>e.season))].sort((a,b)=>a-b);let visible=eps.filter(e=>season==='all'||String(e.season)===season).sort((a,b)=>sort==='desc'?(b.season-a.season||b.number-a.number):(a.season-b.season||a.number-b.number));
 page.innerHTML=`<button class="back" data-action="back">‹ Arşive dön</button><div class="detailhead">${covered(x)}<div><h1>${esc(x.name)}</h1><div class="meta">${esc([x.alias,x.year,x.genre,x.status].filter(Boolean).join(' · '))}</div><p>${esc(x.description||'Kişisel arşivindeki içerik.')}</p><div class="actions"><button class="secondary" data-action="favorite" data-id="${esc(x.id)}">${state.favorites.includes(x.id)?'✓ Listemde':'＋ Listeme ekle'}</button>${safeUrl(x.source)?'<a class="primary" data-open="'+esc(x.id)+'" href="'+esc(safeUrl(x.source))+'" target="_blank" rel="noopener noreferrer">'+(x.id===seed.id?'Prime Video’da izle':'Resmi kaynağı aç')+'</a>':''}<button class="quiet" data-action="remove" data-id="${esc(x.id)}">Arşivden kaldır</button></div></div></div>`+(x.kind==='series'?`<div class="sectionhead"><div><h2>Bölümler</h2><p>${countSeen(x)} / ${eps.length} izlendi · ${eps.filter(e=>bookmarkUrl(e.customSource)).length} özel bağlantı${x.linkTemplate?' · Şablon etkin':''}</p></div><div class="filters">${eps.length?'<button class="secondary" data-action="bulkBookmarks">＋ Toplu bağlantı</button><button class="secondary" data-action="editTemplate">'+(x.linkTemplate?'Şablonu düzenle':'＋ Bağlantı şablonu')+'</button>':''}<select id="season" aria-label="Sezon seç"><option value="all">Tüm sezonlar</option>${seasons.map(s=>'<option value="'+s+'" '+(String(s)===season?'selected':'')+'>'+s+'. Sezon</option>').join('')}</select><select id="sort" aria-label="Sırala"><option value="desc">En yeni</option><option value="asc" ${sort==='asc'?'selected':''}>En eski</option></select>${x.mazeId?'<button class="quiet" data-action="sync">↻ Bölüm ve fotoğraflar</button>':x.id===seed.id?'':'<button class="quiet" data-action="manualEpisode">＋ Bölüm</button>'}</div></div>${visible.length?'<div class="episode-list">'+visible.map(e=>`<div class="episode"><div class="thumb">${episodeThumbnail(x,e)}</div><div class="eptext"><h3>${esc(e.season)}. Sezon · ${esc(e.number)}. Bölüm</h3><small>${esc(e.name&&e.name!==e.number+'. Bölüm'?e.name:x.name)}${e.date?' · '+esc(e.date):''}${e.runtime?' · '+e.runtime+' dk':''}</small></div><button class="quiet ${state.seen[e.id]?.done?'seen':''}" data-action="seen" data-id="${esc(e.id)}">${state.seen[e.id]?.done?'✓ İzlendi':'İzlendi işaretle'}</button>${bookmarkButton(x,e)}${sourceButton(x,e)}</div>`).join('')+'</div>':empty('Henüz bölüm yok','TVmaze bölüm bilgisi gelirse burada gösterilir.',false)}`:`<div class="statusbar"><div><h2>İzleme durumu</h2><p>${state.seen[x.id]?.done?'İzlendi':'İzlenmedi'}</p></div><div class="actions"><button class="quiet" data-action="seen" data-id="${esc(x.id)}">${state.seen[x.id]?.done?'✓ İzlendi':'İzlendi işaretle'}</button>${bookmarkButton(x)}${sourceButton(x)}</div></div>`);
 if(x.id===seed.id){const n=document.createElement('div');n.className='notice';n.textContent='İlk 3 bölüm 29 Aralık 2026 tarihinde doğrulandı. Yeni bölümler salı günleri yayınlanıyor. Yeni bölüm bilgileri TVmaze takviminden güncellenir. Özel bağlantı veya şablon eklenmediyse bölüm düğmesi Prime Video’nun ortak bölüm listesini açar; izlemek için üyelik gerekir.';page.append(n)}
 if(x.mazeId===89250||x.mazeId===53847){const n=document.createElement('div');n.className='notice';n.textContent='Özel bağlantı veya şablon yoksa bölüm bağlantıları resmi yayıncının bölüm numarası düzenine göre açılır. Yayıncı adresi değişirse üstteki resmi kaynak bağlantısını kullanabilirsin.';page.append(n)}
 $('#season')?.addEventListener('change',e=>{season=e.target.value;renderDetail()});$('#sort')?.addEventListener('change',e=>{sort=e.target.value;renderDetail()});
}
function nav(v){view=v;selected=null;query='';$('#search').value='';render();window.scrollTo(0,0)}
function detail(id){selected=id;view='detail';season='all';sort='desc';query='';$('#search').value='';render();window.scrollTo(0,0)}
async function fetchJson(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
function fromMaze(s){return {id:'maze-'+s.id,mazeId:s.id,name:s.name,kind:'series',year:s.premiered?.slice(0,4)||'',genre:(s.genres||[]).join(' · '),description:plain(s.summary),image:s.image?.original||s.image?.medium||'',source:s.officialSite||'',status:s.status==='Ended'?'Final':s.status==='Running'?'Devam ediyor':'',episodes:[]}}
function mapEpisodes(rows,id){return rows.filter(e=>e.number!=null&&(!e.airdate||e.airdate<=dayTR())).map(e=>({id:'mazeep-'+id+'-'+e.id,season:e.season||1,number:e.number,name:e.name||e.number+'. Bölüm',date:e.airdate||'',runtime:e.runtime||null,image:e.image?.medium||e.image?.original||''}))}
function catalog(kind='series'){catalogKind=kind;results=[];showModal(mhead('İçerik ekle','Dizi veya film seçerek arşivini genişlet.')+`<div class="tabs"><button class="${kind==='series'?'selected':''}" data-action="catalogKind" data-id="series">Dizi</button><button class="${kind==='movie'?'selected':''}" data-action="catalogKind" data-id="movie">Film</button></div><div class="field"><label for="catalogSearch">${kind==='series'?'Dizi adı':'Film adı'}</label><div class="formrow"><input id="catalogSearch" type="text" placeholder="${kind==='series'?'Örn. Eşref Tek, Prison Break':'Örn. Başlangıç'}" value=""><button class="primary" data-action="catalogSearch">Ara</button></div></div><div id="resultStatus" class="muted" style="font-size:13px">${kind==='series'?'TVmaze üzerinden canlı dizi araması.':'Apple film kataloğunda ara veya manuel ekle.'}</div><div id="results" class="results"></div><button class="linkbtn" data-action="manual">＋ Manuel içerik ekle</button>`);$('#catalogSearch').addEventListener('keydown',e=>{if(e.key==='Enter')catalogSearch()});if(kind==='series'){results=starters;renderResults()}}
function renderResults(){const el=$('#results');if(!el)return;el.innerHTML=results.map((x,i)=>`<div class="result"><div class="poster">${img(x.image)?'<img src="'+esc(img(x.image))+'" alt="" onerror="this.remove()">':esc(x.name[0])}</div><div class="resulttext"><h3>${esc(x.name)}</h3><p>${esc([x.year,x.genre||type(x.kind)].filter(Boolean).join(' · '))}</p></div><button data-action="addResult" data-id="${i}" ${state.items.some(s=>s.id===x.id||norm(s.name)===norm(x.name)&&s.kind===x.kind)?'disabled':''}>${state.items.some(s=>s.id===x.id||norm(s.name)===norm(x.name)&&s.kind===x.kind)?'Eklendi':'＋ Ekle'}</button></div>`).join('')}
async function catalogSearch(){const q=$('#catalogSearch')?.value.trim();if(!q){toast('Bir isim yaz.');return}const token=++searchToken;const stat=$('#resultStatus');if(catalogKind==='movie'){results=[];renderResults();stat.textContent='Filmler aranıyor…';
 try{
 const data=await fetchJson('https://itunes.apple.com/search?country=TR&media=movie&entity=movie&limit=20&term='+encodeURIComponent(q));
 if(token!==searchToken)return;
 results=data.results.filter(m=>m.trackId&&m.trackName).map(m=>({id:'movie-'+m.trackId,kind:'movie',name:m.trackName,episodes:[],genre:m.primaryGenreName,year:m.releaseDate?.slice(0,4),runtime:Math.round(m.trackTimeMillis/60000)||null,image:safeUrl(m.artworkUrl100),source:safeUrl(m.trackViewUrl),description:m.shortDescription||''}));
 stat.textContent=results.length?results.length+' film bulundu.':'Film bulunamadı. Manuel ekleyebilirsin.';renderResults()
 }catch{if(token===searchToken)stat.textContent='Film kataloğuna erişilemedi. Manuel ekleyebilirsin.'}return}
 stat.textContent='Katalog aranıyor…';results=starters.filter(x=>norm(x.name).includes(norm(q)));renderResults();
 try{const data=await fetchJson('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q));if(token!==searchToken||!$('#resultStatus'))return;results.push(...data.slice(0,20).map(r=>fromMaze(r.show)).filter(x=>!results.some(y=>norm(y.name)===norm(x.name))));stat.textContent=results.length?results.length+' sonuç bulundu.':'Sonuç yok. Manuel eklemeyi deneyebilirsin.';renderResults()}catch{if(token!==searchToken||!$('#resultStatus'))return;stat.textContent='Canlı kataloğa ulaşılamadı. Manuel ekleyebilirsin.'}
}
async function addResult(i){const x=results[i];if(!x||state.items.some(s=>s.id===x.id||norm(s.name)===norm(x.name)&&s.kind===x.kind))return;state.items.push(structuredClone(x));save();render();renderResults();toast(x.name+' arşivine eklendi.');if(x.mazeId){try{const rows=await fetchJson('https://api.tvmaze.com/shows/'+x.mazeId+'/episodes');const entry=itemBy(x.id);if(entry){entry.future=upcoming(rows);entry.episodes=mergeEpisodes(entry.episodes||[],mapEpisodes(rows,x.mazeId));save();render();toast(entry.episodes.length+' bölüm eklendi.')}}catch{toast('Dizi eklendi; bölüm bilgisi alınamadı.')}}}
function manual(){const name=$('#catalogSearch')?.value||'';showModal(mhead('Manuel içerik ekle','Arşivinde tutmak istediğin içeriği kaydet.')+`<form id="manualForm"><div class="field"><label>İçerik türü</label><select name="kind"><option value="series" ${catalogKind==='series'?'selected':''}>Dizi</option><option value="movie" ${catalogKind==='movie'?'selected':''}>Film</option></select></div><div class="field"><label>İçerik adı</label><input type="text" name="name" maxlength="100" value="${esc(name)}" required></div><div class="field"><label>Yıl (isteğe bağlı)</label><input type="number" name="year" min="1880" max="2100"></div><div class="field"><label>Resmi yayın sayfası (isteğe bağlı)</label><input type="url" name="source" placeholder="https://..." maxlength="500"></div><button class="primary" type="submit">Arşive ekle</button></form>`);$('#manualForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim(),kind=f.get('kind'),source=f.get('source').trim();if(!name||source&&!safeUrl(source)){toast('Geçerli bir isim ve HTTPS bağlantısı gir.');return}if(state.items.some(x=>norm(x.name)===norm(name)&&x.kind===kind)){toast('Bu içerik zaten arşivinde.');return}state.items.push({id:'manual-'+crypto.randomUUID(),kind,name,year:f.get('year'),source,episodes:[]});save();closeModal();render();toast(name+' arşive eklendi.')}}
function manualEpisode(){const x=itemBy(selected);if(!x)return;showModal(mhead('Bölüm ekle',x.name)+`<form id="epForm"><div class="field"><label>Sezon</label><input type="number" name="season" min="1" max="100" value="1" required></div><div class="field"><label>Bölüm numarası</label><input type="number" name="number" min="1" max="10000" required></div><div class="field"><label>Bölüm adı (isteğe bağlı)</label><input type="text" name="name" maxlength="100"></div><div class="field"><label>Resmi bölüm bağlantısı (isteğe bağlı)</label><input type="url" name="source" placeholder="https://..." maxlength="500"></div><button class="primary" type="submit">Bölümü ekle</button></form>`);$('#epForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),s=Number(f.get('season')),n=Number(f.get('number'));if(x.episodes.some(e=>e.season===s&&e.number===n)){toast('Bu bölüm zaten var.');return}const source=f.get('source').trim();if(source&&!safeUrl(source)){toast('Geçerli bir HTTPS bağlantısı gir.');return}x.episodes.push({id:'manualep-'+crypto.randomUUID(),season:s,number:n,name:f.get('name').trim()||n+'. Bölüm',source});save();closeModal();render();toast('Bölüm eklendi.')}}
async function sync(notify=true){if(busy)return;busy=true;render();$('#sync').disabled=true;let connected=state.items.filter(x=>x.mazeId),newCount=0,failed=0;for(const x of connected){try{const rows=await fetchJson('https://api.tvmaze.com/shows/'+x.mazeId+'/episodes');const current=itemBy(x.id);if(!current)continue;current.future=upcoming(rows);let mapped=mapEpisodes(rows,x.mazeId);
 const old=current.episodes||[];
 mapped=mergeEpisodes(old,mapped);
 const added=mapped.filter(e=>!old.some(o=>o.id===e.id));newCount+=added.length;
 if(old.length||current.initialCheckDone)state.news=[...new Set([...added.reverse().map(e=>e.id),...(state.news||[])])];current.episodes=mapped;current.initialCheckDone=true;
 // Use TVmaze poster when available, but preserve existing local assets.
 if(!current.image){try{const info=await fetchJson('https://api.tvmaze.com/shows/'+current.mazeId);current.image=info.image?.original||info.image?.medium||''}catch{}}
 }catch{failed++}}
 if(connected.length&&failed<connected.length)state.lastSync=Date.now();save();busy=false;drain();$('#sync').disabled=false;render();if(notify)toast(!connected.length?'Şu anda canlı kaynağa bağlı bir dizi yok. Eşref Tek için son doğrulanan üç bölüm Prime Video arşivinden.':failed===connected.length?'Kataloğa ulaşılamadı; arşivin korundu.':newCount+' yeni bölüm bulundu; mevcut fotoğraflar güncellendi.'+(failed?' Bazı diziler kontrol edilemedi.':''))}
function settings(){showModal(mhead('Ayarlar','Kişisel arşiv tercihlerin.')+`<div class="setting"><div><h3>Otomatik bölüm kontrolü</h3><p>TVmaze bağlantılı diziler, site açıldığında ve açık kaldığı sürece 6 saatte bir kontrol edilir.</p></div><input type="checkbox" id="auto" aria-label="Otomatik bölüm kontrolü" ${state.auto?'checked':''}></div><div class="setting"><div><h3>Veri saklama</h3><p>Arşivin Firebase ile eşitlenir. Cihaz değiştirmeden önce Senkronize yazısını bekle.</p></div></div><div class="notice">Site kapalıyken arka plan kontrolü yapılmaz. Eşref Tek'in ilk üç bölümü Prime Video'da doğrulandı. Yeni bölüm bilgileri TVmaze takviminden gelir. Bölüm bağlantıları resmi yayıncıda yeni sekmede açılır; Prime Video ortak bölüm listesini açar. Filmleri arayarak veya elle ekleyebilirsin.</div><button class="secondary" data-action="export">Arşivi JSON olarak indir</button><label class="filelabel">Yedeği geri yükle<input type="file" id="restore" accept=".json"></label>`);$('#restore').onchange=restoreBackup;$('#auto').onchange=e=>{state.auto=e.target.checked;save();render();toast('Tercihin kaydedildi.');if(state.auto)sync(false)}}
function player(id){const x=itemBy(selected);if(!x)return;const e=x.episodes.find(a=>a.id===id);const title=x.name+(e?' · '+e.name:'');showModal(mhead(title,'Resmi yayın kaynağı veya kendi video dosyan.')+`<video controls playsinline id="video"></video><label class="filelabel" for="file">İzleme hakkına sahip olduğun video dosyasını seç</label><input type="file" id="file" accept="video/*"><div class="notice">Bu oynatıcı yerel video dosyalarını açar. Dosya yüklenmez. Harici video kaynağı siteye aktarılmaz.</div><div class="actions">${sourceFor(x,e)?sourceButton(x,e):''}<button class="secondary" data-action="seenModal" data-id="${esc(id)}">${state.seen[id]?.done?'✓ İzlendi':'İzlendi işaretle'}</button></div>`);const video=$('#video');$('#file').onchange=ev=>{const f=ev.target.files[0];if(!f)return;if(activeVideoUrl)URL.revokeObjectURL(activeVideoUrl);activeVideoUrl=URL.createObjectURL(f);recordOpen(id);video.src=activeVideoUrl;video.load()};video.addEventListener('loadedmetadata',()=>{const t=state.seen[id]?.position||0;if(t<video.duration)video.currentTime=t});video.addEventListener('timeupdate',()=>{if(!Number.isFinite(video.duration))return;state.seen[id]={...state.seen[id],position:video.currentTime};if(Math.floor(video.currentTime)%5===0)save()});video.addEventListener('pause',save);video.addEventListener('ended',()=>{state.seen[id]={...state.seen[id],done:true,time:Date.now()};save();render();toast('İzlendi olarak işaretlendi.')});video.addEventListener('error',()=>toast('Bu video biçimi tarayıcı tarafından oynatılamadı.'))}
function toggleSeen(id){const old=state.seen[id]||{};state.seen[id]={...old,done:!old.done,time:Date.now()};save();render();toast(state.seen[id].done?'İzlendi olarak işaretlendi.':'İzlendi işareti kaldırıldı.')}
function remove(id){const x=itemBy(id);if(!x)return;showModal(mhead('Arşivden kaldır?',x.name+' arşivinden ve listenden kaldırılacak.')+`<div class="actions"><button class="danger" data-action="confirmRemove" data-id="${esc(id)}">Kaldır</button><button class="secondary" data-action="close">Vazgeç</button></div>`)}
function exportData(){const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='seyir-arsiv.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
document.addEventListener('click',e=>{let b=e.target.closest('[data-nav]');if(b){e.preventDefault();nav(b.dataset.nav);return}b=e.target.closest('[data-action]');if(!b)return;const id=b.dataset.id;switch(b.dataset.action){case'detail':detail(id);break;case'catalog':catalog();break;case'catalogKind':searchToken++;catalog(id);break;case'catalogSearch':catalogSearch();break;case'addResult':addResult(Number(id));break;case'manual':manual();break;case'close':closeModal();break;case'back':nav('home');break;case'favorite':if(state.favorites.includes(id)){state.favorites=state.favorites.filter(i=>i!==id);toast('Listenden kaldırıldı.')}else{state.favorites.push(id);toast('Listene eklendi.')}save();render();break;case'sync':sync();break;case'seen':toggleSeen(id);break;case'seenModal':toggleSeen(id);b.textContent=state.seen[id].done?'✓ İzlendi':'İzlendi işaretle';break;case'play':player(id);break;case'editBookmark':editBookmark(id);break;case'bulkBookmarks':bulkBookmarks();break;case'editTemplate':editTemplate();break;case'remove':remove(id);break;case'confirmRemove':{const x=itemBy(id);state.items=state.items.filter(i=>i.id!==id);state.favorites=state.favorites.filter(i=>i!==id);if(x){delete state.seen[id];x.episodes.forEach(e=>delete state.seen[e.id])}save();closeModal();nav('home');toast('İçerik kaldırıldı.');break}case'manualEpisode':manualEpisode();break;case'export':exportData();break;}});
$('#add').onclick=()=>catalog();$('#openCatalog').onclick=()=>catalog();$('#openSettings').onclick=settings;$('#sync').onclick=()=>sync();$('#search').oninput=e=>{query=e.target.value.trim();if(view==='detail')view='home';render()};
function startSeyir(){
setupSolo();upgradeSeasonTemplates();
render();if(state.auto&&(state.items.some(x=>x.mazeId&&!x.future)||!state.lastSync||Date.now()-state.lastSync>21600000)&&state.items.some(x=>x.mazeId))sync(false);setInterval(()=>{if(state.auto&&state.items.some(x=>x.mazeId))sync(false)},21600000);

}
boot();
