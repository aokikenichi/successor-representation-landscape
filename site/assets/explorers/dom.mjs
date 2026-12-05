export const base=document.body.dataset.base;
export const url=(path='') => base+path.replace(/^\//,'');
export const find=(rows,key,value) => rows.find(row=>row[key]===value);
export const norm=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ja').trim();
export const words=value=>norm(value).split(/\s+/).filter(Boolean);
export const contains=(values,query)=>query.every(word=>values.some(value=>norm(value).includes(word)));
export const unique=values=>[...new Set(values)].filter(value=>value!=null).sort((a,b)=>String(a).localeCompare(String(b),'ja'));

export function el(tag,attrs={},...children) {
  const element=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)) {
    if(value!==null&&value!==undefined) element.setAttribute(key,value);
  }
  for(const child of children.flat(Infinity)) {
    if(child!=null) element.append(child instanceof Node?child:document.createTextNode(String(child)));
  }
  return element;
}
export const badge=value=>el('span',{class:'tag'},value);
export const a=(path,label,attrs={})=>el('a',{href:path,...attrs},label);
export const paperLink=(paper,label)=>a(url('papers/'+paper.paper_id+'/'),label??paper.title);
export const formulaLink=id=>a(url('mathematics-ai/#'+id),id);
export const citation=(paper,text)=>{
  if(!paper?.url) return null;
  try {
    if(!['http:','https:'].includes(new URL(paper.url).protocol)) return null;
    return a(paper.url,text??'原典');
  } catch {return null;}
};
const cache=new Map();
export function fetchData(name) {
  if(!cache.has(name)) cache.set(name,fetch(url('data/'+name+'.json')).then(response=>{
    if(!response.ok) throw new Error('HTTP '+response.status);
    return response.json();
  }).catch(error=>{cache.delete(name);throw error;}));
  return cache.get(name);
}

export const textField=(name,label,options={})=>el('div',{class:'field'},el('label',{for:name},label),el('input',{id:name,name,...options}));
export function selectField(name,label,choices,{multiple=false}={}) {
  const select=el('select',{id:name,name,...(multiple?{multiple:'',size:Math.min(Math.max(2,choices.length),4)}:{})});
  if(!multiple) select.append(el('option',{value:''},'すべて'));
  for(const option of choices) {
    const [value,text]=Array.isArray(option)?option:[option,option];
    select.append(el('option',{value},text));
  }
  return el('div',{class:'field'},el('label',{for:name},label),select);
}
export const btn=(title,attrs={})=>el('button',{type:'button',...attrs},title);
export const inline=nodes=>nodes.flatMap((node,i)=>i?[' · ',node]:[node]);
export const empty=(message,reset)=>{
  const card=el('div',{class:'note'},el('p',{},message));
  if(reset) {const clear=btn('絞り込みを解除');clear.addEventListener('click',reset);card.append(clear);}
  return card;
};

export function urlForm(root,{fields,render,defaults={},extraKeys=[],clearAll={},context=''}) {
  const clear=btn('リセット');
  const form=el('form',{class:'filter-box','aria-label':context||'絞り込み'},
    el('div',{class:'filter-grid'},fields),
    el('div',{class:'actions'},el('button',{type:'submit'},'適用'),clear));
  const results=el('div',{class:'explorer-results'});
  const keys=new Set([...Array.from(form.elements).map(field=>field.name).filter(Boolean),...extraKeys]);
  let current=new URLSearchParams();
  const refresh=()=>{
    const raw=new URLSearchParams(location.search);
    current=new URLSearchParams();
    for(const key of keys) {
      const input=form.elements.namedItem(key);
      let values=raw.getAll(key);
      if(input instanceof HTMLSelectElement) {
        const allowed=[...input.options].map(option=>option.value).filter(Boolean);
        values=values.filter(value=>allowed.includes(value));
        if(!input.multiple) values=values.slice(0,1);
      }
      if(input instanceof HTMLInputElement&&input.type==='number') values=values.filter(value=>/^\d{1,4}$/.test(value)&&Number(value)>=Number(input.min)&&Number(value)<=Number(input.max)).slice(0,1);
      if(input instanceof HTMLInputElement&&input.type==='search') values=values.slice(0,1).map(value=>value.slice(0,200));
      for(const value of new Set(values.length?values:(defaults[key]?[defaults[key]]:[]))) current.append(key,value);
      if(input instanceof HTMLSelectElement && input.multiple) [...input.options].forEach(option=>option.selected=current.getAll(key).includes(option.value));
      else if(input) input.value=current.get(key)??'';
    }
    results.replaceChildren(...render(current,set,resetAll).flat(Infinity).filter(Boolean));
  };
  function set(next) {
    const opts=typeof next==='function'?next(new URLSearchParams(current)):new URLSearchParams(next);
    const clean=new URLSearchParams();
    for(const key of keys) for(const value of opts.getAll(key)) if(value&&value!==defaults[key]) clean.append(key,value);
    const address=location.pathname+(clean.size?'?'+clean:'');
    if(address!==location.pathname+location.search||location.hash) history.pushState(null,'',address);
    refresh();
  }
  function resetAll(){set(clearAll);}
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const next=new URLSearchParams(new FormData(form));
    extraKeys.filter(key=>key!=='page'&&current.has(key)).forEach(key=>next.set(key,current.get(key)));
    set(next);
  });
  clear.addEventListener('click',resetAll);
  window.addEventListener('popstate',refresh);
  root.replaceChildren(form,results);
  refresh();
  return {form,results};
}

export const pageTop=(message,...buttons)=>el('div',{class:'results-top'},el('p',{role:'status'},message),el('div',{class:'actions'},buttons));
