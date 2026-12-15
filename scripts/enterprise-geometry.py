#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Compare render resources on the same approach in three fresh profiles.

This is an offline, unbundled source experiment. It measures counts from the
game's renderer, not frame rate, whole-device memory use or ZIP qualification.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1/'
HTML = """<!doctype html><style>*{margin:0}canvas{position:absolute;inset:0}</style>
<canvas id="world"></canvas><canvas id="hud"></canvas>"""
ROUTE = """async variant=>{
  const {createView}=await import('./src/view.js');
  const {opts}=await import('./src/settings.js');
  const {instruments}=await import('./src/hud.js');
  const {newV3,transact}=await import('./src/career.js');
  const {createGame,step,HZ}=await import('./src/sim.js');
  const owner='ad337aefde42cad7b81e20833e81d940',actions=[];
  let player=newV3(49619);
  function post(action){
    const r=transact(player,action,owner);
    if(!r.ok)throw Error(r.text);
    player=r.player;
    actions.push(action);
  }
  for(const type of ['charter','industry','merchantCharter'])post({type});
  if(variant!=='merchant')post({type:'enterpriseCharter'});
  if(variant==='leased'){
    for(const key of ['surface','workshop','warehouse'])post({type:'acquireWorks',id:key+'/pad',tenure:'lease'});
  }
  const depart=to=>createGame(player.seed,'career',{player,to,density:'peaceful',ascension:true});
  const boost={throttle:1,boost:true};
  const leg=depart('outpost');
  while(leg.status==='flying'&&leg.tick<4000)step(leg,boost);
  if(leg.status!=='won')throw Error(leg.status);
  post(leg.career.action);
  const g=depart('pad'),view=createView(document.querySelector('#world'));
  const hud=instruments(document.querySelector('#hud'));
  const gl=view.rendererForLab().getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  Object.assign(opts,{quality:'high',fov:62,resolution:100,exposure:100,motion:false,shake:false});
  window.render=metres=>{
    while(g.status==='flying'&&g.tick<4000&&Math.abs(g.pos[2]-g.career.dock.pos[2])>metres)step(g,boost);
    if(g.status!=='flying')throw Error(g.status);
    const before=JSON.stringify(g.captain);
    view.draw(g,opts,false,g.tick/HZ,true);
    hud.draw(g,view.camera,true,opts,0);
    gl.finish();
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Invalid WebGL frame');
    if(JSON.stringify(g.captain)!==before)throw Error('Drawing changed a captain');
    const {calls,triangles,textures,geometries,textureBytes,structures}=view.stats();
    const camera=view.camera;
    return {flight:{port:g.career.to,tick:g.tick,pos:g.pos,q:g.q,speed:g.speed,
      camera:[...camera.position.toArray(),...camera.quaternion.toArray()],
      solids:structures.structureBoxes,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]},
      metrics:{calls,triangles,textures,geometries,textureBytes,siteTriangles:structures.siteTriangles}};
  };
  window.dock=()=>{
    while(g.status==='flying'&&g.tick<4000)step(g,boost);
    if(g.status!=='won')throw Error(g.status);
    post(g.career.action);
    return {action:g.career.action,station:player.station,day:player.day};
  };
  return {actions,HZ,seed:player.seed,owner,boost,renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)};
}"""


def approach(browser, variant, screens, sources):
    errors = []
    inputs = {}

    def route(request):
        url = request.request.url
        if url == ORIGIN:
            return request.fulfill(content_type='text/html', body=HTML)
        name = url.removeprefix(ORIGIN)
        if not (url.startswith(ORIGIN) and name.startswith(('src/', 'vendor/three/'))
                and '..' not in name and name.endswith('.js')):
            errors.append(url)
            return request.abort()
        if name not in sources:
            sources[name] = (ROOT / name).read_bytes()
        inputs[name] = sha256(sources[name]).hexdigest()
        return request.fulfill(content_type='application/javascript', body=sources[name])

    page = browser.new_page(offline=True, viewport={'width': 1600, 'height': 900}, device_scale_factor=1)
    page.route('**/*', route)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    try:
        page.goto(ORIGIN)
        result = page.evaluate(ROUTE, variant)
        result['frames'] = {}
        for metres in (1550, 1150):
            sample = page.evaluate('(n)=>render(n)', metres)
            if screens and variant == 'leased':
                target = screens / f'works-{metres}.jpg'
                capture = page.screenshot(type='jpeg', quality=94, path=target)
                sample['image'] = dict(file=target.name, sha256=sha256(capture).hexdigest())
            result['frames'][metres] = sample
        result['arrival'] = page.evaluate('()=>dock()')
        if errors:
            raise RuntimeError(errors)
        return result, inputs
    finally:
        page.close()


def compare(chromium, screens):
    trials, sources, inputs = {}, {}, None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=str(chromium.resolve()),
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
        version = browser.version
        try:
            for variant in ('merchant', 'registered', 'leased'):
                trials[variant], current = approach(browser, variant, screens, sources)
                if inputs is not None and inputs != current:
                    raise ValueError('Source modules changed across variants')
                inputs = current
        finally:
            browser.close()
    for name, digest in inputs.items():
        if sha256((ROOT / name).read_bytes()).hexdigest() != digest:
            raise ValueError('Source changed during trial at ' + name)
    reference = trials['merchant']
    if reference['HZ'] != 120 or reference['arrival']['station'] != 'pad':
        raise ValueError('Expected return to Courier Deck at 120 Hz')
    for variant, trial in trials.items():
        if any(trial[k] != reference[k] for k in ('HZ', 'seed', 'owner', 'boost', 'renderer', 'arrival')):
            raise ValueError('Mismatched flight or renderer ' + variant)
        if trial['actions'][-1] != reference['actions'][-1]:
            raise ValueError('Mismatched outbound flight ' + variant)
        for distance, sample in trial['frames'].items():
            control = reference['frames'][distance]
            if sample['flight'] != control['flight'] or sample['flight']['buffer'] != [1600, 900]:
                raise ValueError('Mismatched exposure ' + variant)
            delta = {k: n - control['metrics'][k] for k, n in sample['metrics'].items()}
            if variant == 'registered' and any(delta.values()):
                raise ValueError('Unoccupied titles should have no additional render resources')
            if variant == 'leased' and not (0 < delta['calls'] <= 3 and delta['textures'] == 1
                                             and delta['siteTriangles'] > 0):
                raise ValueError(f'Check occupied gate, signs and industrial district {delta}')
            sample['deltaFromMerchant'] = delta
    return dict(format='free-vector.enterprise-geometry.v1', chromium=version, quality='high',
                scope='Source only. Three fresh profiles, one Kestrel route. Renderer counts, no FPS finding.',
                scriptSha256=sha256(Path(__file__).read_bytes()).hexdigest(), inputs=inputs, trials=trials)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True, exist_ok=True)
    print(json.dumps(compare(args.chromium, args.screens), indent=2, sort_keys=True))
