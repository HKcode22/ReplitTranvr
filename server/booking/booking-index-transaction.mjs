import {openSync,closeSync,unlinkSync,writeFileSync,fsyncSync,renameSync,mkdirSync,constants} from 'node:fs';
import {dirname} from 'node:path';
import {randomBytes} from 'node:crypto';
// No automatic stale-lock removal: another writer may still own the transaction.
export function withBookingIndexWrite(path,fn){
 const dir=dirname(path);mkdirSync(dir,{recursive:true,mode:0o700});
 const lock=path+'.lock';let fd;
 try{fd=openSync(lock,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600)}
 catch(e){if(e.code==='EEXIST')throw Error('BOOKING_INDEX_BUSY: another write or retained lock exists');throw e}
 try{return fn()}finally{try{closeSync(fd)}finally{unlinkSync(lock)}}
}
export function replaceBookingIndex(path,data){
 const tmp=path+'.'+randomBytes(12).toString('hex')+'.part';let fd,created=false,renamed=false;
 try{
  fd=openSync(tmp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);created=true;
  writeFileSync(fd,data);fsyncSync(fd);closeSync(fd);fd=undefined;
  renameSync(tmp,path);renamed=true;
  const dirFd=openSync(dirname(path),constants.O_RDONLY|constants.O_DIRECTORY);
  try{fsyncSync(dirFd)}finally{closeSync(dirFd)}
 }finally{
  if(fd!==undefined)closeSync(fd);
  if(created&&!renamed)unlinkSync(tmp);
 }
}
