// What a 6 or 90-minute record says about the 24-hour one. The first pair is
// for a cycle that makes no 24-hour records. The second is for a cycle that
// does: the record was made without reading the 24-hour one.
export const T24_WORDINGS=Object.freeze([
 Object.freeze({schema:"v39.phase5.standalone-later-asof-no-t24.v1",missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED"}),
 Object.freeze({schema:"v39.phase5.standalone-later-asof-t24-not-read.v1",missingT24Class:"T24_NOT_READ_BY_THIS_RECORD"}),
]);
export const isT24WordingPair=(schema,missingT24Class)=>T24_WORDINGS.some(w=>w.schema===schema&&w.missingT24Class===missingT24Class);
export const isT24Class=x=>T24_WORDINGS.some(w=>w.missingT24Class===x);
