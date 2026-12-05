import {a,badge,citation,contains,el,empty,fetchData,formulaLink,inline,pageTop,paperLink,selectField,textField,unique,urlForm,words} from './dom.mjs';

export async function evidence(root) {
  const [claims,evidence,categories,types,statuses,papers]=await Promise.all(['claims','evidence','categories','evidence-types','claim-status','papers'].map(fetchData));
  const byId=new Map(papers.map(p=>[p.paper_id,p]));
  const byEvidence=new Map(evidence.map(ev=>[ev.evidence_id,ev]));
  const typeNames=new Map(types.map(t=>[t.evidence_type,t.name_ja]));
  const statusNames=new Map(statuses.map(s=>[s.claim_status,s.name_ja]));
  const fields=[
    textField('q','キーワード',{type:'search',maxlength:200}),
    selectField('type','Evidence Type',types.map(t=>[t.evidence_type,t.name_ja]),{multiple:true}),
    selectField('claim_status','Claim Status',statuses.map(s=>[s.claim_status,s.name_ja]),{multiple:true}),
    selectField('domain','研究領域',categories.map(c=>[c.category_id,c.name_ja]),{multiple:true}),
    selectField('method','研究方法',unique(evidence.map(ev=>ev.research_method)),{multiple:true}),
    selectField('paper','関連論文',papers.filter(p=>evidence.some(ev=>ev.paper_id===p.paper_id)||claims.some(c=>c.related_paper_ids.includes(p.paper_id))).map(p=>[p.paper_id,p.title]),{multiple:true})
  ];
  const p=(name,value)=>value==null?null:el('p',{},el('strong',{},name+' '),value);
  const evidenceCard=ev=>el('article',{class:'record'},el('h4',{},ev.evidence_id+' · '+ev.research_method),
    el('p',{class:'badges'},[typeNames.get(ev.evidence_type),ev.directness,ev.verification_status].map(badge)),
    el('p',{},ev.result),p('参加者・対象',ev.participants_or_species),p('標本数',ev.sample_size),p('限界',ev.limitations),
    p('出典箇所',ev.source_locator),el('p',{},inline([a('#'+ev.evidence_id,'証拠への直接リンク'),paperLink(byId.get(ev.paper_id)),citation(byId.get(ev.paper_id))].filter(Boolean))));
  urlForm(root,{fields,render:(params,_update,reset)=>{
    const matches=(name,value)=>!params.has(name)||params.getAll(name).includes(value);
    const query=words(params.get('q'));
    const selected=claims.flatMap(cl=>{
      if(!matches('claim_status',cl.claim_status)||!matches('domain',cl.domain)) return [];
      const relatedText=cl.related_paper_ids.map(id=>byId.get(id)?.title);
      const claimHit=contains([cl.claim_id,cl.claim_ja,cl.limitations,cl.alternative_explanations,...relatedText],query);
      const related=ids=>ids.map(id=>byEvidence.get(id)).filter(ev=>matches('type',ev.evidence_type)&&matches('method',ev.research_method)&&matches('paper',ev.paper_id)&&
        (claimHit||contains([ev.evidence_id,ev.result,ev.research_method,byId.get(ev.paper_id)?.title],query)));
      const supporting=related(cl.supporting_evidence_ids), challenging=related(cl.challenging_evidence_ids);
      const matchesClaimPaper=!params.has('paper')||cl.related_paper_ids.some(id=>matches('paper',id));
      if(!supporting.length&&!challenging.length&&(params.has('type')||params.has('method')||!claimHit||!matchesClaimPaper)) return [];
      return [{cl,supporting,challenging}];
    });
    return [pageTop(selected.length+' 件のClaim'),selected.length?selected.map(({cl,supporting,challenging})=>
      el('article',{class:'record'},el('p',{class:'badges'},[cl.claim_id,statusNames.get(cl.claim_status),cl.verification_status].map(badge)),
        el('h3',{},cl.claim_ja),p('競合する説明',cl.alternative_explanations),p('限界',cl.limitations),
        cl.source_locators.length?el('ul',{},cl.source_locators.map(item=>el('li',{},paperLink(byId.get(item.paper_id)), ' · '+item.locator))):null,
        el('p',{},inline([a('#'+cl.claim_id,'主張への直接リンク'),...cl.related_formula_ids.map(formulaLink)])),
        el('h4',{},'支持する証拠'),supporting.length?supporting.map(evidenceCard):el('p',{class:'source'},'条件に一致する支持の記録はありません。'),
        el('h4',{},'挑戦する証拠'),challenging.length?challenging.map(evidenceCard):el('p',{class:'source'},'条件に一致する挑戦の記録はありません。'))):
      empty('条件に一致する主張と証拠がありません。',reset)];
  }});
}
