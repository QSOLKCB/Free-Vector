// SPDX-License-Identifier: Apache-2.0
// Each service route flies the last leg under its destination sky. Colour
// values are sRGB for both the concourse art and the hand-graded shaders.
// No terrain heights, market IDs or save keys are derived from this table.
function world(name, description, style, horizon, sky, zenith, land, rock, sea, accent, cloud, cover) {
  return Object.freeze({name,description,style,horizon,sky,zenith,land,rock,sea,accent,cloud,cover});
}
export const PLANETS=Object.freeze({
  pad:world('Cinder Reach','Sandstone beneath the rings','rings',
    '#f1bda0','#1f80b4','#061130','#df884e','#523842','#2dc8b8','#ffdfaf','#fff4d6',1),
  outpost:world('Iskra','Auroras over glacial ridges','aurora',
    '#a7e9ff','#14528d','#050e37','#dbfbff','#355792','#169acb','#4dffd8','#bbebff',.36),
  yard:world('Vesper','Twin moons over violet shale','twins',
    '#f09eba','#8149aa','#200f55','#d391d1','#512b6d','#9b52ad','#ffd4ae','#ffc5d9',.52),
  reach:world('Aurelia','Ochre dunes and a binary sunset','dust',
    '#ffd78d','#dd6630','#691d3c','#ffa449','#a32d1f','#45c8bc','#fff099','#ffe7a0',.22),
  pool:world('Pelagos','Jade terraces and a sea of mist','lagoon',
    '#d3ffd3','#129c9d','#052f58','#9cde62','#0b6459','#14dfc6','#ecffb8','#ebffed',.85),
  magma:world('Brimstone','A solar eclipse over basalt','eclipse',
    '#ff734b','#8c2238','#210d2c','#b44632','#342336','#853241','#ffb348','#ff9b62',.48),
  ruin:world('Noctis','Starlight on cobalt flats','night',
    '#736fc3','#161e54','#02051c','#697bbe','#212c62','#2a7afa','#88eaff','#9fbcff',.25)
});
// Single stable mapping between GLSL variants and the named UI styles.
export const SKY_STYLE=Object.freeze({rings:0,aurora:1,twins:2,dust:3,lagoon:4,eclipse:5,night:6});
