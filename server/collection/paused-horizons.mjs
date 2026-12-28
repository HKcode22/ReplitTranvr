// Which planned requests are held back (config/phase6b/paused-horizons.json).
import {readFileSync} from "node:fs";

export const HORIZONS=Object.freeze(["T-24h","T-6h","T-90m"]);
export function loadPausedHorizons(file=new URL("../../config/phase6b/paused-horizons.json",import.meta.url)){
 let text;
 try{text=readFileSync(file,"utf8")}catch(e){if(e?.code==="ENOENT")return Object.freeze([]);throw e}
 const x=JSON.parse(text),p=x?.paused;
 // Never every horizon: stopping collection altogether is what STOP is for.
 if(x?.schema!=="travnr.uv022.paused-horizons.v1"||!Array.isArray(p)||new Set(p).size!==p.length||
  !p.every(h=>HORIZONS.includes(h))||p.length>=HORIZONS.length)throw Error("UV022_PAUSED_HORIZONS_SETTINGS");
 return Object.freeze([...p]);
}
