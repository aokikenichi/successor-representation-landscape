import {btn,el,fetchData} from '../explorers/dom.mjs';
import {cases,methods,observations,states} from './core/revaluation.mjs';
import {transferStates} from './core/transfer.mjs';
import {identity,range,sum} from './core/math.mjs';
import {bars,fmt,gridHeat,heat,precise,rowsOf,table,transitionDiagram} from './ui-charts.mjs';

const p=(text,attrs={})=>el('p',attrs,text);
const h=text=>el('h3',{},text);
const detail=(title,...children)=>el('details',{},el('summary',{},title),children);
const input=(id,value,attrs={})=>el('input',{id,name:id,type:'number',value,step:'any',required:'',...attrs});
const field=(label,control)=>el('div',{class:'field'},el('label',{for:control.id},label),control);
const numeric=(id,label,value,min,max,step='any')=>field(label,input(id,value,{min,max,step}));
const choice=(id,label,items,value)=>{
  const control=el('select',{id,name:id},items.map(item=>{
    const [key,text]=Array.isArray(item)?item:[item,item];
    const option=el('option',{value:key},text);
    option.defaultSelected=String(key)===String(value);
    return option;
  }));
  return field(label,control);
};
const checks=(name,values,labels)=>el('fieldset',{class:'check-list'},el('legend',{},name),
  values.map((value,i)=>el('label',{},el('input',{type:'checkbox',name:'methods',value,checked:''}),labels?.[i]??value)));
const scalar=(form,name)=>form.elements.namedItem(name).value;
const n=(form,name)=>{
  const raw=scalar(form,name);
  return raw.trim()===''?NaN:Number(raw);
};
const set=(form,name,value)=>{form.elements.namedItem(name).value=String(value);};
const val=(label,value)=>p([el('strong',{},label+' '),value]);
const heatInputs=(prefix,values,label='',min=-Infinity,max=Infinity)=>values.map((v,i)=>field(label+' '+i,input(prefix+i,v,{
  min:Number.isFinite(min)?min:null,max:Number.isFinite(max)?max:null
})));

function l01(data) {
  const {P,reward,new_reward:newReward}=data.matrix;
  const before=range(5);
  const sums=before.map(i=>el('output',{'aria-label':'状態 '+i+' の行和'},'1'));
  const grid=table('遷移確率 P',['始点',...before,'行和'],P.map((row,i)=>[i,...row.map((value,j)=>
    input('p'+i+j,value,{'aria-label':i+' から '+j+' への遷移確率',min:0,max:1})),sums[i]]),{classes:'matrix-entry',rowLabel:true});
  const fill=btn('残りを対角へ');
  const rewardButton=btn('報酬再評価の例');
  const inputs=[
    choice('start','始点',before,0),numeric('gamma','割引率 γ',.9,0,.98,.01),grid,fill,
    el('fieldset',{},el('legend',{},'報酬ベクトル'),el('div',{class:'reward-grid'},heatInputs('r',reward,'状態',-20,20)),rewardButton),
    choice('mode','推定法',[['exact','厳密解'],['MC','Monte Carlo'],['TD','TD(0)']],'exact'),
    choice('samples','標本数（各始点）',[16,64,256,1024,4096],4096),
    numeric('horizon','MC 打ち切り時刻',125,1,256,1),numeric('seed','ブラウザのシード',7619,0,4294967295,1),
    choice('reference','Python参照のシード',[['none','表示しない'],7619,2026],'none')
  ];
  const matrix=form=>before.map(i=>before.map(j=>n(form,'p'+i+j)));
  const rewardVals=form=>before.map(i=>n(form,'r'+i));
  let last=0;
  function rowSums(form) {
    matrix(form).forEach((row,i)=>{sums[i].textContent=fmt(sum(row),8);});
  }

  return {
    inputs,
    init(form,run,status) {
      form.addEventListener('input',event=>{
        if(event.target.name?.match(/^p\d\d$/)) {last=Number(event.target.name[1]);rowSums(form);}
      });
      fill.addEventListener('click',()=>{
        const row=matrix(form)[last];
        const remaining=1-sum(row.filter((_,i)=>i!==last));
        if(!Number.isFinite(remaining)||remaining<-1e-10||remaining>1+1e-10) {status('状態 '+last+' の非対角要素の合計を確認してください。',true);return;}
        set(form,'p'+last+last,Number(Math.max(0,Math.min(1,remaining)).toFixed(12)));
        rowSums(form);
      });
      rewardButton.addEventListener('click',()=>{newReward.forEach((value,i)=>set(form,'r'+i,value));run();});
    },
    reset(form){last=0;rowSums(form);},
    params:form=>({P:matrix(form),reward:rewardVals(form),gamma:n(form,'gamma'),mode:scalar(form,'mode'),
      samples:n(form,'samples'),horizon:n(form,'horizon'),seed:n(form,'seed'),start:n(form,'start'),reference:scalar(form,'reference')}),
    render(result,params) {
      const {start,mode,reference,samples}=params;
      const python=data.pythonMatrix.find(item=>String(item.seed)===reference);
      const max=Math.max(...result.exact.flat(),...result.estimated.flat());
      const referencePanel=python?el('section',{class:'note'},h('Python / PCG64 参照値'),
        p('元の5状態・γ = 0.9・打ち切り125の固定条件。ブラウザのMulberry32推定と独立した結果です。'),
        table('Python参照のRMSE',['手法','標本数 / 始点','RMSE'],python.sampling_errors.map(row=>[row.method,row.samples_per_state,fmt(row.rmse,8)])),
        detail('Python参照の行列（4096標本）',heat('厳密 M',python.M),heat('MC推定',python.MC),heat('TD推定',python.TD))):null;
      return [h(mode==='exact'?'ブラウザの厳密解':'ブラウザの推定 · '+mode+' / Mulberry32'),
        p('RMSE '+fmt(result.rmse,8)+' · Bellman残差 '+precise(result.residual)+' · 厳密解残差 '+precise(result.exactResidual)),
        mode==='MC'?p(samples+' 軌跡 / 始点 · 打ち切り誤差上界 '+precise(result.tail)):mode==='TD'?p(samples+' 遷移 / 始点'):null,
        transitionDiagram(params.P,start),heat('遷移確率 P',params.P,{selected:start,max:1}),
        heat('厳密な占有行列 M',result.exact,{selected:start,max}),
        mode==='exact'?null:heat(mode+' の推定行列',result.estimated,{selected:start,max}),
        bars('始点別の価値 V',result.value.map((v,i)=>['状態 '+i,v])),
        table('価値の数値比較',['始点','計算値','厳密値'],result.value.map((value,i)=>[i,fmt(value),fmt(result.exactValue[i])])),
        p(result.reused?'占有行列は同じ計算結果を再利用しました。':'熱図は緑が濃いほど占有度が大きくなります。',{class:'source'}),
        referencePanel];
    }
  };
}

function l02() {
  const caseNames=[['Reward','報酬再評価'],['Transition','遷移再評価'],['Policy','方策再評価'],['Control','対照（再観測）']];
  return {
    inputs:[choice('condition','再評価条件',caseNames,'Reward'),checks('比較する手法',methods)],
    params:form=>({condition:scalar(form,'condition'),selected:new FormData(form).getAll('methods')}),
    render(result,params) {
      const selected=result.probe.filter(row=>params.selected.includes(row.method));
      const formatEdges=edges=>edges.flatMap((row,i)=>row.map((next,a)=>[states[i],a,states[next]]));
      return [h('教育用計算 · '+caseNames.find(([key])=>key===params.condition)[1]),
        el('ol',{class:'phase-list'},
          el('li',{},el('strong',{},'Phase 1 学習'),p('開始Q = '+result.phase1.map(value=>fmt(value)).join(' / '))),
          el('li',{},el('strong',{},'Phase 2 局所経験'),p(observations[params.condition]),p('Start未訪問')),
          el('li',{},el('strong',{},'起点テスト'),p('Left / Right を Start の新しい経験の前に選びます。'))),
        detail('学習済みモデルと変更後の環境',table('Phase 1 の接続',['状態','行動','次状態'],formatEdges(result.originalEdges)),
          table('局所変更後の接続',['状態','行動','次状態'],formatEdges(result.edges)),
          table('観測した報酬',['状態','学習時','局所変更後'],states.map((state,i)=>[state,result.originalReward[i],result.reward[i]]))),
        selected.length?bars('各手法の Left の推定Q',selected.map(row=>[row.method,row.left_q])):p('手法を一つ以上選択すると比較できます。',{class:'note'}),
        selected.length?table('起点のQと行動',['手法','Left Q','Right Q','選ぶ行動','Regret'],selected.map(row=>[row.method,fmt(row.left_q),fmt(row.right_q),row.choice,fmt(row.regret)])):null,
        p('実測値は下のExperiment 1・2に掲載しています。',{class:'source'})];
    }
  };
}

function l03() {
  return {
    inputs:[
      choice('wall','中央壁',[['yes','壁あり'],['no','壁なし']],'yes'),numeric('door','出入口の行',1,0,6,1),
      choice('start','開始セル (行, 列)',range(70).map(i=>[i,'('+Math.floor(i/10)+', '+i%10+')']),54),
      numeric('gamma','割引率 γ',.8,0,.98,.01),numeric('p','左右への総移動確率',.5,.1,.9,.01),
      numeric('mode','固有モード（昇順）',68,0,69,1),
      field('追加の閉鎖辺（例 0-1, 10-20）',el('input',{id:'blocks',name:'blocks',placeholder:'セル番号の組をカンマ区切り',maxlength:560}))
    ],
    params:form=>({start:n(form,'start'),gamma:n(form,'gamma'),door:n(form,'door'),p:n(form,'p'),mode:n(form,'mode'),
      wall:scalar(form,'wall')==='yes',blocks:scalar(form,'blocks').split(',').map(text=>text.trim()).filter(Boolean)}),
    render(result,params) {
      const {start,mode}=params;
      const max=Math.max(...result.occupancy,...result.baseline);
      const coord=s=>'('+Math.floor(s/10)+', '+s%10+')';
      return [h('数理モデルの予測占有'),
        el('div',{class:'lab-comparison'},gridHeat('設定した環境',result.occupancy,{max,start}),gridHeat('壁と閉鎖辺なし',result.baseline,{max,start})),
        table('対岸への正規化占有度',['条件','対岸への合計','全セルの合計'],[
          ['設定した環境',fmt(result.far,8),fmt(sum(result.occupancy))],['壁なし',fmt(result.baselineFar,8),fmt(sum(result.baseline))]]),
        detail('セルごとの占有度',heat('設定した環境',rowsOf(result.occupancy,10),{max,header:'行'}),heat('壁なし',rowsOf(result.baseline,10),{max,header:'行'})),
        result.spectrum?el('section',{},h('スペクトルと固有方向'),val('第2固有値 λ₂',fmt(result.spectrum[68].lambda,10)),
          p('モード '+mode+' · λ(P) '+fmt(result.selected.lambda,10)+' · λ(M) '+fmt(result.srEigenvalues[mode],10)+' · 固有残差 '+precise(result.diagnostics.residual)),
          p(result.diagnostics.degenerate?'縮退した固有値です。個別の方向は基底に依存します。':'左半分の平均または最大絶対成分で固有ベクトルの符号を揃えています。'),
          gridHeat('選択した固有方向',result.selected.vector,{signed:true,start}),
          detail('固有方向の数値',heat('選択した固有ベクトル',rowsOf(result.selected.vector,10),{header:'行',signed:true})),
          detail('全固有値',table('P と SR の固有値',['モード','λ(P)','λ(M)'],result.spectrum.map((pair,i)=>[i,fmt(pair.lambda,10),fmt(result.srEigenvalues[i],10)]))),
          h('停止付き固有オプション'),
          p(result.eigenoption.path.map(coord).join(' → ')),
          p(result.eigenoption.cycle?'循環を検出し、経路表示を停止しました。':result.eigenoption.converged?'停止行動に到達しました。':'値反復が上限に到達しました。')
        ):p('対称Jacobi法が上限に達しました。占有度を表示しています。',{class:'error'})];
    }
  };
}

function l04(data) {
  const preset=btn('初期タスク'), changed=btn('遷移変更の例');
  return {
    inputs:[
      numeric('w0','報酬重み w₁',.55,-2,2,.01),numeric('w1','報酬重み w₂',.45,-2,2,.01),
      choice('library','方策ライブラリ',[[2,'最初の2本'],[3,'3本すべて']],2),
      choice('changed','開始時の行き先',[['no','学習時の遷移'],['yes','行動0/1の行き先を交換']],'no'),
      el('div',{class:'actions'},preset,changed)
    ],
    input:data.transfer,
    init(form,run){
      const apply=mode=>{set(form,'w0',.55);set(form,'w1',.45);set(form,'library',mode==='yes'?3:2);set(form,'changed',mode);run();};
      preset.addEventListener('click',()=>apply('no'));
      changed.addEventListener('click',()=>apply('yes'));
    },
    params:form=>({weights:[n(form,'w0'),n(form,'w1')],library:n(form,'library'),changed:scalar(form,'changed')==='yes'}),
    render(result,params) {
      const start=result.rows.filter(row=>row.state==='Start');
      const expand=(library,bank)=>library.flatMap((rows,i)=>rows.flatMap((actions,s)=>actions.map((phi,a)=>['π'+(i+1),transferStates[s],a,fmt(phi[0]),fmt(phi[1]),fmt(bank[i][s][a])])));
      return [h(params.changed?'遷移変更後の実行価値':'共有ダイナミクスでの価値'),
        bars('Start の実行価値',start.map(row=>[row.method,row.value])),
        table('各状態での実行と Regret',['手法','状態','行動','最適行動','実行価値','Regret'],result.rows.map(row=>[
          row.method,row.state,row.action,row.optimal_action,fmt(row.value),fmt(row.regret)])),
        table('方策ライブラリ',['方策','源報酬重み','Start','X','Y'],result.policies.map((policy,i)=>['π'+(i+1),data.transfer.source_weights[i].join(' / '),policy[3],policy[2],policy[1]])),
        detail('報酬特徴と環境',table('各遷移の即時特徴',['状態','行動','次状態','特徴1','特徴2'],result.features.flatMap((rows,s)=>rows.map((phi,a)=>[
          transferStates[s],a,transferStates[result.edges[s][a]],...phi])))),
        detail('候補ごとの SF と候補Q',table('学習時のSF',['方策','状態','行動','SF1','SF2','候補Q'],expand(result.oldSF,result.oldBank)),
          params.changed?table('再評価したSF',['方策','状態','行動','SF1','SF2','候補Q'],expand(result.freshSF,result.freshBank)):null),
        p('再評価された候補に対するGPI最小Q差 '+fmt(result.margin,10)+' · 最適Qとの差 '+fmt(result.gap,8)),
        result.bound===null?p('遷移を交換したため、同一ダイナミクスのSF転移定理2の前提は満たされません。'):
          p('同一ダイナミクスでの定理2の上界 '+fmt(result.bound,8))];
    }
  };
}

function l05(data) {
  const names=data.pairs;
  const inputs=[
    choice('coverage','参照支持',[['Complete','Complete · 全支持'],['Missing C','Missing C · C枝を欠損']],'Complete'),
    numeric('rank','表現ランク',6,1,6,1),
    choice('rewardChoice','報酬モード',[...names.map((label,i)=>[i,'点報酬 '+label]),['custom','報酬を手入力'],['batch','262 報酬の一括比較']],2),
    el('fieldset',{class:'reward-grid'},el('legend',{},'報酬ベクトル r'),names.map((label,i)=>numeric('reward'+i,label,Number(i===2),-10,10)))
  ];
  return {
    inputs,input:data,
    init(form) {
      form.elements.rewardChoice.addEventListener('change',()=>{
        const choice=scalar(form,'rewardChoice');
        if(/^\d$/.test(choice)) names.forEach((_,i)=>set(form,'reward'+i,Number(i===Number(choice))));
      });
      for(const i of range(6)) form.elements['reward'+i].addEventListener('input',()=>{
        if(scalar(form,'rewardChoice')!=='batch') set(form,'rewardChoice','custom');
      });
    },
    params:form=>({coverage:scalar(form,'coverage'),rank:n(form,'rank'),reward:names.map((_,i)=>n(form,'reward'+i)),sweep:scalar(form,'rewardChoice')==='batch'}),
    after(form,result){if(result.clamped) set(form,'rank',result.rank);},
    render(result) {
      const columns=range(result.rank).map(i=>'軸 '+(i+1));
      return [h('ゼロショットの価値と選択'),
        p('H → A/B/C → H · γ = 0.85'),
        result.clamped?p('参照支持に合わせてランクを '+result.rank+' に調整しました。',{class:'note'}):null,
        p('選択 '+names[result.choice]+' · 最適行動 '+names[result.optimal]+' · 実行価値 '+fmt(result.value,8)+' · 最適価値 '+fmt(result.optimalValue,8)+' · Regret '+fmt(result.regret,10)),
        result.batch?table('262 報酬の一括比較',['件数','最適な件数','平均 Regret','最大 Regret'],
          [[result.batch.count,result.batch.optimal,fmt(result.batch.mean),fmt(result.batch.max)]]):null,
        bars('推定行動価値 Fz',result.q.map((value,i)=>[names[i],value])),
        table('予測、参照分布、報酬の再構成',['状態・行動','参照 ρ','Bz','Fz'],names.map((label,i)=>[
          label,fmt(result.rho[i]),fmt(result.estimatedReward[i]),fmt(result.q[i])])),
        table('Task Embedding z',columns,[result.z.map(value=>fmt(value))]),
        detail('Backward B・選択方策の Forward F',heat('Backward B',result.B,{columns,labels:names,signed:true}),heat('Forward F',result.F,{columns,labels:names,signed:true})),
        p('全候補の占有測度での最大行 L1 誤差 '+precise(result.maxRowL1)),
        heat('選択方策の占有測度 F Bᵀ diag(ρ)',result.measure,{columns:names,labels:names}),
        p('Complete と Missing C は有限MDPの参照支持の違いです。大規模モデルの学習はこの教材の範囲外です。',{class:'source'})];
    }
  };
}

export async function mountLab(root) {
  const lab=root.dataset.lab;
  const data=lab==='L05'?await fetchData('fb-inputs'):['L01','L04'].includes(lab)?await fetchData('lab-inputs'):null;
  const spec=({L01:l01,L02:l02,L03:l03,L04:l04,L05:l05})[lab](data);
  const state=el('p',{role:'status','aria-live':'polite','data-state':'ready'});
  const error=el('p',{class:'error',role:'alert',hidden:''});
  const reset=btn('リセット',{id:'lab-reset'});
  const form=el('form',{class:'lab-controls',novalidate:'','aria-label':'教材の入力'},h('パラメータ'),spec.inputs,
    el('div',{class:'actions'},el('button',{type:'submit'},'再計算'),reset),state,error);
  const panel=el('section',{class:'lab-result','aria-label':'計算結果'});
  const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
  let request=0;
  let params;
  function status(message,invalid=false) {
    error.hidden=!invalid;
    error.textContent=invalid?message:'';
    state.dataset.state=invalid?'error':message==='計算中…'?'pending':'ready';
    state.textContent=invalid?'入力を確認してください。':message;
  }
  function run() {
    params=spec.params(form);
    status('計算中…');
    worker.postMessage({id:++request,lab,input:spec.input,params});
  }
  worker.addEventListener('message',({data:message})=>{
    if(message.id!==request) return;
    if(message.error) {status(message.error,true);return;}
    spec.after?.(form,message.result);
    panel.replaceChildren(...spec.render(message.result,params).filter(node=>node!=null));
    status('計算完了');
  });
  worker.addEventListener('error',()=>status('計算を開始できませんでした。ページを再読み込みしてください。',true));
  form.addEventListener('submit',event=>{event.preventDefault();run();});
  reset.addEventListener('click',()=>{form.reset();spec.reset?.(form);run();});
  spec.init?.(form,run,status);
  root.replaceChildren(el('div',{class:'lab-grid'},form,panel));
  run();
}
