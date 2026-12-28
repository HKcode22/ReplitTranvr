// The two places AeroDataBox is sold. RapidAPI is the default and is what every
// signed Cycle 2 request uses. API.Market is used only where a caller names it,
// with its own key, so neither key is ever sent to the other gateway.
const RAPIDAPI_HOST="aerodatabox.p.rapidapi.com";
export const RAPIDAPI_BASE="https://"+RAPIDAPI_HOST;
export const MARKETPLACES=Object.freeze({
 rapidapi:Object.freeze({base:RAPIDAPI_BASE,secretName:"AERODATABOX_API_KEY",
  headers:key=>({"x-rapidapi-host":RAPIDAPI_HOST,"x-rapidapi-key":key})}),
 apimarket:Object.freeze({base:"https://prod.api.market/api/v1/aedbx/aerodatabox",secretName:"AERODATABOX_API_MARKET_KEY",
  headers:key=>({"x-api-market-key":key})})
});
/** The same request at the named gateway: its URL and authentication headers. */
export function marketplaceRequest(name,frameUrl,key){
 const m=Object.hasOwn(MARKETPLACES,name)?MARKETPLACES[name]:null;
 if(!m)throw Error("UNKNOWN_MARKETPLACE");
 if(typeof frameUrl!=="string"||!frameUrl.startsWith(RAPIDAPI_BASE+"/"))throw Error("UNEXPECTED_FRAME_URL");
 return {url:m.base+frameUrl.slice(RAPIDAPI_BASE.length),headers:m.headers(key)};
}
