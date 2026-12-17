// The cover belongs only to the initial screen. Leave pauses and results unobstructed.
const tile = document.body.dataset.tile;
if (tile) {
  const panel = document.querySelector('.card,.modalcard,.overlay article');
  panel.classList.add('welcome');
  panel.style.setProperty('--tile-x', (tile % 2) * 100 + '%');
  panel.style.setProperty('--tile-y', Math.floor(tile / 2) * 50 + '%');
  document.getElementById('start').addEventListener('click', () => panel.classList.remove('welcome'), {once:true});
}
if (document.body.hasAttribute('data-webgl')) {
  window.addEventListener('error', e => {
    if (!/WebGL context|WebGL 2|WebGL2/i.test(e.message) || document.querySelector('.gpu-warning')) return;
    const message=document.createElement('div');
    message.className='gpu-warning';
    message.innerHTML='<strong>这个浏览器暂时无法启动 3D 场景</strong><span>可尝试开启硬件加速，或换用支持 WebGL 2 的浏览器。</span><a href="../">回到大厅</a><a href="../christmas-stack/">玩圣诞叠叠乐</a>';
    document.body.append(message);
  });
}
