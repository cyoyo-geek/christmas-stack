const catalogue = [
  ['christmas-stack','圣诞叠叠乐','经典冲榜，或在惊魂平衡中迎着暴雪叠礼盒。','技巧','堆叠 物理 圣诞节 恐怖 礼物',-1],
  ['iron-hoop','飞驰滚铁环','穿过灯市，跃过横杆，集齐九枚铜钱开启风火冲刺。','技巧','滚铁环 竞速 跑酷 铜钱 跳跃 国风',6,true],
  ['spring-ink','春联别沾墨','落笔迎春，别让小橘猫抢先盖章。','休闲','写春联 毛笔 猫咪 书法',0],
  ['chalk-dash','课间大闪避','盯住飞来的粉笔，从缝隙里闪过去！','反应','躲粉笔 学校 闪躲',1,true],
  ['autumn-yard','扫秋叶','挥动竹扫帚，把江南小院的秋色扫作一堆。','休闲','落叶 银杏 庭院 解压',2,true],
  ['lucky-jars','敲福罐','听锣起手，敲碎红福罐，捞一场金币雨。','反应','庙会 敲罐子 击打 解压',3,true],
  ['sky-plates','点飞盘','青花瓷划过云海，抓住它悬停的瞬间。','技巧','飞碟 瓷盘 射击 打靶',4,true],
  ['cloud-pop','消烦恼','戳散乌云和烦恼，给晴天腾个位置。','反应','通知 解压 云朵 轻松',5,true]
].map(([id,name,desc,category,keywords,cover,three])=>({id,name,desc,category,keywords,cover,three}));
const $=s=>document.querySelector(s);
const storage = key=>{ try{return localStorage.getItem(key)}catch{return null} };
let saved=new Set(), category='全部', current=0, favourites=false;
try { saved=new Set(JSON.parse(storage('cyoyo.saved')||'[]').filter(id=>catalogue.some(g=>g.id===id))); }catch{}
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const link=game=> './'+game.id+'/';
const artwork=game=>game.id==='iron-hoop' ? '<span class="cover festival"></span>' : game.cover<0 ?
  '<span class="cover winter"><img src="./christmas-stack/art/sleigh.webp" alt=""></span>' :
  '<span class="cover" style="--x:'+(game.cover%2)*100+'%;--y:'+Math.floor(game.cover/2)*50+'%"></span>';
function select(n){
  current=(n+catalogue.length)%catalogue.length;
  const game=catalogue[current];
  $('#art').innerHTML=artwork(game);
  $('#number').textContent='0'+(current+1)+' / 0'+catalogue.length;
  $('#featured h1').textContent=game.name;
  $('#summary').textContent=game.desc;
  $('#launch').href=link(game);
  $('#like').setAttribute('aria-pressed',saved.has(game.id));
}
function toggle(id){
  if(saved.has(id))saved.delete(id);else saved.add(id);
  try{localStorage.setItem('cyoyo.saved',JSON.stringify([...saved]))}catch{}
  $('#like').setAttribute('aria-pressed',saved.has(catalogue[current].id));
  render();
}
const filters=['全部','3D','休闲','反应','技巧'];
const tr = x => (window.t ? window.t(x) : x);
for (const name of filters){
  const btn=document.createElement('button');btn.textContent=name;btn.dataset.cat=name;
  btn.onclick=()=>{category=btn.dataset.cat;favourites=false;render()};
  $('nav').append(btn);
}
function render(){
  const query=$('input').value.trim().toLowerCase();
  const subset=catalogue.filter(g=>(!favourites||saved.has(g.id)) &&
    (category==='全部'||g.category===category||(category==='3D'&&g.three)) &&
    [g.name,g.desc,g.category,g.keywords,g.id,g.three?'3d':'',tr(g.name),tr(g.desc),tr(g.category),tr(g.keywords)].join(' ').toLowerCase().includes(query));
  $('#featured').hidden=!!query||favourites||category!=='全部';
  $('#saved').setAttribute('aria-pressed',favourites);
  $('#count').textContent=saved.size;
  $('small').textContent=subset.length;
  $('nav').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',!favourites&&btn.dataset.cat===category));
  $('#empty').hidden=!!subset.length;
  $('#empty p').textContent=favourites&&!saved.size?'点一下爱心，把喜欢的游戏放在这里。':'没找到匹配的游戏';
  $('#games').replaceChildren();
  for(const g of [...subset.filter(g=>g.cover>=0),...subset.filter(g=>g.cover<0)]){
    const card=document.createElement('article');
    const best=Number(storage(g.cover<0?'xmas.bestScore':'cyoyo.'+g.id+'.best'));
    const tag=(g.three?'3D · ':'')+g.category;
    card.innerHTML='<a href="'+link(g)+'"><div class="picture">'+artwork(g)+'<span class="play">'+icon('play')+'</span></div>'+
      '<div class="info"><h3>'+g.name+'</h3><span>'+tag+'</span></div></a>'+
      '<button class="circle" aria-label="收藏'+g.name+'" aria-pressed="'+saved.has(g.id)+'">'+icon('heart')+'</button>';
    if(best>0)card.querySelector('h3').title='本机最高分 '+best;
    card.querySelector('button').onclick=()=>{ toggle(g.id); $('article a[href="'+link(g)+'"] + button')?.focus({preventScroll:true}); };
    $('#games').append(card);
  }
}
$('#like').onclick=()=>toggle(catalogue[current].id);
$('#next').onclick=()=>select(current+1);
$('#prev').onclick=()=>select(current-1);
$('#saved').onclick=()=>{category='全部';favourites=!favourites;$('input').value='';render()};
$('#reset').onclick=()=>{category='全部';favourites=false;$('input').value='';render()};
$('#random').onclick=()=>{const pool=[...document.querySelectorAll('article a')]; if(!pool.length)return $('#reset').click(); pool[Math.floor(Math.random()*pool.length)].click()};
$('input').oninput=render;
window.addEventListener('pageshow',render);
window.addEventListener('cyoyo:langchange',render);
select(0);render();
