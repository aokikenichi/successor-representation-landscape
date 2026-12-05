export const range = n => Array.from({length:n}, (_,i) => i);
export const zeros = (rows, cols=rows) => range(rows).map(() => Array(cols).fill(0));
export const identity = n => range(n).map(i => range(n).map(j => Number(i===j)));
export const sum = row => row.reduce((acc, value) => acc+value, 0);
export const dot = (a,b) => a.reduce((acc,value,i) => acc+value*b[i], 0);
export const mv = (m,v) => m.map(row => dot(row,v));
export const transpose = m => m[0].map((_,j) => m.map(row => row[j]));
export const mm = (a,b) => {
  const columns=transpose(b);
  return a.map(row => columns.map(column => dot(row,column)));
};
export const argmax = (values, tolerance=1e-12) => {
  const max=Math.max(...values);
  return values.findIndex(value => value >= max-tolerance);
};
export const maxAbs = values => Math.max(...values.map(Math.abs));
export const norm = row => Math.sqrt(dot(row,row));

export function number(value,min,max,label,integer=false) {
  if (!Number.isFinite(value) || value<min || value>max || (integer && !Number.isInteger(value))) {
    throw new RangeError(label+'は '+min+'〜'+max+' の'+(integer?'整数':'数値')+'を入力してください。');
  }
  return value;
}

export function solve(matrix, rhs) {
  const n=matrix.length;
  const lu=matrix.map(row => row.slice());
  const b=rhs.map(row => row.slice());
  for (let k=0;k<n;k++) {
    let pivot=k;
    for(let i=k+1;i<n;i++) if(Math.abs(lu[i][k])>Math.abs(lu[pivot][k])) pivot=i;
    if(Math.abs(lu[pivot][k])<1e-14) throw new Error('行列が特異です。');
    [lu[k],lu[pivot]]=[lu[pivot],lu[k]];
    [b[k],b[pivot]]=[b[pivot],b[k]];
    for(let i=k+1;i<n;i++) {
      const ratio=lu[i][k]/lu[k][k];
      lu[i][k]=ratio;
      for(let j=k+1;j<n;j++) lu[i][j]-=ratio*lu[k][j];
      for(let j=0;j<b[i].length;j++) b[i][j]-=ratio*b[k][j];
    }
  }
  for(let i=n-1;i>=0;i--) {
    for(let k=i+1;k<n;k++) for(let j=0;j<b[i].length;j++) b[i][j]-=lu[i][k]*b[k][j];
    for(let j=0;j<b[i].length;j++) b[i][j]/=lu[i][i];
  }
  return b;
}

export const successor = (p,gamma) => {
  const eye=identity(p.length);
  return solve(p.map((row,i) => row.map((value,j) => eye[i][j]-gamma*value)),eye);
};
export const residual = (p,m,gamma) => {
  const pm=mm(p,m);
  return maxAbs(m.flatMap((row,i) => row.map((v,j) => v-Number(i===j)-gamma*pm[i][j])));
};
export function mulberry32(seed) {
  let state=seed>>>0;
  return () => {
    state=(state+0x6D2B79F5)>>>0;
    let t=Math.imul(state^(state>>>15),1|state);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
