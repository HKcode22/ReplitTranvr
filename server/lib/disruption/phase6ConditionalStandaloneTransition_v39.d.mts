export type P6StandaloneActivation={firstRunDayIndex:number;effectiveUtc:string;previousPairedDailyPolicySha256:string};
export function readP6StandaloneActivation(policy:unknown):Readonly<P6StandaloneActivation>|undefined;
export function p6StandaloneSourceApproved(policy:unknown,source:unknown):boolean;
export function extendP6PairedConditionalDailyPolicy<T>(policy:T,standalone:string,activation:{firstRunDayIndex:number;effectiveUtc:string}):T;
