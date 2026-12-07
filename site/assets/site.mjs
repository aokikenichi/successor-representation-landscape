document.documentElement.classList.add('js');
const menu=document.querySelector('#menu');
const nav=document.querySelector('#main-nav');
const mobile=matchMedia('(max-width:959px)');
function menuState(open) {
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
function responsive() {
  menu.hidden=!mobile.matches;
  menuState(false);
}
responsive();
mobile.addEventListener('change',responsive);
menu.addEventListener('click',() => menuState(!nav.classList.contains('open')));
nav.addEventListener('click',event => {if(event.target.closest('a')) menuState(false);});
document.addEventListener('keydown',event => {
  if(event.key==='Escape'&&nav.classList.contains('open')) {menuState(false);menu.focus();}
});

for(const motif of document.querySelectorAll('[data-motif]')) {
  const paths=['A → B → D','B → D','C → D','D → D'];
  const nodes=[[0,1,3],[1,3],[2,3],[3]];
  const controls=motif.querySelector('.motif-controls');
  function select(index) {
    for(const button of controls.querySelectorAll('button')) button.setAttribute('aria-pressed',String(Number(button.dataset.start)===index));
    for(const node of motif.querySelectorAll('[data-node]')) node.classList.toggle('selected',nodes[index].includes(Number(node.dataset.node)));
    for(const edge of motif.querySelectorAll('[data-edge]')) edge.style.opacity=nodes[index].includes(Number(edge.dataset.edge))?'1':'.35';
    for(const row of motif.querySelectorAll('[data-source]')) row.classList.toggle('selected',Number(row.dataset.source)===index);
    const row=motif.querySelector('[data-source="'+index+'"]');
    const amounts=[...row.cells].slice(1).map((cell,i) => 'ABCD'[i]+'='+cell.textContent);
    motif.querySelector('[data-motif-caption]').textContent='始点 '+row.cells[0].textContent+' からの経路は '+paths[index]+'。時刻0を含む占有度は '+amounts.join('、')+'。';
  }
  controls.hidden=false;
  controls.addEventListener('click',event => {
    const button=event.target.closest('[data-start]');
    if(button) select(Number(button.dataset.start));
  });
  select(0);
}

function revealAnchor() {
  const key=location.hash.slice(1);
  const target=document.getElementById(key);
  if(!target) return;
  for(let node=target.parentElement;node;node=node.parentElement) {
    if(node instanceof HTMLDetailsElement) node.open=true;
  }
  requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
}
revealAnchor();
window.addEventListener('hashchange',revealAnchor);

const mode=document.body.dataset.mode;
if(mode) {
  const root=document.querySelector('#explorer,#lab');
  async function boot() {
    try {
      if(mode==='lab') await (await import('./labs/ui.mjs')).mountLab(root);
      else await (await import('./explorers/index.mjs')).mountExplorer(root,mode);
    } catch {
      const status=document.createElement('p');
      status.setAttribute('role','alert');
      status.className='error';
      status.textContent='データを読み込めませんでした。';
      const retry=document.createElement('button');
      retry.type='button';
      retry.textContent='再試行';
      retry.addEventListener('click',boot,{once:true});
      root.replaceChildren(status,retry);
    }
  }
  boot();
}

// Cross-site series links, shared by every page.
const seriesBase='https://aokikenichi.github.io/';
const seriesItems=[
  ['', '個人サイトへ戻る'],
  ['jepa-research-landscape/', 'JEPA'],
  ['successor-representation-landscape/', 'SR'],
  ['active-inference-research-landscape/', '能動推論']
];
function seriesNav(footer=false) {
  const node=document.createElement('nav');
  node.className='wrap series-nav'+(footer?' series-footer':'');
  node.setAttribute('aria-label','研究シリーズと個人サイト');
  for (const [path,label] of seriesItems) {
    if(path==='jepa-research-landscape/'){
      const title=document.createElement('span');title.className='series-label';title.textContent='研究シリーズ';node.append(title);
    }
    const a=document.createElement('a');a.href=seriesBase+path;a.textContent=label;
    if(path==='successor-representation-landscape/')a.setAttribute('aria-current','true');
    node.append(a);
  }
  return node;
}
const seriesHeader=document.querySelector('.site-header');
if(seriesHeader)seriesHeader.append(seriesNav());
const seriesFooter=document.querySelector('.site-footer');
if(seriesFooter){
  const originalNav=seriesFooter.querySelector('nav');
  if(originalNav)for(const a of originalNav.querySelectorAll('a')){
    if(seriesItems.some(([path])=>a.href===seriesBase+path))a.remove();
  }
  seriesFooter.append(seriesNav(true));
}
