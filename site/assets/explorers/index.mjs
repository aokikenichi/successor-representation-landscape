import {papers} from './papers.mjs';
import {evidence} from './evidence.mjs';
import {timeline} from './timeline.mjs';
import {researchMap} from './map.mjs';

export function mountExplorer(root,mode) {
  return ({'paper-explorer':papers,'evidence-explorer':evidence,timeline,'research-map':researchMap})[mode](root);
}
