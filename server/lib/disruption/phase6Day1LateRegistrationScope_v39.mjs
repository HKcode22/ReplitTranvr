// main carried a one-off exception that let one past cycle's first day register
// late, with that cycle's dates written into the code. UV022 does not carry it:
// this gate issues no scope, so every caller takes its normal, on-time path.
// Callers keep their optional parameter so their logic stays identical to main.
const refuse=()=>{throw new Error("HOLD_UV022_LATE_REGISTRATION_EXCEPTION_NOT_CARRIED");};
export function isVerifiedP6Day1LateScope(){return false;}
export function readVerifiedP6Day1Projection(){return refuse();}
export function verifyP6Day1LateRegistrationScope(){return refuse();}
export function verifyP6Day1CommittedLateScope(){return refuse();}
