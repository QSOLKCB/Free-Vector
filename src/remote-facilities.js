// SPDX-License-Identifier: Apache-2.0
// Each location reuses a qualified excavation type. The axis-aligned
// foothills and approaches remain reserved even when a sector rolls a site.
function facility(region,x,z,name,hub,arena,secret,bypass){
  return Object.freeze({region,x,z,name,hub,arena,secret,bypass});
}
export const FACILITIES=Object.freeze({
  iskra:facility('iron',-20400,-11600,'Polaris Cryolab','Glacier lock','Ice lens','Specimen vault','Cooling array'),
  vesper:facility('glass',20000,12320,'The Hollow Crown','Stone choir','Violet geode','Resonance vault','Shard cutter'),
  aurelia:facility('rift',21600,-11760,'Dawn Line','Sun train depot','Flywheel hall','Converter bay','Cable trench'),
  pelagos:facility('verdant',-21400,10800,'Tideglass Grotto','Tidal pool','Pearl lagoon','Reef nursery','Brine lock'),
  brimstone:facility('ash',-22000,-8000,'Red Furnace','Pressure gate','Basalt cauldron','Slag lab','Steam artery'),
  noctis:facility('iron',21200,6000,'Null Observatory','Night watch','Umbra chamber','Dark archive','Lens works')
});
