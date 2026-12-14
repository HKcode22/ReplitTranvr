/**
 * IANA time zone of each of the 361 US airports in the BTS on-time data the
 * disruption models were trained on (from ml/disruption-model/weather_fetch.py's
 * id map). Used to read a bare "14:30" departure time as local airport time.
 */
const BY_ZONE: Record<string, string> = {
  "America/Chicago": "ABI ABR ACT AEX ALO AMA ATW ATY AUS BHM BIS BJI BLV BMI BNA BPT BRD BRO BTR CID CLL CMI COU CRP CWA DAL DDC DEC DFW DHN DLH DSM DVL EAR EAU ECP EVV FAR FOD FSD FSM GCK GFK GGG GPT GRB GRI GRK GTR GUF HEZ HIB HOU HRL HSV HYS IAH ICT INL JAN JLN JMS LAW LBB LBF LBL LCH LFT LIT LNK LRD LSE MAF MCI MCW MDW MEI MEM MFE MGM MHK MKE MLI MLU MOB MOT MSN MSP MSY MWA OKC OMA ORD PAH PIA PIB PIR PNS RFD RHI RST SAT SGF SHV SJT SLN SPI SPS STC STL SUX SWO TUL TXK TYR VCT VPS XNA XWA",
  "America/New_York": "ABE ABY ACK ACY AGS ALB ATL AVL AVP BDL BGM BGR BOS BQK BTV BUF BWI CAE CAK CHA CHO CHS CKB CLE CLT CMH CRW CSG CVG DAB DAY DCA DJT ELM ERI EWN EWR EYW FAY FLL GNV GSO GSP HGR HHH HPN HTS HYA IAD IAG ILM ISP JAX JFK JST LBE LCK LEX LGA LNS LWB LYH MCO MDT MGW MHT MIA MLB MVY MYR OAJ ORF ORH PBG PBI PGD PHF PHL PIE PIT PQI PSM PVD PWM RDU RIC ROA ROC RSW SAV SCE SDF SFB SHD SRQ SWF SYR TLH TOL TPA TRI TTN TYS USA VRB",
  "America/Denver": "ABQ ASE BFF BIL BTM BZN CDC COD COS CPR CYS DEN DIK DRO EGE ELP FCA FMN GCC GJT GTF GUC HDN HLN HOB JAC LAR MSO MTJ PVU RAP RIW RKS ROW SAF SGU SHR SLC WYS",
  "America/Los_Angeles": "ACV BFL BIH BLI BUR CLD EKO EUG FAT GEG LAS LAX LGB LWS MFR MRY OAK ONT OTH PAE PDX PSC PSP RDD RDM RNO SAN SBA SBP SCK SEA SFO SJC SMF SMX SNA STS",
  "America/Detroit": "APN AZO CIU CMX DTW ESC FNT GRR LAN MBS MQT PLN TVC",
  "America/Anchorage": "ADQ AKN ANC BET BRW CDV DLG FAI SCC",
  "America/Phoenix": "AZA FLG PHX PRC TUS YUM",
  "America/Juneau": "GST JNU KTN PSG SIT WRG",
  "America/Boise": "BOI IDA PIH SUN TWF",
  "Pacific/Honolulu": "HNL ITO KOA LIH OGG",
  "America/Indiana/Indianapolis": "FWA IND LAF SBN",
  "America/Puerto_Rico": "BQN PSE SJU STT STX",
  "America/Nome": "OME OTZ",
  "Pacific/Pago_Pago": "PPG",
  "Pacific/Saipan": "SPN",
  "America/Adak": "ADK",
  "Pacific/Guam": "GUM",
  "America/Menominee": "IMT",
  "America/Yakutat": "YAK",
};

const ZONE = new Map<string, string>();
for (const [zone, codes] of Object.entries(BY_ZONE)) for (const c of codes.split(" ")) ZONE.set(c, zone);

/** IANA time zone for an airport (IATA code), or "" when unknown. */
export function airportTimeZone(iata: string): string {
  return ZONE.get((iata || "").trim().toUpperCase()) ?? "";
}

/** Minutes the zone is ahead of UTC at that instant (e.g. -300 for New York in winter). */
function offsetMinutes(zone: string, at: Date): number {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value);
  const asUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"), v("second"));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/**
 * The instant of a local wall-clock time ("2026-12-12", 14, 30) at an airport,
 * or null when the airport's zone is unknown. Clock-change gaps resolve to the
 * later offset.
 */
export function localToUtc(iata: string, date: string, hour: number, minute: number): Date | null {
  const zone = airportTimeZone(iata);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!zone || !m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], hour, minute);
  let t = wall - offsetMinutes(zone, new Date(wall)) * 60_000;
  t = wall - offsetMinutes(zone, new Date(t)) * 60_000; // second pass settles clock-change days
  return new Date(t);
}

/** Local hour (0-23) at an airport for an instant, or null when the zone is unknown. */
export function localHour(iata: string, at: Date): number | null {
  const zone = airportTimeZone(iata);
  if (!zone || !Number.isFinite(at.getTime())) return null;
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", hour: "2-digit" }).format(at));
}
