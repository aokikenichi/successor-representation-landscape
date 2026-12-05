import {identity, maxAbs, mulberry32, mv, number, range, residual, successor, sum, zeros} from './math.mjs';

export function matrixEngine() {
  let lastKey, lastMatrix;
  return ({P, reward, gamma, mode='exact', samples=4096, horizon=125, seed=7619}) => {
    if (!Array.isArray(P) || P.length!==5 || P.some(row => row.length!==5)) throw new Error('5×5の遷移行列を入力してください。');
    P.forEach((row,i) => {
      row.forEach(value => number(value,0,1,'遷移確率'));
      if(Math.abs(sum(row)-1)>1e-10) throw new Error('状態 '+i+' の行和を1にしてください。');
    });
    if (reward.length!==5) throw new Error('報酬を5個入力してください。');
    reward.forEach(value => number(value,-20,20,'報酬'));
    number(gamma,0,.98,'割引率');
    number(seed,0,4294967295,'シード',true);
    number(horizon,1,256,'打ち切り',true);
    if(![16,64,256,1024,4096].includes(samples)) throw new Error('標本数を選択してください。');
    if(!['exact','MC','TD'].includes(mode)) throw new Error('推定法を選択してください。');

    const key=JSON.stringify(mode==='exact'?[P,gamma]:[P,gamma,mode,samples,horizon,seed]);
    const reused=key===lastKey;
    if(!reused) {
      const exact=successor(P,gamma);
      const estimated=mode==='exact'?exact:sampleMatrix(P,gamma,mode,samples,horizon,seed);
      const rmse=Math.sqrt(sum(estimated.flatMap((row,i) => row.map((v,j) => (v-exact[i][j])**2)))/25);
      lastMatrix={exact, estimated, rmse, exactResidual:residual(P,exact,gamma), residual:residual(P,estimated,gamma)};
      lastKey=key;
    }
    return {...lastMatrix, reused, value:mv(lastMatrix.estimated,reward), exactValue:mv(lastMatrix.exact,reward), tail:gamma**horizon/(1-gamma)};
  };
}

function sampleMatrix(p,gamma,mode,samples,horizon,seed) {
  const n=p.length;
  const rng=mulberry32(seed);
  const cdf=p.map(row => row.map((_,i) => i===n-1?1:sum(row.slice(0,i+1))));
  const transition = state => {
    const threshold=rng();
    return cdf[state].findIndex(cut => cut>threshold);
  };
  const estimate=zeros(n);
  if(mode==='MC') {
    for(let s=0;s<n;s++) for(let sample=0;sample<samples;sample++) {
      let state=s, weight=1/samples;
      for(let t=0;t<horizon;t++) {
        estimate[s][state]+=weight;
        state=transition(state);
        weight*=gamma;
      }
    }
    return estimate;
  }

  const eye=identity(n);
  for(let sweep=1;sweep<=samples;sweep++) {
    const order=range(n);
    for(let j=n-1;j>0;j--) {
      const i=Math.floor(rng()*(j+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    const alpha=(1+sweep/32)**(-.7);
    for(const s of order) {
      const next=transition(s);
      estimate[s]=estimate[s].map((value,j) => value+alpha*(eye[s][j]+gamma*estimate[next][j]-value));
    }
  }
  return estimate;
}
