import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from './src/App';
import grid from './src/data/grid_predictor.json';
import { predict } from './src/engine/gridPredictor';

const g:any = grid;
const modelTier=(T:number,RH:number,v:number)=>(predict(g,T,RH,v) as any).tier as string;
const tiers=['Normal','Caution','Extreme Caution','Danger','Extreme Danger'];
const badgeText=(c:HTMLElement)=>{ // big KPI badge = element with inline background color containing a tier name, inside KPI panel
  const el=[...c.querySelectorAll('div')].find(d=>(d as HTMLElement).style.backgroundColor && tiers.includes(d.textContent?.trim()||'') && d.className.includes('rounded-lg') && d.className.includes('font-semibold'));
  return el?.textContent?.trim();
};
const setField=(c:HTMLElement,idx:number,val:string)=>{ const inputs=c.querySelectorAll('input[type="number"]'); fireEvent.change(inputs[idx],{target:{value:val}}); };

describe('render', () => {
  it('slider-mode tier consistency: badge vs model tier', async () => {
    const out:string[]=[]; let bad=0;
    for (const [T,RH,v] of [[38,40,2],[43,80,10],[46,12,7.2],[50,20,3],[24,60,2],[33,62,2.2],[40,30,0.5]]) {
      const { container, unmount } = render(<App/>);
      await act(async()=>{ setField(container,0,String(T)); setField(container,1,String(RH)); setField(container,2,String(v)); });
      const shown=badgeText(container); const want=modelTier(T,RH,v);
      if(shown!==want) bad++;
      out.push(`T=${T} RH=${RH} v=${v}: model tier=${want} | big badge shows=${shown}`);
      unmount(); cleanup();
    }
    console.log(out.join('\n')); console.log('badge mismatches:',bad,'/7');
  });
  it('policy room tier text in slider mode', async () => {
    const { container } = render(<App/>);
    await act(async()=>{ setField(container,0,'43'); setField(container,1,'80'); setField(container,2,'10'); });
    const txt=container.textContent||'';
    const m=txt.match(/Actionable directives for\s*([A-Za-z ]+?)Risk score/);
    console.log('Policy Room tier at 43C/80%/10ms (model says '+modelTier(43,80,10)+'):', m?.[1]);
    console.log('Policy text present?', txt.includes('Emergency response; stop outdoor work'));
  });
  it('wind = 0 accepted', async () => {
    const { container } = render(<App/>);
    await act(async()=>{ setField(container,2,'0'); });
    const v=(container.querySelectorAll('input[type="number"]')[2] as HTMLInputElement).value;
    console.log('wind field after typing 0 ->', JSON.stringify(v));
  });
  it('16 event views + live view: no undefined/NaN/null text', async () => {
    const { container } = render(<App/>);
    const buttons=[...container.querySelectorAll('button')].filter(b=>['Bengaluru','Bombay','Delhi','Hyderabad','Jaipur','Kanpur','Nagpur','Pune'].includes(b.textContent||''));
    let found=0;
    for (const b of buttons){ await act(async()=>{fireEvent.click(b);}); const t=container.textContent||''; if(/undefined|NaN|\[object Object\]|\bnull\b/.test(t)){found++; console.log('BAD TEXT in',b.textContent, t.match(/.{20}(undefined|NaN|\[object Object\]|null).{20}/)?.[0]);} }
    console.log('city buttons found:',buttons.length,'| views with bad text:',found);
  });
});
