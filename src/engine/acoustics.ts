// Physical recordings, trimmed and mastered by the offline studio script.
type Env='ocean'|'weather'|'wildlife'|'ship'
type Bed=[string,Env,number,number|null,number]
type Detail=[string,Env,number,number,number,number,number]
export const beds:Bed[][]=[[["breakers","ocean",0.285,null,0],["coastal","weather",0.123,-5,-6],["hull","ship",0.195,-2,1]],[["canopy","wildlife",0.253,null,0],["falls","ocean",0.267,5.8,-6.5],["stream","ocean",0.084,-2,-1]],[["arches","weather",0.247,null,0],["falls","ocean",0.139,-7,-9]],[["roar","ocean",0.217,null,0],["fire","weather",0.36,2,-2]],[["surf","ocean",0.201,null,0],["seaBreeze","weather",0.091,4,-7],["pebbles","ocean",0.13,-3,-2]]]
export const details:Detail[][]=[[["planks","ship",0.216,-2,1,6,14],["gull","wildlife",0.215,-7,-7,23,52],["sail","weather",0.121,3,-1,9,19],["rope","ship",0.114,2,1,12,24],["embers","ship",0.072,-1,1,18,38],["masts","ship",0.092,3,1,17,35]],[["drops","ocean",0.159,-1,1,8,18],["bird","wildlife",0.177,-6,-4,16,39],["palms","weather",0.144,3,-2,9,21],["planks","ship",0.107,2,0,18,34]],[["banner","weather",0.185,5,-4,7,18],["planks","ship",0.127,-2,1,13,28],["sail","weather",0.124,-5,-3,12,21],["ring","ship",0.098,3,1,19,41]],[["vapor","weather",0.185,-3,-2,6,16],["bubbles","weather",0.213,1,-2,9,19],["coals","weather",0.16,-4,-4,5,14],["grind","weather",0.118,5,-5,14,32]],[["rope","ship",0.085,-2,1,18,35],["planks","ship",0.09,2,1,12,29],["lull","ocean",0.143,-4,-1,7,16],["sail","weather",0.065,5,-3,19,33]]]
export const kit=[
 {
  "rate": 0.95,
  "body": "timber",
  "strain": "flex",
  "rattle": "hook",
  "turn": "key",
  "unlock": "snap",
  "up": "iron",
  "down": "ironBack",
  "stop": "seat",
  "slam": "bang",
  "catch": "hasp",
  "air": "valve",
  "vapour": "foam",
  "breath": "air",
  "cover": "belt",
  "flex": "spine",
  "bind": "rope",
  "tension": "tie",
  "clasp": "hook",
  "shut": "book1",
  "rub": "rub1",
  "landing": "leaf2",
  "paper": [
   "leaf1",
   "turn1",
   "folio"
  ]
 },
 {
  "rate": 0.89,
  "body": "seat",
  "strain": "strain",
  "rattle": "chain",
  "turn": "key2",
  "unlock": "bolt",
  "up": "old",
  "down": "oldBack",
  "stop": "timber",
  "slam": "shut",
  "catch": "boltBack",
  "air": "air",
  "vapour": "spray",
  "breath": "vent",
  "cover": "grain",
  "flex": "linen",
  "bind": "fibre",
  "tension": "rope",
  "clasp": "tie",
  "shut": "book2",
  "rub": "rub2",
  "landing": "leaf4",
  "paper": [
   "codex",
   "folio2",
   "leaf2"
  ]
 },
 {
  "rate": 1,
  "body": "oak",
  "strain": "stress",
  "rattle": "ring",
  "turn": "barrel",
  "unlock": "click",
  "up": "lift",
  "down": "lower",
  "stop": "box",
  "slam": "drop",
  "catch": "catch",
  "air": "valve",
  "vapour": "vent",
  "breath": "linen",
  "cover": "spine",
  "flex": "buff",
  "bind": "linen",
  "tension": "flap",
  "clasp": "jewel",
  "shut": "book3",
  "rub": "rub3",
  "landing": "turn3",
  "paper": [
   "leaf3",
   "turn2",
   "leaf4"
  ]
 },
 {
  "rate": 0.86,
  "body": "knock",
  "strain": "grind",
  "rattle": "link",
  "turn": "grate",
  "unlock": "heavy",
  "up": "hot",
  "down": "cold",
  "stop": "knock",
  "slam": "steel",
  "catch": "steelLatch",
  "air": "thermal",
  "vapour": "vapor",
  "breath": "bubbles",
  "cover": "hide",
  "flex": "belt",
  "bind": "belt",
  "tension": "hide",
  "clasp": "clasp",
  "shut": "book4",
  "rub": "rub4",
  "landing": "turn1",
  "paper": [
   "vellum",
   "codex",
   "folio"
  ]
 },
 {
  "rate": 1.025,
  "body": "box",
  "strain": "creak",
  "rattle": "pin",
  "turn": "wire",
  "unlock": "jewel",
  "up": "thin",
  "down": "soft",
  "stop": "seat",
  "slam": "jewelClose",
  "catch": "clasp",
  "air": "vent",
  "vapour": "foam",
  "breath": "mist",
  "cover": "buff",
  "flex": "grain",
  "bind": "fabric",
  "tension": "linen",
  "clasp": "pin",
  "shut": "book5",
  "rub": "rub5",
  "landing": "turn4",
  "paper": [
   "turn3",
   "turn4",
   "leaf5"
  ]
 }
]
// Only real takes from the existing CC0 catalogue. The spout cue is water
// spray, never a fabricated whale call. The wing cue is practical cloth Foley.
export const cues={impact:'surf',vent:'bubbles',wing:'sail',swim:'lull',spout:'spray',hull:'foam',steam:'vapor'}
const additions=[['lull','sail'],['lull','sail'],['sail'],['surf','vapor','bubbles','sail'],['lull','spray']]
export function library(world:number,ambient:boolean){
 const k=kit[world],env=ambient?beds[world].map(x=>x[0]):[]
 return [...new Set([k.body,k.strain,...env.slice(0,1),k.rattle,k.turn,k.unlock,k.up,...env.slice(1),
  ...Object.values(k).flat().filter((s):s is string=>typeof s==='string'),'linen','buff',
  ...(ambient?['foam',...additions[world],...details[world].map(x=>x[0])]:[])])]
}
