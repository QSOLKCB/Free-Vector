// SPDX-License-Identifier: Apache-2.0
// Surface service platforms hover above existing settlement districts. Keys
// also define the permanent order used in generation 1 market event seeds.
function port(id,name,region,faction,x,z){
  return Object.freeze({id,name,region,faction,pos:Object.freeze([x,2270,z])});
}
export const PORTS=Object.freeze({
  pad:port('pad','Courier Deck','iron','union',14540,-10700),
  outpost:port('outpost','Meridian','iron','union',14540,-17000),
  yard:port('yard','Transfer Yard','iron','foundry',11400,-14130),
  reach:port('reach','Reach Observatory','rift','reach',1270,-6360),
  pool:port('pool','Water Lab','verdant','union',-12700,11200),
  magma:port('magma','Cinder Watch','ash','foundry',-13900,-11200),
  ruin:port('ruin','Vacant Works','glass','reach',15550,12300)
});
