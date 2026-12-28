import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer,request as httpRequest} from "node:http";
import {MARKETPLACES,marketplaceRequest} from "../server/collection/marketplace.mjs";
import {loadFidsFrame,createFidsTransport} from "../server/collection/fids.mjs";

function frame(){
 const filters={withLeg:true,withCancelled:false,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false};
 const bytes=Buffer.from(JSON.stringify({opportunityId:"q1",manifestSha256:"a".repeat(64),contractSha256:"b".repeat(64),airportIcao:"WSSS",
  fromLocal:"2026-10-31T08:00",toLocal:"2026-10-31T12:00",direction:"Departure",filters,dispatchStartMs:100,dispatchEndMs:200,timeoutMs:2000,maxBodyBytes:4096,maxRows:10}));
 return loadFidsFrame(bytes,createHash("sha256").update(bytes).digest("hex"));
}
async function sent(options){
 let captured;
 const server=createServer((req,res)=>res.end('{"departures":[]}'));
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{
  const f=frame();
  const t=createFidsTransport({frame:f,credential:"synthetic",now:()=>150,...options,
   requestImpl:(url,o,cb)=>{captured={url,headers:o.headers};return httpRequest("http://127.0.0.1:"+server.address().port+"/x",o,cb)},
   claimDispatchOnce:async c=>({...c,status:"DISPATCH_COMMITTED",databaseNowMs:150})});
  await t({opportunityId:"q1",attemptId:"a1",requestSha256:f.sha256,status:"RESERVED_COMMITTED"});
  return {...captured,frameUrl:f.url};
 }finally{await new Promise(resolve=>server.close(resolve))}
}

test("the default request is the RapidAPI request, unchanged",async()=>{
 const got=await sent({});
 assert.equal(got.url,got.frameUrl);
 assert.deepEqual(got.headers,{"x-rapidapi-host":"aerodatabox.p.rapidapi.com","x-rapidapi-key":"synthetic",accept:"application/json","accept-encoding":"identity"});
});
test("API.Market gets the same request at its gateway, with only its own header",async()=>{
 const got=await sent({marketplace:"apimarket"});
 assert.equal(got.url,got.frameUrl.replace("https://aerodatabox.p.rapidapi.com","https://prod.api.market/api/v1/aedbx/aerodatabox"));
 assert.deepEqual(got.headers,{"x-api-market-key":"synthetic",accept:"application/json","accept-encoding":"identity"});
});
test("the two keys are stored apart and an unknown gateway or address is refused",()=>{
 assert.notEqual(MARKETPLACES.rapidapi.secretName,MARKETPLACES.apimarket.secretName);
 assert.throws(()=>marketplaceRequest("other",frame().url,"k"),/UNKNOWN_MARKETPLACE/);
 assert.throws(()=>marketplaceRequest("__proto__",frame().url,"k"),/UNKNOWN_MARKETPLACE/);
 assert.throws(()=>marketplaceRequest("apimarket","https://example.test/flights","k"),/UNEXPECTED_FRAME_URL/);
 assert.throws(()=>createFidsTransport({frame:frame(),credential:"k",claimDispatchOnce:async c=>c,marketplace:"other"}),/INVALID_FIDS_TRANSPORT/);
});
