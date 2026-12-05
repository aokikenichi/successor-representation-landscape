import {argmax, identity, mv} from './math.mjs';

export const cases=['Reward','Transition','Policy','Control'];
export const methods=['MF (no replay)','Cached SR','MB fixed policy','MB optimal','Model replay','SR + model backup'];
export const states=['Start','Left','Right','X','Y','Z'];
export const observations={Reward:'Xの報酬 3 → 9',Transition:'Left と Right の既定接続先を交換',Policy:'Zの報酬 1 → 10',Control:'Xの報酬3を再観測'};
const gamma=.9;
const originalEdges=[[1,2],[3,5],[4],[],[],[]];
const originalReward=[0,0,0,3,6,1];

function startBackup(edges, reward, fixed) {
  const eye=identity(6);
  const downstream=[1,2].map(s => {
    const next=edges[s][fixed?0:argmax(edges[s].map(ns => reward[ns]))];
    return eye[s].map((value,j) => value+gamma*eye[next][j]);
  });
  return downstream.map(row => row.map((value,j) => eye[0][j]+gamma*value));
}

export function revaluation(condition) {
  if(!cases.includes(condition)) throw new Error('再評価条件を選んでください。');
  const oldCache=startBackup(originalEdges,originalReward,true);
  const phase1=mv(oldCache,originalReward);
  const edges=originalEdges.map(row => row.slice());
  const reward=originalReward.slice();
  if(condition==='Reward') reward[3]=9;
  if(condition==='Policy') reward[5]=10;
  if(condition==='Transition') [edges[1][0],edges[2][0]]=[edges[2][0],edges[1][0]];
  const phase2=condition==='Transition'?[{state:1,next:4},{state:2,next:3}]:
    [{terminal:condition==='Policy'?5:3,reward:reward[condition==='Policy'?5:3]}];

  const sweep=values => reward.map((r,s) => s<3?r+gamma*Math.max(...edges[s].map(ns => values[ns])):r);
  const local=originalReward.map((r,s) => {
    if(s===0) return Math.max(...phase1);
    const reset=phase2.find(record => record.state===s);
    if(s<3) return gamma*Math.max(...(reset?edges[s]:originalEdges[s]).map(ns => originalReward[ns]));
    return reward[s];
  });
  const startingQ=values => edges[0].map(s => gamma*values[s]);
  const optimal=startingQ(sweep(reward));
  const estimates=[phase1,mv(oldCache,reward),mv(startBackup(edges,reward,true),reward),
    optimal,startingQ(sweep(local)),mv(startBackup(edges,reward,false),reward)];
  return {phase1, phase2, edges, originalEdges, reward, originalReward, probe:estimates.map((q,i) => {
    const choice=argmax(q);
    return {condition,method:methods[i],left_q:q[0],right_q:q[1],choice:states[choice+1],regret:Math.max(...optimal)-optimal[choice]};
  })};
}
