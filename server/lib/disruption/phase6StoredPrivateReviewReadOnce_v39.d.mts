type Selector={kind:"CURRENT_DAY";runDayIndex:number}|
 {kind:"EXACT_DAY";runDayIndex:number;indexRevision:number;indexSha256:string}|
 {kind:"SOURCE_QUERY"|"POST";runDayIndex:number;shardIndex:number;logicalPath:string;contentSha256:string};
export function readP6StoredPrivateReviewOnce(input:{
 client:{query:(sql:string,values?:any[])=>Promise<any>};trust:Record<string,unknown>;selector:Selector;
 scope:{privateStoredReviewReadOnlyApproved:boolean;existingPaidDispatchApproved:boolean}
}):Promise<{status:string;kind:"DAY_INDEX"|"SOURCE_QUERY_PACKET"|"POST_PACKET";providerCalls:0;databaseWrites:0;githubDispatches:0;paidPhase6Go:false;
 readonly pins:Record<string,unknown>;readonly wire:{review:Record<string,unknown>;signatureBase64:string};readonly publicKeyPem:string}>;

export function readP6StoredDayEpochClaimOnce(input:{
 client:{query:(sql:string,values?:any[])=>Promise<any>};trust:Record<string,unknown>;runDayIndex:number;
 scope:{privateStoredReviewReadOnlyApproved:boolean;existingPaidDispatchApproved:boolean}
}):Promise<boolean>;

export function readP6CurrentDayWithHydration<T>(client:any,trust:any,runDayIndex:number,options:{
 readReview?:typeof readP6StoredPrivateReviewOnce;hydrate:(input:any)=>Promise<T>
}):Promise<{signed:Awaited<ReturnType<typeof readP6StoredPrivateReviewOnce>>;hydrated:T}|null>;
