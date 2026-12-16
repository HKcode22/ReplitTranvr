// Exact protected legacy receipt-to-storage bridge. The existing owner
// authenticates signed source evidence; UV022 validates canonical bytes.
import type {Pool} from "pg";
export type ProtectedReviewedSettlementInput={
 writer:Pick<Pool,"connect">;reader:Pick<Pool,"connect">;contract:unknown;
 candidate:{bytes:string;bundleSha256:string;packetId:string;rowCount:number;researchExpiryUtc:string;approvalSha256:string};
 authorityExpiresAtUtc:string;observedAtUtc:string;signal:AbortSignal;
};
export type ProtectedReviewedSettlementReceipt={reused:boolean;observedAtUtc:string;databaseWrites:number;insertAttempts:number;commitAcknowledged:boolean;independentlyReadBack:true};
export function persistProtectedConditionalSettlement(input:ProtectedReviewedSettlementInput):Promise<ProtectedReviewedSettlementReceipt>;
export function persistProtectedReviewedSettlement(input:ProtectedReviewedSettlementInput):Promise<ProtectedReviewedSettlementReceipt>;
