import {test,expect} from 'bun:test';
import {arcadeRecords} from '../src/records.js';

test('arcade record accepts only improved wins, never practice, loss or abandonment',()=>{
  let writes=0,stored='unavailable';
  const read=()=>({getItem:()=>stored,setItem:(key,v)=>{expect(key).toBe('fv.004.arcade');writes++;stored=v;}});
  const scores=arcadeRecords(read), g={mode:'arcade',status:'won',living:{score:450}};
  scores.record({...g,status:'lost'});
  scores.record({...g,status:'flying'});
  for(const mode of ['story','lab','instant','living'])scores.record({...g,mode});
  expect(writes).toBe(0);
  expect(scores.read()).toBe(0);
  scores.record(g);
  scores.record(g);
  scores.record({...g,living:{score:340}});
  expect(writes).toBe(1);
  expect(arcadeRecords(read).read()).toBe(450);
});

test('blocked device storage keeps a session record',()=>{
  const scores=arcadeRecords(()=>{throw Error();});
  scores.record({mode:'arcade',status:'won',living:{score:700}});
  expect(scores.read()).toBe(700);
});
