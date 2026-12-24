// Bound anonymous schedule input before reading; refuse symlinks and special files.
import {constants,openSync,fstatSync,readSync,closeSync} from 'node:fs';
export const MAX_SCHEDULE_CAPTURE_BYTES=2048;
export function readScheduleCaptureInput(path){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=fstatSync(fd);
  if(!st.isFile()||st.size>MAX_SCHEDULE_CAPTURE_BYTES)
   throw Error('Schedule input refused: nonregular or oversized file');
  const bytes=Buffer.alloc(MAX_SCHEDULE_CAPTURE_BYTES+1);
  let used=0;
  while(used<bytes.length){
   const count=readSync(fd,bytes,used,bytes.length-used,null);
   if(count===0)break;
   used+=count;
  }
  if(used>MAX_SCHEDULE_CAPTURE_BYTES)throw Error('Schedule input exceeds 2048 bytes');
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)))}
  catch{throw Error('Schedule input is not valid UTF-8 JSON')}
 }finally{closeSync(fd)}
}
