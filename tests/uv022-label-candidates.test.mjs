import test from "node:test";
import assert from "node:assert/strict";
import {labelCandidateCounts} from "../server/collection/packet.mjs";

test("label candidates are counted by reason and name no flight",()=>{
 assert.deepEqual(labelCandidateCounts([
  {packetId:"a",status:"OBSERVED_CONDITIONAL_TARGET_DRAFT"},
  {packetId:"b",status:"CANCELLATION_SEPARATE_OUTCOME"},
  {packetId:"c",status:"CANCELLATION_SEPARATE_OUTCOME"},
  {packetId:"d",status:"flight XX 123"}]),
  {OBSERVED_CONDITIONAL_TARGET_DRAFT:1,CANCELLATION_SEPARATE_OUTCOME:2,OTHER:1});
});
