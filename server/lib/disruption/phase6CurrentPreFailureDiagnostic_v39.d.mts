/** Fixed redacted metadata only; classifications never authorize replay. */
export function classifyP6CurrentPreFailure(stage:unknown,error:unknown):{
 status:"HOLD_P6_CURRENT_PRIVATE_LATER_PRE_REDACTED_NO_REPLAY";
 stage:string;
 category:string;
 providerCalls:0;
 commitOutcomeInferred:false;
 replayAuthorized:false;
};
export function classifyP6CurrentPreTaskFailure(stage:unknown,error:unknown):string;
export function canContinueIndependentLaterPreLanes(report:unknown):boolean;
