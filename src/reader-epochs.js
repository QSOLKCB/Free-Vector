// SPDX-License-Identifier: Apache-2.0
// Charter order need not be release order. Point each reader at the
// first incompatible event, without removing or reordering a later event.
export function readerEpochs(p){
  const labels={command:[],development:[],regional:[]};
  const keys=Object.keys(labels);
  for(const [i,version] of ['1.2','1.3','1.4'].entries()){
    const first=keys.slice(i).filter(k=>p[k]).sort((a,b)=>p[a].through-p[b].through)[0];
    if(first)labels[first].push(version);
  }
  return labels;
}
