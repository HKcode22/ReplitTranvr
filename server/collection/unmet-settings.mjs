// Names, never values, of the settings a refused start-up check read and did
// not find as expected. It only explains a refusal; the check itself decides.
export function unmetSettings(env,expected){
 return Object.entries(expected).filter(([name,want])=>env?.[name]!==want).map(([name])=>name);
}
export const releaseSettings=code=>({
 GITHUB_SHA:code,P5_CD_GH_PRE_APPROVED_CODE_SHA:code,P5_CD_GH_PRE_STOP:"0",ADB_AUTO_COLLECT:"0",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1"
});
