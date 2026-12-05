import {matrixEngine} from './core/matrix.mjs';
import {revaluation} from './core/revaluation.mjs';
import {spectral} from './core/spectral.mjs';
import {transfer} from './core/transfer.mjs';
import {forwardBackward} from './core/forward-backward.mjs';

const matrix=matrixEngine();
const run={
  L01:(_data,params) => matrix(params),
  L02:(_data,params) => revaluation(params.condition),
  L03:(_data,params) => spectral(params),
  L04:(data,params) => transfer(data,params),
  L05:(data,params) => forwardBackward(data,params)
};
self.addEventListener('message',({data:{id,lab,input,params}}) => {
  try { self.postMessage({id,result:run[lab](input,params)}); }
  catch(error) { self.postMessage({id,error:error.message}); }
});
