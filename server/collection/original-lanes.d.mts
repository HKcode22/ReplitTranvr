export interface OriginalWavePermit{
 readonly manifestSha256:string;
 readonly expectedSourcePopulationQueryId:string;
 readonly expectedSourceResponseSha256:string;
}
export declare function createOriginalWaveCoordinator():{
 withSourceOriginals<T>(permits:readonly OriginalWavePermit[],work:()=>Promise<T>):Promise<T>;
};

export declare function spreadSignedOriginalPackets<T>(packets:readonly T[],permitFor:(packet:T)=>OriginalWavePermit,cutoffFor:(packet:T)=>number):T[];

export declare function withPgOriginalSourceFence<T>(cfg:{connect:()=>Promise<{query:(sql:string,args?:unknown[])=>Promise<{rows:any[];rowCount:number}>;release:(force?:boolean)=>void}>;permits:readonly OriginalWavePermit[];stop:()=>boolean},work:()=>Promise<T>):Promise<{status:"STOPPED_BEFORE_SOURCE_FENCE"|"BUSY_BEFORE_CALLBACK_NO_WRITE";writeAttempted:false}|{status:"SOURCE_FENCE_VERIFIED_CALLBACK_FINISHED";value:T}>;
