// A held job must say why without printing a value. Only a fixed code, a
// database error class and the place in our own code are ever reported.
export function heldReason(error){
 const m=typeof error?.message==="string"?error.message:"",c=typeof error?.code==="string"?error.code:"";
 const at=/\/((?:scripts|server\/collection)\/[a-z0-9-]+\.mjs):([0-9]{1,6}):/.exec(typeof error?.stack==="string"?error.stack:"");
 return {status:"UV022_HELD_REASON",
  reason:/^[A-Z][A-Z0-9_]{5,100}$/.test(m)?m:"NOT_A_FIXED_CODE",
  ...(/^[0-9A-Z]{5}$|^E[A-Z]{3,30}$/.test(c)?{code:c}:{}),
  ...(at?{at:at[1]+":"+at[2]}:{})};
}
