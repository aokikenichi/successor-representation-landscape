import {el} from '../explorers/dom.mjs';

export const fmt=(value,places=5)=>typeof value==='number'?Number(value.toFixed(places)).toString():String(value??'');
export const precise=value=>value.toExponential(3);
export function table(title,headers,rows,{classes='',rowLabel=false}={}) {
  const head=el('thead',{},el('tr',{},headers.map(name=>el('th',{scope:'col'},name))));
  const body=el('tbody',{},rows.map(row=>el('tr',{},row.map((value,i)=>
    rowLabel&&i===0?el('th',{scope:'row'},value):el('td',{},value)))));
  return el('div',{class:'table-scroll',role:'region',tabindex:'0','aria-label':title},
    el('table',{class:classes},el('caption',{},title),head,body));
}
export function heat(title,rows,{selected=-1,max=Math.max(1e-15,...rows.flat().map(Math.abs)),columns,labels,signed=false,header='始点',rowClass=''}={}) {
  const heads=columns??rows[0].map((_,i)=>i);
  const lab=labels??rows.map((_,i)=>i);
  const color=value=>signed&&value<0?'#a67ab1':'#549c8e';
  const result=table(title,[header,...heads],rows.map((row,i)=>[lab[i],...row.map(value=>fmt(value))]),{classes:'heat-table '+rowClass,rowLabel:true});
  [...result.querySelectorAll('tbody tr')].forEach((tr,i)=>{
    tr.classList.toggle('selected',i===selected);
    [...tr.cells].slice(1).forEach((cell,j)=>{
      cell.style.setProperty('--heat',String(Math.min(1,Math.abs(rows[i][j])/max)));
      cell.style.setProperty('--heat-color',color(rows[i][j]));
    });
  });
  return result;
}
export function gridHeat(title,values,{max=Math.max(...values.map(Math.abs)),start,signed=false}={}) {
  return el('figure',{class:'grid-figure'},el('figcaption',{},title),
    el('div',{class:'heat-grid','aria-hidden':'true'},values.map((value,i)=>el('span',{
      class:i===start?'start':null,
      style:'--heat:'+Math.min(1,Math.abs(value)/(max||1))+';--heat-color:'+(signed&&value<0?'#694a7b':'#438c83'),
      title:'('+Math.floor(i/10)+', '+i%10+') '+fmt(value)}))),
    el('p',{class:'source'},signed?'紫は負、緑は正。数値は直後の表。':'0〜'+fmt(max)+'。輪郭は始点、数値は直後の表。'));
}
export const rowsOf=(values,width)=>Array.from({length:Math.ceil(values.length/width)},(_,i)=>values.slice(i*width,(i+1)*width));

export function bars(title,rows) {
  const span=Math.max(1e-15,...rows.map(([,v])=>Math.abs(v)));
  return el('figure',{class:'lab-bars'},el('figcaption',{},title),el('ul',{},rows.map(([name,value])=>
    el('li',{},el('span',{},name),el('span',{class:'lab-bar','aria-hidden':'true',style:'--bar:'+Math.abs(value)/span+';--bar-color:'+(value<0?'#694a7b':'#318880')}),el('strong',{},fmt(value))))));
}

const NS='http://www.w3.org/2000/svg';
const svg=(tag,attrs,text)=>{
  const node=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if(text!=null) node.textContent=text;
  return node;
};
export function transitionDiagram(P,start) {
  const diagram=svg('svg',{viewBox:'0 0 390 125',role:'img','aria-label':'状態遷移。選択した始点 '+start+' の遷移確率は表を参照。'});
  const defs=svg('defs',{});
  const marker=svg('marker',{id:'matrix-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto'});
  marker.append(svg('path',{d:'M0 0L10 5L0 10Z',fill:'#176a68'}));
  defs.append(marker);
  diagram.append(defs);
  const nodes=P.map((_,i)=>[37+i*79,i%2?79:46]);
  for(const [i,row] of P.entries()) for(const [j,probability] of row.entries()) {
    if(probability===0) continue;
    const [[x1,y1],[x2,y2]]=[nodes[i],nodes[j]];
    const d=Math.hypot(x2-x1,y2-y1),clip=d?20/d:0;
    const off=i<j?-12:12;
    const path=i===j?'M'+(x1-14)+' '+(y1-10)+'q14 -36 28 0':
      'M'+(x1+(x2-x1)*clip)+' '+(y1+(y2-y1)*clip)+' Q'+(x1+x2)/2+' '+((y1+y2)/2+off)+' '+(x2-(x2-x1)*clip)+' '+(y2-(y2-y1)*clip);
    const edge=svg('path',{d:path,fill:'none',stroke:'#176a68','marker-end':'url(#matrix-arrow)','stroke-width':i===start?2:1,opacity:i===start?1:.28});
    edge.append(svg('title',{},i+' → '+j+' · '+probability));
    diagram.append(edge);
  }
  nodes.forEach(([x,y],i)=>{
    diagram.append(svg('circle',{cx:x,cy:y,r:17,stroke:'#176a68','stroke-width':i===start?3:1.5,fill:i===start?'#cbebe0':'#fff'}),
      svg('text',{x,y:y+5,'text-anchor':'middle',fill:'#122641'},i));
  });
  return el('figure',{class:'grid-figure'},el('figcaption',{},'遷移構造 · 始点 '+start),diagram);
}
