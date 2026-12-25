// Shared bounded, read-only operator journal custody. No provider or customer action.
import {constants,openSync,fstatSync,readSync,closeSync} from 'node:fs';
import {MAX_PRIVATE_JOURNAL_BYTES} from '../server/ml/prospective-journal-policy.mjs';
export {MAX_PRIVATE_JOURNAL_BYTES};
// Compare both descriptor snapshots, including permissions and the original
// size; an append/truncate or metadata change during the read is a HOLD.
export function assertPrivateJournalSnapshot(before,after,used){
 if(!Number.isSafeInteger(used)||used!==before.size||after.size!==before.size||
    after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||
    !after.isFile()||(after.mode&0o077)!==0)
  throw Error('Private prospective journal changed during read');
}
export function readPrivateProspectiveJournal(path='pilot-private/prospective-observations.jsonl'){
 let fd;
 try{
  fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 }catch(e){if(e.code==='ENOENT')return Buffer.alloc(0);throw e}
 try{
  const st=fstatSync(fd);
  if(!st.isFile()||(st.mode&0o077)!==0||st.size>MAX_PRIVATE_JOURNAL_BYTES)
   throw Error('Private prospective journal refused: nonregular, permissive or oversized file');
  const bytes=Buffer.alloc(st.size+1);
  let used=0;
  while(used<bytes.length){
   const count=readSync(fd,bytes,used,bytes.length-used,null);
   if(count===0)break;
   used+=count;
  }
  if(used>MAX_PRIVATE_JOURNAL_BYTES)throw Error('Private prospective journal exceeds 2 MiB audit bound');
  assertPrivateJournalSnapshot(st,fstatSync(fd),used);
  return bytes.subarray(0,used);
 }finally{closeSync(fd)}
}
