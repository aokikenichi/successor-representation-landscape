import {a,badge,btn,citation,el,empty,fetchData,inline,pageTop,paperLink,selectField,urlForm} from './dom.mjs';

const ns='http://www.w3.org/2000/svg';
function svg(tag,attributes,text) {
  const node=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  if(text) node.textContent=text;
  return node;
}
const colors={
  citation:['#17435a','0'],
  math:['#176a68','8 3'],
  empirical:['#694a7b','2 4'],
  conceptual:['#786119','4 4'],
  proposed:['#9d2e20','10 3 2 3']
};
function family(relation) {
  if(/citation/i.test(relation)) return 'citation';
  if(/math|special|generaliz|algorithm|derived|extension|approximation/i.test(relation)) return 'math';
  if(/evidence|empirical|supports|challenge|test/i.test(relation)) return 'empirical';
  if(/potential|hypoth|integration|speculat/i.test(relation)) return 'proposed';
  return 'conceptual';
}
const legend={citation:'引用',math:'数理・手法',empirical:'実証',conceptual:'概念上の対応',proposed:'統合仮説'};
const ranks={'Research Area':0,'Concept':1,'Algorithm':2,'Paper':3,'Claim':4,'Formula':4};
const callout=(key,text)=>el('p',{},el('strong',{},key+' '),text);

export async function researchMap(root) {
  const [data,papers]=await Promise.all(['research-map','papers'].map(fetchData));
  const nodes=new Map(data.nodes.map(node=>[node.node_id,node]));
  const byPaper=new Map(papers.map(paper=>[paper.paper_id,paper]));
  const fields=[
    selectField('view','表示するマップ',data.views.map(view=>[view.view_id,view.name])),
    selectField('relation','関係種別',data.relation_types,{multiple:true})
  ];

  function graph(shown,edges,selected,choose) {
    const sorted=shown.map((id,index)=>({id,index,rank:ranks[nodes.get(id).node_type]??1})).sort((a,b)=>a.rank-b.rank||a.index-b.index);
    const width=730, row=79, height=Math.ceil(shown.length/3)*row+42;
    const coordinates=new Map(sorted.map(({id},i)=>[id,[128+i%3*237,49+Math.floor(i/3)*row]]));
    const chart=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'研究関係のグラフ。下のノード一覧から選択できます。'});
    const defs=svg('defs',{});
    for(const [key,[color]] of Object.entries(colors)) {
      const marker=svg('marker',{id:'arrow-'+key,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto'});
      marker.append(svg('path',{d:'M0 0L10 5L0 10Z',fill:color}));
      defs.append(marker);
    }
    chart.append(defs);
    for(const edge of edges) {
      const [x1,y1]=coordinates.get(edge.source_node_id),[x2,y2]=coordinates.get(edge.target_node_id);
      const kind=family(edge.relation_type),[stroke,dash]=colors[kind],dx=x2-x1,dy=y2-y1;
      const inset=Math.min(Math.abs(dx)>0?100/Math.abs(dx):Infinity,Math.abs(dy)>0?19/Math.abs(dy):Infinity)+.007;
      const route=svg('path',{d:'M'+(x1+dx*inset)+' '+(y1+dy*inset)+'L'+(x2-dx*inset)+' '+(y2-dy*inset),
        fill:'none',stroke,'stroke-width':edge.source_node_id===selected||edge.target_node_id===selected?2.8:1.7,'stroke-dasharray':dash,
        ...(edge.directionality==='directed'?{'marker-end':'url(#arrow-'+kind+')'}:{})});
      route.append(svg('title',{},edge.relation_type+' · '+edge.description));
      chart.append(route);
    }
    for(const {id} of sorted) {
      const [x,y]=coordinates.get(id), node=nodes.get(id), active=id===selected;
      const group=svg('g',{transform:'translate('+x+' '+y+')','data-node':id});
      group.style.cursor='pointer';
      group.append(svg('rect',{x:-104,y:-20,width:208,height:40,rx:7,fill:active?'#cde7df':'#f5f9f8',stroke:active?'#176a68':'#869eaa','stroke-width':active?3:1.25}));
      const chars=[...node.label];
      const label=chars.length>25?chars.slice(0,24).join('')+'…':node.label;
      const labelElement=svg('text',{'text-anchor':'middle',y:5,fill:'#122641','font-size':13},label);
      if(label.length>18) labelElement.setAttribute('font-size','11');
      group.append(labelElement,svg('title',{},node.label+' · '+node.node_type));
      group.addEventListener('click',()=>choose(id));
      chart.append(group);
    }
    return el('div',{class:'map-graphic',tabindex:'0',role:'region','aria-label':'研究マップ図'},chart);
  }

  function edgeDetail(edge) {
    return el('details',{class:'map-edge'},
      el('summary',{},edge.relation_type+' · '+nodes.get(edge.source_node_id).label+
        (edge.directionality==='directed'?' → ':' ↔ ')+nodes.get(edge.target_node_id).label),
      el('p',{},edge.description),edge.assumptions?callout('成立条件',edge.assumptions):null,
      callout('確認状態',edge.verification_status),
      el('p',{},inline(edge.supporting_paper_ids.map(id=>paperLink(byPaper.get(id))))),
      edge.source_url?citation({url:edge.source_url},'関係の出典'):null);
  }

  urlForm(root,{fields,defaults:{view:'overview'},extraKeys:['node'],render:(params,update,reset)=>{
    const view=data.views.find(item=>item.view_id===params.get('view'))??data.views[0];
    const selected=nodes.get(params.get('node'));
    const choices=params.getAll('relation');
    const relationEdges=data.edges.filter(edge=>!choices.length||choices.includes(edge.relation_type));
    const neighbors=selected?relationEdges.filter(edge=>[edge.source_node_id,edge.target_node_id].includes(selected.node_id)):[];
    const adjacent=neighbors.map(edge=>edge.source_node_id===selected?.node_id?edge.target_node_id:edge.source_node_id);
    const visible=[...new Set([...view.initial_node_ids,...(selected?[selected.node_id]:[]),...adjacent.slice(0,12)])];
    const edges=relationEdges.filter(edge=>visible.includes(edge.source_node_id)&&visible.includes(edge.target_node_id));
    const choose=id=>{
      update(next=>{next.set('node',id);return next;});
      root.querySelector('.map-node-list [aria-pressed=true]')?.focus({preventScroll:true});
    };
    const buttons=ids=>ids.map(id=>{
      const button=btn(nodes.get(id).label,{'aria-pressed':String(id===selected?.node_id)});
      button.addEventListener('click',()=>choose(id));
      return button;
    });
    const contributions=selected?[...new Set(neighbors.flatMap(edge=>edge.supporting_paper_ids).concat(byPaper.has(selected.entity_id)?[selected.entity_id]:[]))]:[];
    return [pageTop(view.name+' · '+edges.length+' 関係'),el('div',{class:'map-grid'},
      el('div',{},graph(visible,edges,selected?.node_id,choose),
        el('p',{class:'source'},Object.entries(legend).map(([key,label])=>el('span',{class:'edge-legend'},
          svg('svg',{width:30,height:12,'aria-hidden':'true'}),label)).map((item,i)=>{
            const [color,dash]=Object.values(colors)[i];
            item.firstChild.append(svg('path',{d:'M0 6H30',fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':dash}));
            return item;
          })),
        el('div',{class:'map-node-list','aria-label':'表示中のノード'},buttons(visible)),
        el('details',{},el('summary',{},'ビュー外を含む全ノードから選ぶ'),el('div',{class:'map-node-list'},buttons([...nodes.keys()])))),
      el('div',{class:'map-side'},el('h3',{},selected?.label??'関係を調べる'),
        selected?el('p',{class:'badges'},badge(selected.node_type),a('?'+params.toString(),'この選択へのリンク')):el('p',{},'ノードを選ぶと近傍と関連論文が表示されます。'),
        contributions.length?el('div',{},el('h4',{},'関連論文'),el('ul',{},contributions.map(id=>el('li',{},paperLink(byPaper.get(id)))))):null,
        (selected?neighbors:edges).length?(selected?neighbors:edges).map(edgeDetail):empty('表示範囲に一致する関係がありません。',reset)
      ))];
  }});
}
