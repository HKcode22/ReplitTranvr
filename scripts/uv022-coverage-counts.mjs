// Coverage counts for Phase 7B rows (checklist item 212): how many records
// exist, are labelled, and are excluded, for any grouping the caller names.
// Groups missing a field are counted under "UNKNOWN", never dropped, so a
// gap in the join shows up as a number rather than a silent omission.

export function coverageCounts(rows,fields){
 const out={};
 for(const r of rows){
  const key=fields.map(f=>r[f]??"UNKNOWN").join("|");
  const g=out[key]??(out[key]={records:0,labelled:0,excluded:0});
  g.records++;
  if(r.excluded)g.excluded++;
  else if(r.label===0||r.label===1)g.labelled++;
 }
 return Object.fromEntries(Object.entries(out).sort(([a],[b])=>a<b?-1:1));
}
