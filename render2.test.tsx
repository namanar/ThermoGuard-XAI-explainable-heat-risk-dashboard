import { render, fireEvent, act } from '@testing-library/react';
import { it } from 'vitest';
import App from './src/App';
const setField=(c:HTMLElement,idx:number,val:string)=>{ fireEvent.change(c.querySelectorAll('input[type="number"]')[idx],{target:{value:val}}); };
it('heatmap colours + waterfall in live mode + all 16 events', async () => {
  const { container } = render(<App/>);
  // heatmap cells (title="T=.. v=.. score=..")
  const cells=[...container.querySelectorAll('div[title^="T="]')] as HTMLElement[];
  const col=(el:HTMLElement)=>el.style.backgroundColor;
  const first=cells.find(c=>c.title.startsWith('T=20 v=0 '))!, last=cells.find(c=>c.title.startsWith('T=50 v=10 '))!;
  const hot=cells.find(c=>c.title.startsWith('T=50 v=0 '))!;
  console.log('heatmap cells:',cells.length,'| T=20,v=0 colour:',col(first),'(Normal #84B3CE = rgb(132, 179, 206))','| T=50,v=0:',col(hot),'(Extreme Danger #F2566A = rgb(242, 86, 106))');
  const distinct=new Set(cells.map(col)); console.log('distinct heatmap colours at default RH:',distinct.size);
  // axis tick labels present?
  const txt=container.textContent||'';
  console.log('axis labels: has "Ambient"/"Temperature" title:',/Temperature \(°C\)|Ambient/.test(txt),'| wind axis title:',/Wind speed|Wind \(m\/s\)/i.test(txt));
  // live mode waterfall
  await act(async()=>{ setField(container,0,'46'); setField(container,1,'12'); setField(container,2,'7.22'); });
  const t=container.textContent||'';
  console.log('LIVE waterfall:', t.match(/live lookup \(approx\.\)[^]{0,160}/)?.[0]?.slice(0,170));
  console.log('Final f(x) shown:', t.match(/Final f\(x\) = ([\d.]+)/)?.[1], '| Risk score:', t.match(/Risk score: ([\d.]+)/)?.[1]);
  console.log('additivity text:', t.match(/Additivity[^]{0,40}/)?.[0]);
});
