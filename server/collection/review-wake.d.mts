// Exact signed archive publication handoff; the existing protected caller
// authenticates and stores its own wire format.
export function completeProtectedSignedArchivePublication(input:{
 expected:unknown;write:()=>Promise<unknown>;readback:()=>Promise<unknown>;
 unknownCommitMessage:string;readbackDriftMessage:string;
}):Promise<{readonly commitAcknowledged:boolean;readonly independentlyReadBack:true}>;
