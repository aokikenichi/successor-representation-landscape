import {argmax,dot,norm,number,range} from './math.mjs';

const gamma=.9;
export const transferStates=['End','Y','X','Start'];

export function transfer(input, {weights=[.55,.45], library=2, changed=false}={}) {
  if(weights.length!==2) throw new Error('報酬重みを2個入力してください。');
  weights.forEach(weight => number(weight,-2,2,'報酬重み'));
  if(![2,3].includes(library)) throw new Error('方策ライブラリを選択してください。');
  const {features,next_state:original,source_weights:sourceWeights}=input;
  const edges=original.map(row => row.slice());
  if(changed) edges[3].reverse();
  const optimal = (w, chain) => {
    const q=[[0,0]];
    for(const s of [1,2,3]) q[s]=features[s].map((phi,a) => dot(phi,w)+gamma*Math.max(...q[chain[s][a]]));
    return {q, policy:q.map(row => argmax(row))};
  };
  const sf = (policy, chain) => {
    const psi=[features[0]];
    for(const s of [1,2,3]) psi[s]=features[s].map((phi,a) => {
      const next=chain[s][a];
      return phi.map((value,i) => value+gamma*psi[next][policy[next]][i]);
    });
    return psi;
  };
  const qValue=psi => psi.map(row => row.map(phi => dot(phi,weights)));
  const policies=sourceWeights.slice(0,library).map(w => optimal(w,original).policy);
  const oldSF=policies.map(policy => sf(policy,original));
  const freshSF=changed?policies.map(policy => sf(policy,edges)):oldSF;
  const oldBank=oldSF.map(qValue), freshBank=freshSF.map(qValue);
  const best=argmax(oldBank.map((q,i) => q[3][policies[i][3]]));
  const bestQ=bank => range(4).map(s => range(2).map(a => Math.max(...bank.map(q => q[s][a]))));
  const greedy=bank => bestQ(bank).map(row => argmax(row));
  const star=optimal(weights,edges);
  const policyRows=changed?[['GPI stale SF',greedy(oldBank)],['GPI refreshed SF',greedy(freshBank)]]:
    [['Single policy',policies[0]],['Best source at Start',policies[best]],['GPI',greedy(oldBank)]];
  policyRows.push(['Optimal',star.policy]);
  const rows=policyRows.flatMap(([method,policy]) => {
    const actual=qValue(sf(policy,edges));
    return [3,2,1].map(s => ({method,state:transferStates[s],action:policy[s],optimal_action:star.policy[s],
      value:actual[s][policy[s]],regret:Math.max(...star.q[s])-actual[s][policy[s]]}));
  });
  const trueQ=qValue(sf(greedy(freshBank),edges));
  const candidate=bestQ(freshBank);
  const margin=Math.min(...trueQ.flatMap((row,s) => row.map((val,a) => val-candidate[s][a])));
  const gap=Math.max(...star.q.flatMap((row,s) => row.map((val,a) => val-trueQ[s][a])));
  const bound=changed?null:2*Math.max(...features.flat().map(norm))*Math.min(...sourceWeights.slice(0,library).map(w => norm(w.map((v,i) => v-weights[i]))))/(1-gamma);
  return {rows,policies,oldSF,freshSF,oldBank,freshBank,star,margin,gap,bound,edges,features};
}
