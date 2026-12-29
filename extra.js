'use strict';
let slide=0;
function dayTR(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date())}
function upcoming(rows){return rows.filter(e=>e.number!=null&&e.airdate>dayTR()).map(e=>({date:e.airdate,name:e.name||e.number+'. Bölüm'}))}
function entries(){return state.items.flatMap(x=>(x.kind==='movie'?[null]:x.episodes).map(e=>({x,e,id:e?.id||x.id})))}
function ordered(ids){const idx=new Map(entries().map(r=>[r.id,r]));return (ids||[]).map(id=>idx.get(id)).filter(Boolean)}
function recordOpen(id){
 const row=entries().find(r=>r.id===id);if(!row)return;
 state.recent=[id,...(state.recent||[]).filter(i=>i!==id&&(!row.e||!row.x.episodes.some(e=>e.id===i)))].slice(0,50);
 state.news=(state.news||[]).filter(i=>i!==id);save();badge()
}
function badge(){
 const b=$('#news'),n=ordered(state.news).length;
 b.textContent=n?'Bildirimler • '+n:'Bildirimler';b.classList.toggle('unread',n>0)
}
function cards(rows){
 return '<div class="episode-list">'+rows.map(({x,e,id})=>'<div class="episode"><div class="thumb">'+episodeThumbnail(x,e||x)+'</div><button class="eptext jump" data-action="detail" data-id="'+esc(x.id)+'"><h3>'+esc(x.name)+'</h3><small>'+esc(e?episodeLabel(e):x.year)+'</small></button><button class="quiet" data-action="seen" data-id="'+esc(id)+'">'+(state.seen[id]?.done?'✓ İzlendi':'İzlendi işaretle')+'</button>'+sourceButton(x,e)+'</div>').join('')+'</div>'
}
function resumePanel(){
 const rows=ordered(state.recent).filter(r=>!state.seen[r.id]?.done).slice(0,3);
 return rows.length?'<div class="sectionhead"><h2>Devam et</h2><p>Son açılanlar</p></div>'+cards(rows):''
}
function extraPage(v){
 if(v==='news'){
  const rows=ordered(state.news);
  page.innerHTML=intro('Yeni bölümler','Son kontrollerde arşivine eklenen bölümler.')+(rows.length?'<button class="quiet" data-action="readAll">Tümünü okundu işaretle</button>'+cards(rows):empty('Yeni bildirim yok','Yeni bölüm bulunduğunda burada görünecek.',false));return true
 }
 if(v==='stats'){
  const seen=entries().filter(r=>state.seen[r.id]?.done),eps=seen.filter(r=>r.e),known=seen.filter(r=>Number((r.e||r.x).runtime)>0);
  const minutes=known.reduce((n,r)=>n+Number((r.e||r.x).runtime),0);
  page.innerHTML=intro('İstatistikler','İzlendi işareti koyduğun içerikler.')+'<div class="metrics">'+[[new Set(eps.map(r=>r.x.id)).size,'Dizi'],[eps.length,'Bölüm'],[seen.length-eps.length,'Film'],[Math.floor(minutes/60)+' sa '+minutes%60+' dk','Toplam içerik süresi']].map(([n,label])=>'<article><strong>'+n+'</strong>'+label+'</article>').join('')+'</div><p class="notice">Süre, katalogda uzunluğu bilinen '+known.length+' içeriğin toplamıdır. Harici oynatıcıda geçen süre ölçülemez.</p><h2>Dizi ilerlemesi</h2><div class="shelf">'+state.items.filter(x=>x.kind==='series').map(tile).join('')+'</div>';return true
 }
 if(v==='calendar'){
  const ds=state.items.flatMap(x=>[...(x.future||[]),...x.episodes].filter(e=>e.date).map(e=>({x,e}))).sort((a,b)=>a.e.date.localeCompare(b.e.date));
  const show=xs=>xs.map(({x,e})=>'<button class="dateRow" data-action="detail" data-id="'+esc(x.id)+'"><b>'+esc(new Date(e.date+'T12:00:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'short'}))+'</b><span>'+esc(x.name)+' · '+esc(e.name)+'</span></button>').join('');
  page.innerHTML=intro('Yayın takvimi','TVmaze’de tarihi açıklanan bölümler.')+'<button class="secondary" data-action="sync">'+(busy?'Kontrol ediliyor…':'Takvimi güncelle')+'</button><h2>Bugün ve sonrası</h2>'+(show(ds.filter(r=>r.e.date>=dayTR()))||'<p class="notice">Planlanmış bölüm görünmüyor.</p>')+'<h2>Son yayınlar</h2>'+show(ds.filter(r=>r.e.date<dayTR()).reverse().slice(0,20));return true
 }
 return false
}
function checkBackup(raw){
 const d=JSON.parse(raw);
 const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]+$/.test(id)&&!Object.hasOwn(Object.prototype,id);
 const ids=new Set();
 function check(r){
  if(!validId(r.id)||ids.has(r.id)||typeof r.name!=='string'||(r.runtime!=null&&!Number.isFinite(r.runtime)))throw Error();
  ids.add(r.id);
  for(const k of ['image','customSource','source','linkTemplate','year','genre','status','description','date','alias'])if(r[k]!=null&&typeof r[k]!=='string')throw Error()
 }
 if(!Array.isArray(d.items)||!Array.isArray(d.favorites)||!d.seen||typeof d.seen!=='object'||Array.isArray(d.seen))throw Error();
 for(const x of d.items){
  check(x);
  if(!['movie','series'].includes(x.kind)||!Array.isArray(x.episodes)||(x.mazeId!=null&&!Number.isInteger(x.mazeId)))throw Error();
  for(const e of x.episodes){check(e);if(!Number.isInteger(e.season)||!Number.isInteger(e.number))throw Error()}
  if(x.future&&!x.future.every(e=>typeof e.date==='string'&&typeof e.name==='string'))throw Error()
 }
 for(const k of ['recent','news','favorites'])if(d[k]!=null&&(!Array.isArray(d[k])||!d[k].every(validId)))throw Error();
 return {...fresh(),...d,sourceVersion:4}
}
async function restoreBackup(ev){
 const file=ev.target.files[0];if(!file)return;
 try{
 if(file.size>10000000)throw Error();
 const next=checkBackup(await file.text());
 if(busy){alert('Güncelleme bittikten sonra tekrar dene.');return}
 if(!confirm(next.items.length+' içerik bulundu. Arşivin yedekle değiştirilsin mi? Bulut açıksa bu değişiklik diğer cihazlara da gider.'))return;
 if(cloudMode&&new TextEncoder().encode(JSON.stringify(next)).length>900000){alert('Bu yedek bulut boyut sınırını aşıyor.');return}
 state=next;upgradeSeasonTemplates();persist();closeModal();nav('home');toast('Yedek geri yüklendi.')
 }catch{alert('Yedek yüklenemedi. Seyir JSON dosyasını ve tarayıcı depolama alanını kontrol et.')}finally{ev.target.value=''}
}
function rotate(n){
 if(!state.items.length)return;
 slide=(slide+n+state.items.length)%state.items.length;render()
}
function setupSolo(){
 $('#news').onclick=()=>nav('news');
 document.addEventListener('click',ev=>{
 const a=ev.target.closest('[data-open]');if(a)recordOpen(a.dataset.open);
 const b=ev.target.closest('[data-action]');if(!b)return;
 switch(b.dataset.action){
 case 'readAll':state.news=[];save();render();break;
 case 'nextSlide':rotate(1);break;case 'prevSlide':rotate(-1);break;
 case 'local':{const r=entries().find(t=>t.id===b.dataset.id);if(r){selected=r.x.id;player(r.id)}break}
 }
 });
 setInterval(()=>{if(view==='home'&&!query&&!dialog.open&&!document.hidden&&state.items.length>1&&window.scrollY<60&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('.hero:hover,.hero:focus-within')&&!page.contains(document.activeElement))rotate(1)},9500)
}
