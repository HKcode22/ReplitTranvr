/**
 * Reads flights out of an itinerary email's text.
 *
 * Built for the emails a Travelport agency sends travelers: ViewTrip
 * itineraries (sent from Smartpoint), Smartpoint trip quotes and itineraries
 * pasted into the agent's own email, including Sabre-style terminal rows, which use the classic terminal segment
 * lines ("1 UA 1234 Y 20DEC EWRORD HK1 0700 0845"), and e-ticket receipts.
 * It doesn't depend on one exact layout: it looks for a flight (airline code
 * and number), then its date, departure and arrival airports and times near
 * it. Anything it can't read is left out and noted, never guessed.
 */
const MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const MONTH_RE = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const pad = (n) => String(n).padStart(2, "0");
function isoDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31)
        return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1)
        return null;
    return `${y}-${pad(m)}-${pad(d)}`;
}
/** Picks the year for a date given without one: the first on or after (reference - 7 days). */
export function inferYear(m, d, reference) {
    const ref = reference.getTime() - 7 * 86_400_000;
    const y0 = new Date(ref).getUTCFullYear();
    for (const y of [y0, y0 + 1]) {
        const iso = isoDate(y, m, d);
        if (iso && Date.parse(`${iso}T23:59:59Z`) >= ref)
            return iso;
    }
    return null;
}
function fullYear(y) {
    const n = Number(y);
    return y.length === 2 ? 2000 + n : n;
}
/** Finds the first date in a piece of text. */
export function findDate(text, reference) {
    const candidates = [];
    const push = (re, f) => {
        const m = re.exec(text);
        if (m)
            candidates.push({ date: f(m), index: m.index });
    };
    // 20 December 2026 / Sun 20 Dec 2026 / 20 Dec
    push(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}\\.?,?(?:\\s+(\\d{4}))?\\b`, "i"), (m) => m[3] ? isoDate(Number(m[3]), MONTHS[m[2].slice(0, 3).toLowerCase()], Number(m[1])) : inferYear(MONTHS[m[2].slice(0, 3).toLowerCase()], Number(m[1]), reference));
    // December 20, 2026 / Dec 20 2026 / Dec 20
    push(new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b,?(?:\\s+(\\d{4}))?`, "i"), (m) => m[3] ? isoDate(Number(m[3]), MONTHS[m[1].slice(0, 3).toLowerCase()], Number(m[2])) : inferYear(MONTHS[m[1].slice(0, 3).toLowerCase()], Number(m[2]), reference));
    // 20DEC26 / 20DEC (terminal style, upper case)
    push(/\b(\d{1,2})(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)(\d{2})?\b/, (m) => m[3] ? isoDate(fullYear(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1])) : inferYear(MONTHS[m[2].toLowerCase()], Number(m[1]), reference));
    // 2026-12-20
    push(/\b(\d{4})-(\d{2})-(\d{2})\b/, (m) => isoDate(Number(m[1]), Number(m[2]), Number(m[3])));
    // 12/20/2026 (US order, as US agencies send)
    push(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/, (m) => isoDate(fullYear(m[3]), Number(m[1]), Number(m[2])));
    const ok = candidates.filter((c) => c.date !== null);
    ok.sort((a, b) => a.index - b.index);
    return ok[0] ?? null;
}
/** "7:05 PM", "19:05", "7:05p" -> "19:05". */
function clockTime(h, mi, ap) {
    let hour = Number(h);
    const min = Number(mi);
    if (min > 59)
        return null;
    const a = (ap ?? "").replace(/\./g, "").toLowerCase();
    if (a.startsWith("p") && hour < 12)
        hour += 12;
    if (a.startsWith("a") && hour === 12)
        hour = 0;
    if (hour > 23)
        return null;
    return `${pad(hour)}:${pad(min)}`;
}
const TIME_RE = /\b(\d{1,2}):(\d{2})\s*([AaPp]\.?\s?[Mm]\.?|[AaPp]\b)?/;
function findTime(text) {
    const m = TIME_RE.exec(text);
    if (!m)
        return null;
    const t = clockTime(m[1], m[2], m[3]);
    return t ? { time: t, index: m.index } : null;
}
/** Terminal times: "0700", "700A", "1245P", "1200N" (noon), "1200M" (midnight). */
function gdsTime(s) {
    const m = /^(\d{1,2})(\d{2})([APNM])?$/.exec(s);
    if (!m)
        return null;
    let h = Number(m[1]);
    const mi = Number(m[2]);
    const ap = m[3];
    if (ap === "P" && h < 12)
        h += 12;
    if (ap === "A" && h === 12)
        h = 0;
    if (ap === "M")
        h = 0;
    if (ap === "N")
        h = 12;
    if (h > 23 || mi > 59)
        return null;
    return `${pad(h)}:${pad(mi)}`;
}
const CANCEL_CODES = new Set(["HX", "UN", "UC", "NO", "XX", "XK", "XL", "NN0", "DL"]);
const WAIT_CODES = new Set(["HL", "LL", "HN", "PN", "US"]);
function statusFromCode(code) {
    if (CANCEL_CODES.has(code))
        return "cancelled";
    if (WAIT_CODES.has(code))
        return "waitlisted";
    if (["HK", "KK", "TK", "RR", "HS", "KL", "SS", "GK", "TL"].includes(code))
        return "confirmed";
    return "unknown";
}
function statusFromWords(text) {
    if (/\bcancel+ed\b|\bcancellation\b|\bunable\b.*\boperate/i.test(text))
        return "cancelled";
    if (/\bwait\s?-?list/i.test(text))
        return "waitlisted";
    if (/\bconfirmed\b|\bticketed\b/i.test(text))
        return "confirmed";
    return "unknown";
}
// " 1 UA 1234 Y 20DEC EWRORD HK1 0700 0845 O* SA"
// " 1 UA1234Y 20DEC EWRORD HK1   700A  845A  SA"   (Apollo)
// "  1 UA 1234Y 20DEC SA EWRORD HK1  700A  845A"    (Worldspan)
const GDS_LINE = /^\s*(\d{1,2})\.?\s+([A-Z0-9]{2})\s{0,2}(\d{1,4})\s?([A-Z])?\s+(\d{1,2}[A-Z]{3}(?:\d{2})?)\s+(?:(?:MO|TU|WE|TH|FR|SA|SU|[MTWQFJS])\s+)?([A-Z]{3})\s?([A-Z]{3})\*?\s+([A-Z]{2})(\d{1,2})\s+(\d{3,4}[APNM]?)\s+(\d{3,4}[APNM]?)/;
function gdsSegments(lines, reference) {
    const out = [];
    for (const line of lines) {
        const m = GDS_LINE.exec(line);
        if (!m)
            continue;
        const [, , carrier, num, , dateTok, o, d, code, , dep, arr] = m;
        const found = findDate(dateTok, reference);
        if (!found)
            continue;
        out.push({
            carrierIata: carrier,
            flightNumber: `${carrier}${Number(num)}`,
            departureDate: found.date,
            departureTime: gdsTime(dep),
            arrivalTime: gdsTime(arr),
            originIata: o,
            destinationIata: d,
            status: statusFromCode(code),
        });
    }
    return out;
}
// Flight headings in prose itineraries.
const ANCHORS = [
    // "American Airlines (AA) #1234", "Flight - American Airlines (AA) - 1234", "United (UA) Flight 520"
    /\(([A-Z0-9]{2})\)\s*(?:[-#:]|Flight|Flt\.?|No\.?|Number)?\s*(?:[-#:]|Flight|Flt\.?|No\.?|Number)?\s*#?\s*(\d{1,4})\b/g,
    // "Flight: UA 1234", "Flight UA1234", "Flight # DL 45", "Flight No. B6 623"
    /\b(?:Flight|Flt)\.?\s*(?:No\.?|Number|#)?\s*[:#]?\s*([A-Z][A-Z0-9]|[0-9][A-Z])\s?-?\s?(\d{1,4})\b/g,
];
// Airline names some itineraries print without the two-letter code.
const AIRLINE_NAMES = [
    ["American Airlines", "AA"], ["American", "AA"], ["Delta Air Lines", "DL"], ["Delta", "DL"],
    ["United Airlines", "UA"], ["United", "UA"], ["Southwest Airlines", "WN"], ["Southwest", "WN"],
    ["Alaska Airlines", "AS"], ["JetBlue Airways", "B6"], ["JetBlue", "B6"], ["Spirit Airlines", "NK"],
    ["Frontier Airlines", "F9"], ["Hawaiian Airlines", "HA"], ["Allegiant Air", "G4"], ["Sun Country Airlines", "SY"],
    ["Air Canada", "AC"], ["WestJet", "WS"], ["British Airways", "BA"], ["Virgin Atlantic", "VS"],
    ["Lufthansa", "LH"], ["Air France", "AF"], ["KLM Royal Dutch Airlines", "KL"], ["KLM", "KL"],
    ["Iberia", "IB"], ["Aer Lingus", "EI"], ["Swiss International Air Lines", "LX"], ["Turkish Airlines", "TK"],
    ["Emirates", "EK"], ["Qatar Airways", "QR"], ["Etihad Airways", "EY"], ["Saudia", "SV"],
    ["EgyptAir", "MS"], ["Ethiopian Airlines", "ET"], ["Aeromexico", "AM"], ["Copa Airlines", "CM"],
    ["Avianca", "AV"], ["LATAM Airlines", "LA"], ["Japan Airlines", "JL"], ["All Nippon Airways", "NH"],
    ["Korean Air", "KE"], ["Cathay Pacific", "CX"], ["Singapore Airlines", "SQ"], ["Qantas", "QF"],
    ["Air India", "AI"], ["ITA Airways", "AZ"], ["TAP Air Portugal", "TP"], ["Icelandair", "FI"],
];
const AIRLINE_RE = new RegExp(`\\b(${AIRLINE_NAMES.map(([n]) => n.replace(/ /g, "\\s+")).join("|")})\\s+(?:Flight\\s*|Flt\\.?\\s*)?(?:No\\.?\\s*|#\\s*)?(\\d{1,4})\\b`, "gi");
function airlineCode(name) {
    const n = name.replace(/\s+/g, " ").toLowerCase();
    return AIRLINE_NAMES.find(([a]) => a.toLowerCase() === n)?.[1] ?? null;
}
function findAnchors(text) {
    const found = [];
    for (const re of ANCHORS) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
            if (/^\d+$/.test(m[1]))
                continue;
            found.push({ index: m.index, carrier: m[1], number: String(Number(m[2])) });
        }
    }
    AIRLINE_RE.lastIndex = 0;
    let n;
    while ((n = AIRLINE_RE.exec(text))) {
        const code = airlineCode(n[1]);
        if (code)
            found.push({ index: n.index, carrier: code, number: String(Number(n[2])) });
    }
    found.sort((a, b) => a.index - b.index);
    // Two patterns can hit the same heading; keep the first.
    return found.filter((a, i) => i === 0 || !(found[i - 1].carrier === a.carrier && found[i - 1].number === a.number && a.index - found[i - 1].index < 40));
}
const CODE_IN_PARENS = /\(([A-Z]{3})\)/;
const LABEL_DEP = [/\bDepart(?:s|ure|ing)?\b\s*:?/i, /\b(?:Leaves?|Leaving|From)\b\s*:?/i];
const LABEL_ARR = [/\bArriv(?:e|es|al|ing)\b\s*:?/i, /\bTo\b\s*:?/];
function firstLabel(text, labels) {
    for (const re of labels) {
        const m = re.exec(text);
        if (m)
            return m;
    }
    return null;
}
function codeIn(text) {
    const p = CODE_IN_PARENS.exec(text);
    if (p)
        return p[1];
    // "Departs EWR 7:00 AM": a bare code right after the label.
    const b = /^\s*:?\s*(?:\d{1,2}:\d{2}\s*(?:[AaPp]\.?[Mm]\.?)?\s*[—–-]?\s*)?([A-Z]{3})\b/.exec(text);
    return b ? b[1] : null;
}
/** Where a flight's own lines end: after its arrival line, or after its second time. */
function coreEnd(block) {
    const lineEnd = (at) => {
        const n = block.indexOf("\n", at);
        return n < 0 ? block.length : n;
    };
    const dm = firstLabel(block, LABEL_DEP);
    if (dm) {
        const after = dm.index + dm[0].length;
        const am = firstLabel(block.slice(after), LABEL_ARR);
        if (am) {
            const arrAt = after + am.index + am[0].length;
            // The arrival time and airport can wrap onto the next line.
            const first = lineEnd(arrAt);
            return /\d{1,2}:\d{2}/.test(block.slice(arrAt, first)) && CODE_IN_PARENS.test(block.slice(arrAt, first)) ? first : lineEnd(first + 1);
        }
    }
    const times = [...block.matchAll(/\b\d{1,2}:\d{2}/g)];
    if (times.length >= 2)
        return lineEnd(times[1].index);
    return Math.min(block.length, 400);
}
function proseSegments(text, reference) {
    const anchors = findAnchors(text);
    const out = [];
    for (let i = 0; i < anchors.length; i += 1) {
        const a = anchors[i];
        const end = Math.min(i + 1 < anchors.length ? anchors[i + 1].index : text.length, a.index + 1500);
        const block = text.slice(a.index, end);
        // The flight's own lines end with its arrival; a date after that belongs
        // to the next flight's day heading.
        const core = block.slice(0, coreEnd(block));
        // The date can sit in those lines or on a day heading just above them.
        let date = findDate(core, reference)?.date ?? null;
        if (!date) {
            const before = text.slice(Math.max(0, a.index - 300), a.index);
            const lines = before.split("\n").reverse();
            for (const l of lines) {
                const f = findDate(l, reference);
                if (f) {
                    date = f.date;
                    break;
                }
            }
        }
        if (!date)
            continue;
        let origin = null;
        let destination = null;
        let dep = null;
        let arr = null;
        const dm = firstLabel(block, LABEL_DEP);
        const am = dm ? firstLabel(block.slice(dm.index + dm[0].length), LABEL_ARR) : null;
        if (dm && am) {
            const depStart = dm.index + dm[0].length;
            const arrStart = depStart + am.index;
            const depText = block.slice(depStart, arrStart);
            const arrText = block.slice(arrStart + am[0].length, arrStart + am[0].length + 200);
            origin = codeIn(depText);
            destination = codeIn(arrText);
            dep = findTime(depText)?.time ?? null;
            arr = findTime(arrText)?.time ?? null;
        }
        if (!origin || !destination) {
            // "EWR - ORD", "EWR to ORD" or the first two codes in parentheses.
            const route = /\b([A-Z]{3})\s*(?:-|–|to|→|->)\s*([A-Z]{3})\b/.exec(block);
            const codes = [...block.matchAll(/\(([A-Z]{3})\)/g)].map((m) => m[1]);
            if (codes.length >= 2) {
                origin = origin ?? codes[0];
                destination = destination ?? codes[1];
            }
            else if (route) {
                origin = origin ?? route[1];
                destination = destination ?? route[2];
            }
        }
        if (!dep) {
            const t1 = findTime(block);
            if (t1) {
                dep = t1.time;
                arr = arr ?? findTime(block.slice(t1.index + 4))?.time ?? null;
            }
        }
        // The status line for this flight, if the block has one.
        const statusLines = [...block.matchAll(/Status\s*:?\s*([^\n]{0,60})/gi)].map((m) => m[1]);
        const status = statusLines.map(statusFromWords).find((st) => st !== "unknown") ?? statusFromWords(core);
        out.push({
            carrierIata: a.carrier,
            flightNumber: `${a.carrier}${a.number}`,
            departureDate: date,
            departureTime: dep,
            arrivalTime: arr,
            originIata: origin,
            destinationIata: destination,
            status,
        });
    }
    return out;
}
// One flight per table row: "Mon 21 Dec | UA 1234 | Newark (EWR) | Chicago (ORD) | 7:00 AM | 8:45 AM".
const ROW_FLIGHT = /(?:^|[\s|])([A-Z][A-Z0-9]|[0-9][A-Z])\s?(\d{1,4})(?=[\s|]|$)/;
function rowSegments(lines, reference) {
    const out = [];
    let lastDate = null;
    for (const line of lines) {
        const own = findDate(line, reference);
        const codes = [...line.matchAll(/\(([A-Z]{3})\)/g)].map((m) => m[1]);
        const route = /\b([A-Z]{3})\s*(?:-|–|→|->|\bto\b)\s*([A-Z]{3})\b/.exec(line);
        const flight = ROW_FLIGHT.exec(line.replace(/\b\d{1,2}:\d{2}\b/g, " "));
        const airports = codes.length >= 2 ? [codes[0], codes[1]] : route ? [route[1], route[2]] : null;
        const date = own?.date ?? lastDate;
        if (own)
            lastDate = own.date;
        if (!flight || !airports || !date || /^\d+$/.test(flight[1]))
            continue;
        const times = [...line.matchAll(new RegExp(TIME_RE.source, "g"))].map((m) => clockTime(m[1], m[2], m[3])).filter(Boolean);
        out.push({
            carrierIata: flight[1],
            flightNumber: `${flight[1]}${Number(flight[2])}`,
            departureDate: date,
            departureTime: times[0] ?? null,
            arrivalTime: times[1] ?? null,
            originIata: airports[0],
            destinationIata: airports[1],
            status: statusFromWords(line),
        });
    }
    return out;
}
function completeness(s) {
    return [s.departureTime, s.arrivalTime, s.originIata, s.destinationIata].filter(Boolean).length + (s.status !== "unknown" ? 1 : 0);
}
/** One segment per flight and date; the fuller copy wins, a cancelled status sticks. */
function mergeSegments(list) {
    const conflicts=new Set();
    const candidates=new Map();
    const fields=['originIata','destinationIata','departureTime','arrivalTime'];
    for(const row of list){
        const key=row.flightNumber+'|'+row.departureDate;
        const prior=candidates.get(key)??[];
        for(const other of prior){
            const routesKnown=row.originIata&&row.destinationIata&&other.originIata&&other.destinationIata;
            if((routesKnown&&(row.originIata!==other.originIata||row.destinationIata!==other.destinationIata))||
                (fields.every(k=>row[k]&&other[k])&&fields.some(k=>row[k]!==other[k])))conflicts.add(key);
        }
        prior.push(row);candidates.set(key,prior);
    }
    const byKey = new Map();
    for (const s of list) {
        const key = `${s.flightNumber}|${s.departureDate}`;
        const prev = byKey.get(key);
        if (!prev) {
            byKey.set(key, { ...s });
            continue;
        }
        const better = completeness(s) > completeness(prev) ? { ...s } : { ...prev };
        better.departureTime = better.departureTime ?? prev.departureTime ?? s.departureTime;
        better.arrivalTime = better.arrivalTime ?? prev.arrivalTime ?? s.arrivalTime;
        better.originIata = better.originIata ?? prev.originIata ?? s.originIata;
        better.destinationIata = better.destinationIata ?? prev.destinationIata ?? s.destinationIata;
        if (prev.status === "cancelled" || s.status === "cancelled")
            better.status = "cancelled";
        else if (better.status === "unknown")
            better.status = prev.status !== "unknown" ? prev.status : s.status;
        byKey.set(key, better);
    }
    return {segments:[...byKey.entries()].filter(([key])=>!conflicts.has(key)).map(([,v])=>v).sort((a,b)=>`${a.departureDate} ${a.departureTime ?? ""}`.localeCompare(`${b.departureDate} ${b.departureTime ?? ""}`)),conflictingSegmentCount:conflicts.size};
}
const LOCATOR_LABELS = [
    /\b(?:Agency\s+)?Record\s+Locator\b|\bReservation\s+(?:ID|Code|Number|No\.?|Locator)\b|\bBooking\s+(?:Reference|Ref\.?|Code|Number|Locator|ID)\b|\bTrip\s+(?:Locator|ID)\b|\b(?:Galileo|Apollo|Worldspan|Travelport|Sabre)\s+(?:Ref(?:erence)?|Record|Locator|PNR)\b|\bPNR\b/gi,
    /\bConfirmation\s+(?:Code|Number|No\.?|#)/gi,
];
function locatorAfter(text, at) {
    const m = /^\s*(?:No\.?|Number|#)?\s*[:#-]?\s*([A-Z0-9]{6})\b/.exec(text.slice(at, at + 40));
    if (!m || /^\d+$/.test(m[1]))
        return null;
    return m[1];
}
/** Gather distinct candidates at the highest available label precedence; never select by position. */
function recordLocatorCandidates(text, subject) {
    for (const [i, re] of LOCATOR_LABELS.entries()) {
        const candidates=new Set();
        for (const src of [subject, text]) {
            re.lastIndex = 0;
            let m;
            while ((m = re.exec(src))) {
                if (i === 1) {
                    // "American Airlines Confirmation Number" is the airline's code.
                    const lineStart = src.lastIndexOf("\n", m.index) + 1;
                    const lead = src.slice(lineStart, m.index);
                    if (/\b(?:airlines?|airways|air|lines)\b|\([A-Z0-9]{2}\)/i.test(lead))
                        continue;
                }
                const loc = locatorAfter(src, m.index + m[0].length);
                if (loc)candidates.add(loc);
            }
        }
        if(candidates.size)return [...candidates];
    }
    return [];
}
export function findRecordLocator(text,subject){
    const candidates=recordLocatorCandidates(text,subject);
    return candidates.length===1?candidates[0]:null;
}
const NAME_TITLES = "MR|MRS|MS|MISS|MSTR|DR|MX";
function cleanName(raw) {
    const s = raw.replace(new RegExp(`\\s+(?:${NAME_TITLES})\\.?$`, "i"), "").replace(/\s+/g, " ").trim();
    const slash = /^([A-Za-z' -]{2,})\/([A-Za-z' -]{2,})$/.exec(s);
    const titled = (w) => w.toLowerCase().replace(/(^|[\s'-])\w/g, (c) => c.toUpperCase());
    if (slash) {
        const first = slash[2].trim().replace(new RegExp(`\\s+(?:${NAME_TITLES})$`, "i"), "");
        return `${titled(first)} ${titled(slash[1].trim())}`;
    }
    if (/^[A-Za-z][A-Za-z' .-]{2,60}$/.test(s) && s.split(" ").length >= 2 && s.split(" ").length <= 5)
        return /[a-z]/.test(s) ? s : titled(s);
    return null;
}
/** Traveler names, from passenger lines, terminal name lines (1.1SMITH/JANE MS) or status tables. */
export function findPassengers(text) {
    const out = new Set();
    const add = (raw) => {
        const n = cleanName(raw);
        if (n && !/\b(?:airlines?|airport|terminal|confirmed|status|ticket|passengers?|travell?ers?)\b/i.test(n))
            out.add(n);
    };
    for (const m of text.matchAll(/\b\d\.\d\s*([A-Z][A-Z' -]+\/[A-Z][A-Z' ]+?)(?=\s+\d\.\d|\s*$|\s{2,}|\n)/gm))
        add(m[1]);
    for (const m of text.matchAll(/\b(?:Passenger|Traveler|Traveller|Guest)s?(?:\s+Name)?s?\s*:\s*([^\n]+)/gi)) {
        for (const piece of m[1].split(/\s*(?:,|;|\band\b|\s{2,}|\|)\s*/))
            if (piece)
                add(piece);
    }
    // "SAMPLE/CHRIS MR": a slash name with a title is a passenger anywhere.
    for (const m of text.matchAll(new RegExp(`\\b([A-Z][A-Z'-]+\\/[A-Z][A-Z' ]*?)\\s+(?:${NAME_TITLES})\\b`, "g")))
        add(m[1]);
    // Status tables: "Confirmed  SMITH/JANE MS  0161234567890"
    for (const m of text.matchAll(/\b(?:Confirmed|Waitlisted|Ticketed)\s*\|?\s+([A-Z][A-Z' -]+\/[A-Z][A-Z' ]+?)(?=\s{2,}|\s*\||\s+\d|\s*$)/gm))
        add(m[1]);
    return [...out];
}
/** Reads an itinerary email's text. `reference` is the email's date, used for dates given without a year. */
export function parseItinerary(text, subject, reference) {
    const notes = [];
    const lines = text.split("\n");
    const {segments,conflictingSegmentCount} = mergeSegments([...gdsSegments(lines, reference), ...proseSegments(text, reference), ...rowSegments(lines, reference)]);
    if(conflictingSegmentCount)notes.push('ambiguous flight segment route or schedule');
    const incomplete = segments.filter((s) => !s.originIata || !s.destinationIata);
    if (incomplete.length)
        notes.push(`${incomplete.length} flight(s) without both airports`);
    const all = `${subject}\n${text}`;
    const isTicket = /\b(?:e-?ticket|electronic\s+ticket)\s+(?:receipt|itinerary\s+receipt)\b|\bticket\s+receipt\b/i.test(all);
    const cancelWords = /\b(?:cancel+ation|cancel+ed|cancel+ed\s+(?:itinerary|reservation|booking|trip))\b/i.test(subject) ||
        /\b(?:reservation|booking|itinerary|trip)\s+(?:has\s+been\s+|was\s+|is\s+)?cancel+ed\b/i.test(text);
    const live = segments.filter((s) => s.status !== "cancelled");
    let kind = isTicket ? "ticket" : "itinerary";
    if (cancelWords && live.length === 0)
        kind = "cancellation";
    const linkOnly = segments.length === 0 && /viewtrip/i.test(all);
    if (linkOnly)
        notes.push("only a ViewTrip link, no flights in the email");
    const locators=recordLocatorCandidates(text,subject);
    if(locators.length>1)notes.push('ambiguous booking locator');
    return {
        recordLocator:locators.length===1?locators[0]:null,
        conflictingRecordLocatorCount:locators.length>1?locators.length:0,
        segments,
        conflictingSegmentCount,
        passengers: findPassengers(text),
        kind,
        linkOnly,
        notes,
    };
}
