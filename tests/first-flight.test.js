// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {defaults,shortKey} from '../src/controls.js';
import {flightCards,steeringKeys,weaponKeys} from '../src/first-flight.js';
import {cargoFree,newV3,offers,transact} from '../src/career.js';
import {createGame,HZ,step} from '../src/sim.js';

const key=name=>shortKey(defaults[name]);

test('The first flight guide follows the configured keyboard and covers optional paths',()=>{
  const cards=flightCards(key);
  expect(cards.map(c=>c.id)).toEqual(['flight','chart','trade','career','mining','fleet','jump']);
  expect(weaponKeys(key)).toBe('1–7');
  const changes={left:'Numpad1',slot2:'Slash',faster:'Numpad2',fire:'Comma',dock:'Period',collect:'Numpad3'};
  const actual=name=>shortKey(changes[name]??defaults[name]);
  expect(steeringKeys(actual)).toContain('Numpad1');
  expect(weaponKeys(actual)).toBe('1 Slash 3 4 5 6 7');
  const read=id=>flightCards(actual).find(c=>c.id===id).steps.flat().join(' ');
  expect(read('flight')).toContain('Comma');
  expect(read('trade')).toContain('Numpad2');
  expect(read('mining')).toContain('Numpad3');
  expect(read('fleet')).toContain('Period');
  expect(read('jump')).toContain('Period');
  expect(flightCards(key)).toEqual(cards);
});

test('First sale works as described with throttle alone, no campaign or network charter',()=>{
  const initial=newV3(49619);
  const buy=transact(initial,{type:'buy',good:'machinery',qty:1});
  expect(buy.ok).toBe(true);
  expect(cargoFree(buy.player)).toBeGreaterThanOrEqual(4);
  const job=offers(buy.player).find(job=>job.name==='Priority freight');
  expect([job.from,job.to,job.qty]).toEqual(['pad','outpost',4]);
  const booking=transact(buy.player,{type:'accept',id:job.id});
  expect(booking.ok).toBe(true);
  const player=booking.player;
  const before=structuredClone(player);
  const game=createGame(player.seed,'career',{player,to:job.to,density:'peaceful',ascension:true,
    atmosphere:{handling:'fv004',departure:'surface'}});
  while(game.status==='flying'&&game.tick<HZ*60)step(game,{throttle:1});
  expect(game.status).toBe('won');
  expect(player).toEqual(before);
  const dock=transact(player,game.career.action);
  expect(dock.ok).toBe(true);
  expect(dock.player.station).toBe('outpost');
  expect(dock.player.mission).toBeNull();
  expect(dock.player.credits).toBe(player.credits+job.reward);
  const sale=transact(dock.player,{type:'sell',good:'machinery',qty:1});
  expect(sale.ok).toBe(true);
  expect(sale.player.credits).toBeGreaterThan(initial.credits+job.reward);
});
