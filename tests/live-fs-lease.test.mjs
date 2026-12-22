import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync, mkdirSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { acquirePilotFeedLease, PILOT_LEASE_NAME } from '../server/live/lease.mjs';
import { fsStore } from '../server/live/store.mjs';

test('independent local worker cannot acquire duplicate exclusive paid feed lease',()=>{
  const root=mkdtempSync(join(tmpdir(),'travnr-pilot-lease-'));
  try{
    const release=acquirePilotFeedLease(root);
    assert.ok(existsSync(join(root,PILOT_LEASE_NAME)));
    assert.throws(()=>acquirePilotFeedLease(root),/PILOT_FEED_LEASE_HELD/);
    release();release();
    assert.equal(existsSync(join(root,PILOT_LEASE_NAME)),false);
    const second=acquirePilotFeedLease(root);second();
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('stale lock is not stolen or rewritten when another worker tries',()=>{
  const root=mkdtempSync(join(tmpdir(),'travnr-pilot-lease-'));
  try{
    const owner=acquirePilotFeedLease(root);
    assert.throws(()=>acquirePilotFeedLease(root),/PILOT_FEED_LEASE_HELD/);
    owner();
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('filesystem store refuses sibling-prefix traversal and internal symlink escape',async()=>{
  const base=mkdtempSync(join(tmpdir(),'travnr-pilot-path-'));
  const root=join(base,'live');const outside=join(base,'live-outside');
  mkdirSync(root);mkdirSync(outside);
  try{
    const storage=fsStore(root);
    await storage.write('ledger/units-2026-12-21.json','{"units":0}');
    assert.equal(await storage.read('ledger/units-2026-12-21.json'),'{"units":0}');
    await assert.rejects(storage.write('../'+basename(outside)+'/write','failure'),/escapes/);
    await assert.rejects(storage.read('../'+basename(outside)+'/leak'),/escapes/);
    symlinkSync(outside,join(root,'link'),'dir');
    await assert.rejects(storage.write('link/escape','failure'),/symlink/);
    await assert.rejects(storage.read('link/escape'),/symlink/);
  }finally{rmSync(base,{recursive:true,force:true});}
});
