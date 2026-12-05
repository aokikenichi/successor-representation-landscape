import {badge,btn,contains,el,empty,fetchData,pageTop,paperLink,selectField,textField,unique,urlForm,words} from './dom.mjs';

export async function papers(root) {
  const [rows,categories,types]=await Promise.all(['papers','categories','evidence-types'].map(fetchData));
  const order={introductory:0,featured:1,reference:2};
  const sorts=[['entry','入門優先'],['new','新しい順'],['old','古い順'],['title','タイトル順']];
  const [min,max]=[Math.min(...rows.map(p=>p.year)),Math.max(...rows.map(p=>p.year))];
  const fields=[
    textField('q','キーワード',{type:'search',placeholder:'タイトル、著者、研究テーマ',maxlength:200}),
    selectField('cat','研究領域',categories.map(c=>[c.category_id,c.name_ja])),
    textField('from','出版年から',{type:'number',min,max}),textField('to','出版年まで',{type:'number',min,max}),
    selectField('relevance','関連度',[['default','Core / Related'],['all','全関連度'],'Core','Related','Adjacent']),
    selectField('level','学習レベル',['Entry','Middle','Advanced']),
    selectField('type','Evidence Type',types.map(t=>[t.evidence_type,t.name_ja])),
    selectField('status','書誌確認',unique(rows.map(r=>r.verification_status))),
    selectField('sort','並べ替え',sorts)
  ];
  const essential=await fetchData('essential-papers');
  const ranks=new Map(essential.introductory.map(p=>[p.paper_id,p.rank]));

  function card(p) {
    const cat=categories.find(c=>c.category_id===p.primary_category);
    return el('article',{class:'card'},
      el('p',{class:'badges'},[p.relevance,p.learning_level,p.verification_status].map(badge)),
      el('h3',{},paperLink(p)),el('p',{class:'source'},p.authors.join('、')+' · '+p.year),
      el('p',{},p.abstract_summary_ja),el('p',{class:'source'},cat?.name_ja+' · '+p.venue));
  }

  const render=(params,update,reset)=>{
    const q=words(params.get('q'));
    const from=Number(params.get('from')||min), to=Number(params.get('to')||max);
    const filters=key=>params.getAll(key);
    const match=(key,values)=>!filters(key).length||values.some(value=>filters(key).includes(value));
    const relevance=params.get('relevance')||'default';
    const selected=rows.filter(p=>
      (relevance==='all'||(relevance==='default'?p.relevance!=='Adjacent':p.relevance===relevance))&&
      p.year>=from&&p.year<=to&&match('cat',[p.primary_category,...p.secondary_categories])&&match('level',[p.learning_level])&&
      match('status',[p.verification_status])&&match('type',p.evidence_types)&&
      contains([p.title,...p.authors,p.paper_id,p.abstract_summary_ja,p.research_question,p.doi,p.venue],q));
    const id=(a,b)=>a.paper_id.localeCompare(b.paper_id);
    const byNew=(a,b)=>b.year-a.year||id(a,b);
    const entry=(a,b)=>(ranks.get(a.paper_id)??100)-(ranks.get(b.paper_id)??100)||
      (order[a.priority]??4)-(order[b.priority]??4)||byNew(a,b);
    selected.sort(({entry,new:byNew,old:(a,b)=>a.year-b.year||id(a,b),title:(a,b)=>a.title.localeCompare(b.title)||id(a,b)})[params.get('sort')]??entry);
    const pages=Math.max(1,Math.ceil(selected.length/20));
    const requested=params.get('page');
    const page=Math.min(pages,/^[1-9]\d*$/.test(requested??'')?Number(requested):1);
    const paginate=(label,index)=>{
      const button=btn(label,index<1||index>pages?{disabled:''}:{});
      button.addEventListener('click',()=>{update(next=>{next.set('page',String(index));return next;});root.scrollIntoView();});
      return button;
    };
    const top=pageTop(selected.length+' 件'+(selected.length?' · '+page+' / '+pages+' ページ':''),
      pages>1?paginate('前のページ',page-1):null,pages>1?paginate('次のページ',page+1):null);
    return [top, selected.length?el('div',{class:'result-list'},selected.slice((page-1)*20,page*20).map(card)):empty(from>to?'開始年が終了年より後です。':'条件に一致する論文がありません。',reset)];
  };
  urlForm(root,{fields,render,defaults:{sort:'entry',relevance:'default'},extraKeys:['page']});
}
