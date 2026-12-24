// Shared bounded, read-only operator journal custody. No provider or customer action.
import {constants,openSync,fstatSync,readSync,closeSync} from 'node:fs';
export const MAX_PRIVATE_JOURNAL_BYTES=2*1024*1024;
export function readPrivateProspectiveJournal(path='pilot-private/prospective-observations.jsonl'){
 let fd;
 try{
  fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 }catch(e){if(e.code==='ENOENT')return Buffer.alloc(0);throw e}
 try{
  const st=fstatSync(fd);
  if(!st.isFile()||(st.mode&0o077)!==0||st.size>MAX_PRIVATE_JOURNAL_BYTES)
   throw Error('Private prospective journal refused: nonregular, permissive or oversized file');
  const bytes=Buffer.alloc(MAX_PRIVATE_JOURNAL_BYTES+1);
  let used=0;
  while(used<bytes.length){
   const count=readSync(fd,bytes,used,bytes.length-used,null);
   if(count===0)break;
   used+=count;
  }
  if(used>MAX_PRIVATE_JOURNAL_BYTES)throw Error('Private prospective journal exceeds 2 MiB audit bound');
  return bytes.subarray(0,used);
 }finally{closeSync(fd)}
}
