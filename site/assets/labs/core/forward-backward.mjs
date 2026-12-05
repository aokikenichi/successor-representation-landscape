import {argmax,mm,mv,number,range,successor,sum,transpose} from './math.mjs';

export function forwardBackward(input,{coverage='Complete',rank=6,reward=[0,0,1,0,0,0],sweep=false}={}) {
  if(!['Complete','Missing C'].includes(coverage)) throw new Error('参照支持を選択してください。');
  number(rank,1,6,'ランク',true);
  if(reward.length!==6) throw new Error('報酬を6個入力してください。');
  reward.forEach(value => number(value,-10,10,'報酬'));
  const selectedRank=Math.min(rank,coverage==='Complete'?6:4);
  const {rho,B,F_by_hub_choice:F}=input.factors.find(factor => factor.coverage===coverage&&factor.rank===selectedRank);
  const gamma=input.gamma;
  const scores=r => range(3).map(i => r[i]+gamma*r[i+3]);
  const evaluate=r => {
    const z=mv(transpose(B),r.map((value,i) => value*rho[i]));
    const estimatedReward=mv(B,z);
    const choice=argmax(scores(estimatedReward));
    const truth=scores(r);
    const optimal=argmax(truth);
    const value=truth[choice]/(1-gamma**2);
    const optimalValue=truth[optimal]/(1-gamma**2);
    return {z,estimatedReward,choice,optimal,q:mv(F[choice],z),value,optimalValue,regret:Math.max(0,optimalValue-value)};
  };
  const measure=F.map(matrix => mm(matrix,transpose(B)).map(row => row.map((value,j) => value*rho[j])));
  const exact=range(3).map(policy => successor(range(6).map(i => range(6).map(j => Number(j===(i<3?i+3:policy)))),gamma));
  const maxRowL1=Math.max(...measure.flatMap((matrix,p) => matrix.map((row,i) => sum(row.map((value,j) => Math.abs(value-exact[p][i][j]))))));
  const single=evaluate(reward);
  const batch=sweep?input.rewards.map(evaluate):[];
  return {rank:selectedRank,clamped:selectedRank!==rank,rho,B,F:F[single.choice],measure:measure[single.choice],maxRowL1,
    ...single, batch:batch.length?{count:batch.length,optimal:batch.filter(item => item.regret<1e-10).length,
      mean:sum(batch.map(item => item.regret))/batch.length, max:Math.max(...batch.map(item => item.regret))}:null};
}
