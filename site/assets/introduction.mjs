import {example,weightText} from './introduction-example.mjs';

const figure=document.querySelector('#figure-2');
const slider=figure.querySelector('#intro-gamma');
const output=figure.querySelector('#intro-occupancy');
const elements=Object.fromEntries(
  [...figure.querySelectorAll('[data-weight]')].map(element=>[element.dataset.weight,element])
);

function update() {
  const gamma=slider.valueAsNumber;
  const row=example(gamma).occupancy[0];
  const weights={gamma,t0:1,t1:gamma,t2:gamma**2,t3:gamma**3,A:row[0],B:row[1],C:row[2],D:row[3]};
  for(const [key,value] of Object.entries(weights)) elements[key].textContent=weightText(value);
  output.textContent='Aからの割引占有度 ['+row.map(weightText).join(', ')+']';
  slider.setAttribute('aria-valuetext',weightText(gamma));
}

slider.addEventListener('input',update);
update();
figure.querySelector('[data-gamma-control]').hidden=false;
