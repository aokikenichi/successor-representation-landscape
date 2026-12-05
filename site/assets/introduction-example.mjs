import {mv,successor} from './labs/core/math.mjs';

export const states=['A','B','C','D'];
export const defaultGamma=.5;
export const reward=[0,0,0,2];
export const transition=[
  [0,1,0,0],
  [0,0,0,1],
  [0,0,0,1],
  [0,0,0,1]
];

export function example(gamma,{redirectB=false,rewardAtD=reward[3]}={}) {
  const p=redirectB?transition.map((row,i)=>i===1?[0,0,1,0]:row):transition;
  const occupancy=successor(p,gamma);
  const rewards=[0,0,0,rewardAtD];
  return {occupancy,rewards,values:mv(occupancy,rewards)};
}

export const weightText=value=>String(Number(value.toFixed(4)));
