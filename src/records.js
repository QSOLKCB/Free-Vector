// Arcade records are presentation data. Carry the actual stage score into
// the next stage, never a value loaded from browser storage.
const key='fv.004.arcade';

export function arcadeRecords(storage=()=>globalThis.localStorage){
  let best=0;
  function read(){
    try{
      const n=Number(storage().getItem(key));
      if(Number.isSafeInteger(n)&&n>best)best=n;
    }catch{} // File URLs and private browsing can deny storage.
    return best;
  }

  function record(game){
    if(game.mode!=='arcade'||game.status!=='won')return;
    const score=game.living.score;
    if(!Number.isSafeInteger(score)||score<=read())return;
    best=score;
    try{storage().setItem(key,String(score));}
    catch{return 'Personal best saved for this session';}
    return 'New personal best';
  }
  return {read,record};
}
