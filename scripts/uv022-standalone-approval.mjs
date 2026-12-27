// The reviewed approval for T-6h and T-90m records made without a T-24h
// observation. Enrollment, PRE and the later-records job all read it here, so
// they cannot disagree about which approval is in force.
export function nativeStandaloneLaterProtocol(e){
 const flag=e?.P5_CD_GH_STANDALONE_LATER_APPROVED;
 const pin=e?.P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256;
 // A disabled optional peer can carry an obsolete pin. Ignore it:
 // it never grants standalone authority and cannot hold valid separately
 // reviewed paired or base PRE. Only an explicitly ARMED standalone
 // option with missing/wrong pin is an actual scope-integrity violation.
 if(flag===undefined||flag===""||flag==="0")return null;
 if(flag!=="1"||typeof pin!=="string"||!/^[0-9a-f]{64}$/.test(pin))throw Error("UV022_BRANCH_PRE_STANDALONE_SCOPE");
 return pin;
}
