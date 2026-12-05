import {el,empty,fetchData,pageTop,paperLink,selectField,urlForm} from './dom.mjs';

export async function timeline(root) {
  const [data,papers]=await Promise.all(['timeline','papers'].map(fetchData));
  const byId=new Map(papers.map(p=>[p.paper_id,p]));
  const trackNames={ai:'AI・強化学習',cognition:'認知科学',neuroscience:'神経科学',graph:'グラフ科学'};
  const fields=[
    selectField('era','時代',data.eras.map(era=>[era.era_id,era.display_range+' '+era.label]),{multiple:true}),
    selectField('track','研究トラック',data.tracks.map(track=>[track,trackNames[track]??track]),{multiple:true})];
  urlForm(root,{fields,render:(params,_update,reset)=>{
    const [eras,tracks]=['era','track'].map(key=>params.getAll(key));
    const selected=data.events.filter(event=>(!eras.length||eras.includes(event.era_id))&&(!tracks.length||tracks.includes(event.track)));
    const items=data.eras.map(era=>{
      const inEra=selected.filter(row=>row.era_id===era.era_id).sort((a,b)=>a.year-b.year);
      if(!inEra.length) return null;
      return el('section',{class:'timeline-era'},el('h3',{},era.display_range+' · '+era.label),
        el('div',{class:'timeline-tracks'},data.tracks.filter(track=>!tracks.length||tracks.includes(track)).map(track=>{
          const events=inEra.filter(event=>event.track===track);
          return el('div',{class:'timeline-track'},el('h4',{},trackNames[track]??track),events.length?events.map(event=>
            el('article',{class:'timeline-event'},el('strong',{},event.year+' '+event.title_jp),event.paper_ids.map(id=>paperLink(byId.get(id))))):el('p',{class:'source'},'掲載イベントなし'));
        })));
    });
    return [pageTop(selected.length+' イベント'),selected.length?items:empty('条件に一致するイベントがありません。',reset)];
  }});
}
