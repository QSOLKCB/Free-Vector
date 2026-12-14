// SPDX-License-Identifier: Apache-2.0
// Adapted from the in-page confirmation pattern in QSOLKCB/OFFLINE-GAMES,
// VAGRANT_STARS/js/controller.js at 2ccc87108316327ff19b622d62952114d555aee7.
// Copyright 2026 QSOL–IMC / Trent Slade and contributors.
// Free-Vector ties the response to the visible port page. A browser confirm()
// would suspend the gamepad poll and leave controller-only pilots stranded.
export function confirmOrder(root,title,message,verb,accept,decline='Cancel') {
  if (root.hidden||root.inert||document.querySelector('dialog[open]')) return;
  const page=root.firstElementChild;
  const dialog=document.createElement('dialog');
  dialog.id='pilot-confirm';
  dialog.className='pilot-confirm';
  dialog.setAttribute('aria-labelledby','pilot-title');
  dialog.setAttribute('aria-describedby','pilot-detail');
  dialog.innerHTML='<h2 id="pilot-title"></h2><p id="pilot-detail"></p>'+
    '<div class="pd-row"><button id="pilot-cancel" autofocus>Cancel</button>'+
    '<button id="pilot-accept" class="primary"></button></div>';
  const cancel=dialog.querySelector('#pilot-cancel');
  const yes=dialog.querySelector('#pilot-accept');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=message;
  cancel.textContent=decline;
  yes.textContent=verb;
  cancel.onclick=()=>dialog.close();
  yes.onclick=()=>{
    if (!dialog.open) return;
    dialog.close();
    if (!root.hidden&&!root.inert&&page===root.firstElementChild) accept();
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  cancel.focus();
}
