// Bounded, descriptor-based readback for evidence auditors. No path reopen.
import {constants,openSync,fstatSync,readSync,closeSync} from 'node:fs';
export function readBoundedAuditFile(path,limit,{privateOnly=false}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>8*1024*1024)throw Error('Invalid audit read limit');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const before=fstatSync(fd);
  if(!before.isFile()||before.size<1||before.size>limit||(privateOnly&&(before.mode&0o077)!==0))
   throw Error('Audit input refused: nonregular, empty, oversized or permissive file');
  const bytes=Buffer.alloc(before.size+1);let used=0;
  while(used<bytes.length){const n=readSync(fd,bytes,used,bytes.length-used,null);if(!n)break;used+=n}
  const after=fstatSync(fd);
  if(used!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||
    (privateOnly&&(after.mode&0o077)!==0))throw Error('Audit input changed during read');
  return bytes.subarray(0,used);
 }finally{closeSync(fd)}
}
export function decodeAuditUtf8(bytes){
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
 catch{throw Error('Audit input is not valid UTF-8')}
}
export function parseAuditJson(bytes){
 const s=decodeAuditUtf8(bytes);
 try{return JSON.parse(s)}catch{throw Error('Audit input is not valid JSON')}
}
export function noaaOriginalInventory(manifest){
 const products=manifest?.products;
 if(!Array.isArray(products)||products.length!==2||
    !products.every(p=>p&&typeof p==='object'&&!Array.isArray(p)&&['metar','taf'].includes(p.product))||
    new Set(products.map(p=>p.product)).size!==2)throw Error('NOAA audit requires exact METAR/TAF inventory');
 return products.filter(p=>p.status==='ORIGINAL_FETCHED_RESEARCH_ONLY').map(p=>{
  const filename=p.product+'.json';
  if(p.originalFile!==filename)throw Error('NOAA audit requires canonical original filename');
  return {product:p.product,filename};
 });
}
