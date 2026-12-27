// Shared writer/reader capacity contract for the local research journal.
export const MAX_PRIVATE_JOURNAL_BYTES=2*1024*1024;
export function assertPrivateJournalAppendCapacity(size,bytes){
 if(!Number.isSafeInteger(size)||size<0||!Number.isSafeInteger(bytes)||bytes<=0||
    size>MAX_PRIVATE_JOURNAL_BYTES||bytes>MAX_PRIVATE_JOURNAL_BYTES-size)
  throw Error('PRIVATE_JOURNAL_CAPACITY_HOLD: preserve existing journal; archive only under reviewed custody before further capture');
}
