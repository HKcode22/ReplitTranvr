/** Type boundary for existing runtime-validated day-epoch JS verifier. */
export const P6_DAY_EPOCH_REVIEW_SCHEMA:"v39.phase6.day-epoch-index-external-review-ed25519.v1";
export const P6_DAY_EPOCH_REVIEW_AUDIENCE:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW";
export function p6DayEpochReviewPreimage(review:Record<string,unknown>):Buffer;
export function verifyP6DayEpochExternalReview(input:{
 wire:{review:Record<string,unknown>;signatureBase64:string};publicKeyPem:string;pins:Record<string,unknown>
}):{review:Record<string,unknown>;reviewedAtMs:number;validUntilMs:number;retentionNotAfterMs:number;signatureVerified:true;
 organizationalIndependenceCertifiedHere:false;providerContentsOrDerivedWorksRightsCertifiedHere:false};
export function validateP6DayEpochIndexBytes(bytes:Buffer,review:Record<string,unknown>):Record<string,unknown>;
export function readP6DayEpochRestrictedReaderClock(client:{query:(sql:string,values?:any[])=>Promise<any>},login:string):Promise<string>;

export function publishP6DayEpochIndexRevisionOnce(input:{
 client:{query:(sql:string,values?:any[])=>Promise<any>};pins:Record<string,unknown>;
 wire:{review:Record<string,unknown>;signatureBase64:string};publicKeyPem:string;indexBytes:Buffer;scope:Record<string,unknown>
}):Promise<{status:"ONE_DAY_INDEX_COMMITTED_SEPARATE_READBACK_REQUIRED_NO_GO";runDayIndex:number;revision:number;indexSha256:string;registryCount:number;independentPostcommitReadbackRequired:true;providerCalls:0;githubDispatches:0;phase6PaidGo:false}>;

export function readP6DayEpochRestrictedPublisherClock(client:{query:(sql:string,values?:any[])=>Promise<any>},login:string):Promise<string>;

/** Existing caller-owned read snapshot; the callback must throw on a hold. */
export function withP6DayEpochReadSnapshot<T>(
 client:{query:(sql:string,values?:any[])=>Promise<any>},
 kind:"packet"|"index"|"review"|"full",read:()=>Promise<T>,hold:(reason:string)=>never
):Promise<T>;

export function withP6PooledReadSnapshot<C extends {query:(sql:string,values?:any[])=>Promise<any>;release:(destroy?:boolean)=>void},T>(
 pool:{connect:()=>Promise<C>},kind:"packet"|"index"|"review"|"full",read:(client:C)=>Promise<T>,hold:(reason:string)=>never
):Promise<T>;
