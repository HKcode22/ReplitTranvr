/** Type boundary for the existing runtime-validated private publication API. */
export function readP6CurrentPostPublicationDay(client:any,trust:any,day:number):Promise<any>;
export function assertP6CurrentPostPublicationDay(current:any,trust:any,day:number):any;
export function inspectP6IndexedPostRequests(current:any,requestSha256:string):{hit:any;[key:string]:any};
export function verifyP6NativePostDelegation(trust:any,authority:any):any;
export function buildP6PostDayAppend(input:any):any;
export function readP6ExistingPostAtPath(input:{readerClient:any;trust:any;path:string}):Promise<any>;
