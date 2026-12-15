// SPDX-License-Identifier: Apache-2.0
// Isolate the port transitions after a real hearing. The voyage verifier
// authenticates the journal prefix and separately reflies its controls.
import {test,expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import {transact} from '../src/career.js';
import {campaignStatus} from '../src/sovereignty.js';

const raw=readFileSync(new URL('../evidence/fv-007/playthroughs/first-decision.json',import.meta.url),'utf8');
for(const faction of ['mutual','office','bond']){
  test('Release campaign · stand down after the '+faction+' mandate, trade and resume CS04',()=>{
    expect(new Bun.CryptoHasher('sha256').update(raw).digest('hex')).toBe(
      '8556a89bcc24dee95635f03be779fdd7f9c48986bdc19bc4264dbcec39c98487');
    let p=JSON.parse(raw).player;
    function admit(action){
      const result=transact(p,action);
      expect(result.ok).toBe(true);
      p=result.player;
    }
    admit({type:'campaignDecide',rev:p.rev,op:'cs03',choice:'cs03-'+faction});
    const prior=structuredClone(p);
    expect(prior.sovereignty.receipts).toHaveLength(3);
    expect(prior.sovereignty.paid).toBe(680);
    const assignment=type=>({type,op:'cs04',rev:p.rev});
    admit(assignment('campaignAccept'));
    const stop=assignment('campaignDecline');
    admit(stop);
    expect(p).toEqual({...prior,rev:prior.rev+2});
    expect(campaignStatus(p).accepted).toBe(false);
    expect(campaignStatus(p).op.id).toBe('cs04');
    expect(transact(p,stop).ok).toBe(false);

    admit({type:'buy',good:'fuel',qty:1});
    expect(p.cargo.fuel).toBe(1);
    expect(p.credits).toBe(prior.credits-103);
    const traded=structuredClone(p);
    admit(assignment('campaignAccept'));
    expect(campaignStatus(p).accepted).toBe(true);
    expect(p.rev).toBe(393);
    // The old stand-down request now names the active assignment again.
    expect(transact(p,stop).ok).toBe(false);
    const {observations,accepted,...record}=p.sovereignty;
    expect(accepted).toBe('cs04');
    expect(observations.slice(0,-1)).toEqual(prior.sovereignty.observations);
    expect(observations.at(-1).id).toBe('cs04/trade');
    expect({...record,accepted:null,observations:prior.sovereignty.observations}).toEqual(prior.sovereignty);
    expect(p).toEqual({...traded,rev:traded.rev+1,sovereignty:{...traded.sovereignty,accepted}});
  });
}
