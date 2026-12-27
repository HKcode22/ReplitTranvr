// One local pilot live-feed worker per private directory, even across Node processes.
// Exclusively created lock is intentionally NOT auto-stolen after a crash.
// Does NOT coordinate another Replit filesystem, the UV022 worker or provider account.
import { mkdirSync, openSync, writeSync, closeSync, unlinkSync, fstatSync, lstatSync } from 'node:fs';
import { resolve, join } from 'node:path';

export const PILOT_LEASE_NAME = '.pilot-feed-exclusive.lock';

export function acquirePilotFeedLease(root) {
  const dir=resolve(root);
  const file=join(dir,PILOT_LEASE_NAME);
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(lstatSync(dir).isSymbolicLink()) throw Error('PILOT_FEED_LEASE_REFUSED: storage directory is symlink');
  if(!lstatSync(dir).isDirectory()) throw Error('PILOT_FEED_LEASE_REFUSED: private directory invalid');
  let fd;
  try {fd=openSync(file,'wx',0o600);}
  catch(e) {
    if(e.code==='EEXIST') throw Error('PILOT_FEED_LEASE_HELD: a pilot feed may already be active; never automatically remove a stale lock or run a second paid loop');
    throw e;
  }
  try {writeSync(fd,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()})+'\n');}
  catch(e){try{unlinkSync(file);}finally{closeSync(fd);}throw e;}
  const original=fstatSync(fd);let closed=false;
  return function release() {
    if(closed)return;
    closed=true;
    try {
      let present;
      try{present=lstatSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}
      if(present && present.ino===original.ino && present.dev===original.dev && !present.isSymbolicLink())
        unlinkSync(file);
    } finally {closeSync(fd);}
  };
}
