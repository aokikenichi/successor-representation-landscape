import {identity,maxAbs,mv,norm,number,range,successor,sum} from './math.mjs';

export const height=7, width=10, size=height*width;
const coordinate=s => [Math.floor(s/width),s%width];
const edgeKey=(a,b) => a<b?a+'-'+b:b+'-'+a;
export function grid({wall,door,p,blocks=[]}) {
  number(door,0,6,'出入口の行',true);
  number(p,.1,.9,'左右への移動確率');
  const blocked=new Set(blocks);
  for(const key of blocked) {
    if(!/^\d+-\d+$/.test(key)) throw new Error('辺は 0-1 の形式で入力してください。');
    const [a,b]=key.split('-').map(Number);
    if(a>=b || a<0 || b>=size || sum(coordinate(a).map((v,j) => Math.abs(v-coordinate(b)[j])))!==1) {
      throw new Error('辺には隣接する2セルを小さい番号から指定してください。');
    }
  }

  const matrix=range(size).map(s => {
    const [y,x]=coordinate(s), row=Array(size).fill(0);
    for(const [dy,dx,probability] of [[0,1,p/2],[0,-1,p/2],[1,0,(1-p)/2],[-1,0,(1-p)/2]]) {
      const yy=y+dy,xx=x+dx,ns=yy*width+xx;
      const central=wall && y!==door && ((x===4&&xx===5)||(x===5&&xx===4));
      const outside=yy<0||yy>=height||xx<0||xx>=width;
      row[outside||central||blocked.has(edgeKey(s,ns))?s:ns]+=probability;
    }
    return row;
  });
  const visited=new Set([0]);
  for(const s of visited) matrix[s].forEach((value,j) => {if(value>0) visited.add(j);});
  if(visited.size!==size) throw new Error('壁で環境が分断されています。通路を確保してください。');
  return matrix;
}

export function jacobi(matrix) {
  const n=matrix.length, a=matrix.map(row => row.slice()), v=identity(n);
  let off=Infinity;
  // Cyclic sweeps avoid rescanning the entire matrix for each elementary rotation.
  const maxRotations=20*n*n;
  let rotations=0;
  while(rotations<maxRotations) {
    off=0;
    for(let p=0;p<n-1;p++) for(let q=p+1;q<n;q++) {
      const apq=a[p][q];
      off=Math.max(off,Math.abs(apq));
      if(Math.abs(apq)<=1e-12 || rotations>=maxRotations) continue;
      const tau=(a[q][q]-a[p][p])/(2*apq);
      const tangent=(Math.sign(tau)||1)/(Math.abs(tau)+Math.hypot(1,tau));
      const c=1/Math.hypot(1,tangent), s=tangent*c;
      a[p][p]-=tangent*apq;
      a[q][q]+=tangent*apq;
      a[p][q]=a[q][p]=0;
      for(let i=0;i<n;i++) {
        if(i!==p&&i!==q) {
          const aip=a[i][p], aiq=a[i][q];
          a[i][p]=a[p][i]=c*aip-s*aiq;
          a[i][q]=a[q][i]=s*aip+c*aiq;
        }
        const vip=v[i][p], viq=v[i][q];
        v[i][p]=c*vip-s*viq;
        v[i][q]=s*vip+c*viq;
      }
      rotations++;
    }
    if(off<=1e-12) break;
  }
  if(off>1e-12) return null;
  return range(n).map(k => {
    const vector=v.map(row => row[k]);
    const left=sum(vector.filter((_,i) => i%width<width/2));
    const largest=vector.reduce((max,value) => Math.abs(value)>Math.abs(max)?value:max,0);
    const sign=Math.sign(Math.abs(left)>1e-10?left:largest);
    return {lambda:a[k][k], vector:vector.map(value => value*sign)};
  }).sort((x,y) => x.lambda-y.lambda);
}

function option(matrix, vector, start) {
  const neighbors=matrix.map((row,s) => range(size).filter(j => j!==s&&row[j]>0));
  let values=Array(size).fill(0), policy=Array(size).fill(null), converged=false;
  for(let i=0;i<500;i++) {
    const updated=neighbors.map((adjacent,s) => {
      const candidates=adjacent.map(next => vector[next]-vector[s]+.9*values[next]);
      const best=Math.max(0,...candidates);
      policy[s]=best>1e-12?adjacent[candidates.indexOf(best)]:null;
      return best;
    });
    const delta=maxAbs(updated.map((v,s) => v-values[s]));
    values=updated;
    if(delta<=1e-12) {converged=true; break;}
  }
  const path=[start];
  const seen=new Set(path);
  while(policy[path.at(-1)]!==null && !seen.has(policy[path.at(-1)])) {
    const next=policy[path.at(-1)];
    path.push(next);
    seen.add(next);
  }
  return {path, converged, cycle:policy[path.at(-1)]!==null};
}

export function spectral({wall=true,door=1,p=.5,blocks=[],start=54,gamma=.8,mode=68}) {
  number(gamma,0,.98,'割引率');
  number(start,0,size-1,'始点',true);
  number(mode,0,size-1,'固有モード',true);
  const matrix=grid({wall,door,p,blocks});
  const open=wall||blocks.length?grid({wall:false,door,p}):matrix;
  const occupancy=successor(matrix,gamma)[start].map(v => (1-gamma)*v);
  const baseline=open===matrix?occupancy:successor(open,gamma)[start].map(v => (1-gamma)*v);
  const far=(row) => sum(row.filter((_,s) => (s%width<width/2)!==(start%width<width/2)));
  const spectrum=jacobi(matrix);
  const selected=spectrum?.[mode];
  const diagnostics=spectrum?{
    norm:norm(selected.vector), residual:maxAbs(mv(matrix,selected.vector).map((v,i) => v-selected.lambda*selected.vector[i])),
    degenerate:spectrum.filter(pair => Math.abs(pair.lambda-selected.lambda)<1e-8).length>1
  }:null;
  return {matrix,occupancy,baseline,far:far(occupancy),baselineFar:far(baseline),spectrum,selected,diagnostics,
    srEigenvalues:spectrum?.map(pair => 1/(1-gamma*pair.lambda)), eigenoption:selected?option(matrix,selected.vector,start):null};
}
