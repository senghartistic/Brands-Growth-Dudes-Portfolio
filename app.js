const $ = selector => document.querySelector(selector);
const dialog = $('dialog'), visible = new Set();
let paused=false, sound=false, active=$('#reel'), standby=$('#buffer');
const score=$('#score');
function sync(video){
  const playing=visible.has(video)&&!document.hidden&&(!paused||video!==active)&&!dialog.open;
  if(!playing)video.pause();
  else{
    if(video.dataset.src&&!video.hasAttribute('src'))video.src=video.dataset.src;
    video.play().catch(()=>{});
  }
  if(video===active){
    if(playing&&sound)score.play().catch(()=>setSound(false));
    else score.pause();
  }
}
function refresh(){visible.forEach(sync)}
const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(target.closest('.hero')&&target!==active)continue;
    if(isIntersecting)visible.add(target);else visible.delete(target);
    sync(target);
  }
});
document.addEventListener('visibilitychange',refresh);
function setSound(on){
  sound=on;
  $('#sound').setAttribute('aria-pressed',String(on));
  $('#audioLabel').textContent=on?'Sound on':'Sound off';
  if(!on)score.pause();
}
if(active){
  let queue=[],current=0;
  function prepare(){
    if(!queue.length){
      queue=Array.from({length:9},(_,i)=>i);
      for(let i=queue.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [queue[i],queue[j]]=[queue[j],queue[i]];
      }
      if(queue.at(-1)===current)queue.unshift(queue.pop());
    }
    const next=queue.pop();
    standby.dataset.index=next;
    standby.preload='auto';
    standby.src='media/hero'+next+'.mp4';
    standby.load();
  }
  function advance(){
    if(standby.readyState<2){
      standby.onloadeddata=advance;
      return;
    }
    standby.onloadeddata=null;
    const playing=visible.delete(active);
    observer.unobserve(active);
    active.pause();
    [active,standby]=[standby,active];
    current=Number(active.dataset.index);
    active.classList.add('on');
    standby.classList.remove('on');
    if(playing)visible.add(active);
    observer.observe(active);
    sync(active);
    setTimeout(prepare,520);
  }
  active.classList.add('on');
  active.onended=standby.onended=advance;
  observer.observe(active);
  queue=[1,2,3,4,5,6,7,8];
  for(let i=queue.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]];
  }
  prepare();
  $('#sound').onclick=()=>{setSound(!sound);if(paused)$('#pause').click();else sync(active)};
  $('#pause').onclick=()=>{
    paused=!paused;
    $('#pause').textContent=paused?'▶':'Ⅱ';
    $('#pause').setAttribute('aria-label',paused?'Play showreel':'Pause showreel');
    sync(active);
  };
}

const toggle = $('#toggle');
function menu(open) {
  toggle.setAttribute('aria-expanded',open);
  $('#menu').classList.toggle('open',open);
}
toggle.onclick=()=>menu(toggle.getAttribute('aria-expanded')!=='true');
$('header').addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function watch(f) {
  $('#title').textContent=f.title;
  $('#drive').href=f.link;
  const frame=document.createElement('iframe');
  frame.src='https://drive.google.com/file/d/'+f.id+'/preview';
  frame.title=f.title;
  frame.loading='lazy';
  frame.allow='autoplay; fullscreen';
  frame.allowFullscreen=true;
  $('#player').className=f.wide?'wide':'';
  $('#player').replaceChildren(frame);
  dialog.showModal();
  refresh();
}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
dialog.onclose=()=>{$('#player').replaceChildren();refresh()};
const categoryButtons=[...document.querySelectorAll('#filters button')];
function choose(key){
  if(!categoryButtons.some(b=>b.dataset.key===key))key='stills';
  categoryButtons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===key));
  document.querySelectorAll('.shelf').forEach(s=>s.hidden=s.dataset.for!==key);
}
if(categoryButtons.length){
  document.querySelectorAll('.collection img').forEach(img=>{
    const path=img.getAttribute('src');
    if(!/^(media\/m|[0-9])/.test(path))return;
    const preview=document.createElement('video');
    preview.muted=true;
    preview.loop=true;
    preview.playsInline=true;
    preview.preload='none';
    preview.dataset.src=path.startsWith('media/')?path.replace('.webp','.mp4'):'clip'+path.replace('.webp','.mp4');
    preview.poster=path;
    preview.setAttribute('aria-hidden','true');
    img.replaceWith(preview);
    observer.observe(preview);
  });
  choose(new URLSearchParams(location.search).get('category'));
  for(const button of categoryButtons)button.onclick=()=>{
    const key=button.dataset.key;
    choose(key);
    try{history.replaceState(null,'','?category='+key+'#work')}catch{}
  };
}
function tile(f){
  const el=document.createElement('button');
  el.className=f.wide?'film wide':'film';
  el.setAttribute('aria-label','Watch '+f.title);
  el.innerHTML=`<div><video muted loop playsinline preload="none" aria-hidden="true" poster="${f.poster}" data-src="${f.src}"></video><span>▶</span></div>`;
  el.append(f.title);
  el.onclick=()=>watch(f);
  $('#grid').append(el);
  const v=el.querySelector('video');
  v.muted=true;
  observer.observe(v);
}
const gallery=$('.gallery');
if(gallery){
  const {kind,ids}=gallery.dataset, keys=JSON.parse(ids);
  if(kind==='album'){
    const {name,photos}=albums[keys];
    const grid=$('#grid');
    grid.className='photos';
    let selected=0;
    function openPhoto(i){
      selected=(i+photos.length)%photos.length;
      $('#title').textContent=name;
      $('#drive').hidden=true;
      $('#photoNav').hidden=false;
      $('#player').className='photo';
      const img=new Image();
      img.src='media/a'+photos[selected]+'.jpg';
      img.alt=name;
      $('#player').replaceChildren(img);
      if(!dialog.open)dialog.showModal();
    }
    photos.forEach((n,i)=>{
      const el=document.createElement('button');
      el.innerHTML=`<img loading="lazy" width="${photoSizes[n][0]}" height="${photoSizes[n][1]}" src="media/a${n}.jpg" alt="${name}">`;
      el.setAttribute('aria-label','Enlarge photograph from '+name+' ('+(i+1)+')');
      el.onclick=()=>openPhoto(i);
      grid.append(el);
    });
    $('#previous').onclick=()=>openPhoto(selected-1);
    $('#next').onclick=()=>openPhoto(selected+1);
    dialog.onkeydown=e=>{
      if(e.key==='ArrowLeft')openPhoto(selected-1);
      if(e.key==='ArrowRight')openPhoto(selected+1);
    };
    let start;
    dialog.ontouchstart=e=>start=e.touches[0].clientX;
    dialog.ontouchend=e=>{
      const distance=e.changedTouches[0].clientX-start;
      if(Math.abs(distance)>60)openPhoto(selected-Math.sign(distance));
    };
  }else if(kind==='movies'||kind==='old'){
    keys.forEach(i=>tile(kind==='old'?{...films[i],src:'clip'+i+'.mp4'}:additions.find(f=>f.key===i)));
    if(keys.length===1)$('#grid').className='single';
  }
}
if($('#sites')) sites.forEach(([name,url],i)=>{
  const a=document.createElement('a');
  a.href=url.replace('http:','https:');a.target='_blank';a.rel='noopener';
  a.innerHTML=`<div class="browser"><div><span></span>${new URL(url).hostname}</div><img loading="lazy" src="media/web${i}.jpg" width="1366" height="840" alt=""></div><span></span>`;
  a.lastElementChild.textContent=name;
  $('#sites').append(a);
});

$('#copy').onclick=async()=>{
  const address='senghartistic@gmail.com';
  try{await navigator.clipboard.writeText(address);$('#copy').textContent='Copied'}
  catch{window.prompt('Copy email',address)}
  setTimeout(()=>$('#copy').textContent='Copy email',2000);
};
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const objects=[...document.querySelectorAll('.object')];
let requested=false;
function parallax(){
  requested=false;
  objects.forEach(obj=>{
    const scale=Math.max(-1,Math.min(1,obj.parentElement.getBoundingClientRect().top/innerHeight));
    obj.style.transform=motion.matches?'none':`translateY(${scale*42}px) rotate(${scale*9}deg)`;
  });
}
addEventListener('scroll',()=>{if(!requested){requested=true;requestAnimationFrame(parallax)}},{passive:true});
parallax();
const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{
  if(e.isIntersecting){e.target.classList.add('entered');reveal.unobserve(e.target)}
}));
document.querySelectorAll('h2,.portrait,.ledger').forEach(el=>reveal.observe(el));
