// The one place naming which airport-pair study design the planning libraries
// accept. Changing the study's airports for a later cycle means adding its
// reviewed pair file and changing these values here, nowhere else.
export const STUDY_DESIGN=Object.freeze({
 correctedPairSelectionSha256:"f5112a9ca432d9d3fede96a9805030d68e05ced5a19d029aa896805746c21592",
 originalPairProposalSha256:"3dbcc18dd44bdbb7e5323766a9a6bfacacc0bb2e38e3ccce9aff442611738763",
 frameSha256:"02ec6e78ba1fe3c2923d5a32cc7bd61ed6016a5ed4cfa13ce000a9f52db37c94",
 // Treatment seeds already spent; a new cycle must not reuse one.
 usedTreatmentSeeds:Object.freeze([
  "71c2e5b845c8fce696c5371e05c3b5f06a43e2378a4a308867eb9a0a5f4be1e0",
  "0490ed38116b3951b2cb5be213e3266938bcb5dbf18979b5aca4cf9d29b45a0d",
  "20a8aa4420d301673e7ff2fe472387578cf943772b5ada9e5208facd8984e182"
 ])
});
