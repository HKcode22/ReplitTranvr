/**
 * A small, dependency-free email (MIME) reader for the itinerary import.
 *
 * It reads one raw message (as received over IMAP or saved as .eml) and
 * returns its headers, addresses, date, Message-ID and readable text. HTML
 * bodies are turned into plain text, and a forwarded message attached as a
 * file (message/rfc822) is read too, so a forwarded itinerary still counts.
 * Attachments other than that are listed by name only; nothing is saved.
 */
const CRLF2 = Buffer.from("\r\n\r\n");
const LF2 = Buffer.from("\n\n");
function splitHeaderBody(raw) {
    let i = raw.indexOf(CRLF2);
    let sep = 4;
    const j = raw.indexOf(LF2);
    if (i < 0 || (j >= 0 && j < i)) {
        i = j;
        sep = 2;
    }
    if (i < 0)
        return { head: raw.toString("latin1"), body: Buffer.alloc(0) };
    return { head: raw.subarray(0, i).toString("latin1"), body: raw.subarray(i + sep) };
}
function parseHeaderBlock(head) {
    const out = new Map();
    const lines = head.split(/\r?\n/);
    let current = null;
    const push = (line) => {
        const k = line.indexOf(":");
        if (k <= 0)
            return;
        const name = line.slice(0, k).trim().toLowerCase();
        const value = line.slice(k + 1).trim();
        const list = out.get(name) ?? [];
        list.push(value);
        out.set(name, list);
    };
    for (const line of lines) {
        if (/^[ \t]/.test(line) && current !== null)
            current += " " + line.trim();
        else {
            if (current !== null)
                push(current);
            current = line;
        }
    }
    if (current !== null)
        push(current);
    return out;
}
function decodeCharset(bytes, charset) {
    const cs = (charset ?? "utf-8").trim().toLowerCase().replace(/^"|"$/g, "");
    const name = cs === "us-ascii" || cs === "ascii" ? "utf-8" : cs;
    try {
        return new TextDecoder(name).decode(bytes);
    }
    catch {
        try {
            return new TextDecoder("windows-1252").decode(bytes);
        }
        catch {
            return bytes.toString("latin1");
        }
    }
}
function qpDecode(input) {
    const s = input.replace(/=\r?\n/g, "");
    const bytes = [];
    for (let i = 0; i < s.length; i += 1) {
        const c = s[i];
        if (c === "=" && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
            bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
            i += 2;
        }
        else {
            const code = s.charCodeAt(i);
            if (code < 256)
                bytes.push(code);
            else
                for (const b of Buffer.from(c, "utf8"))
                    bytes.push(b);
        }
    }
    return Buffer.from(bytes);
}
/** Decodes =?charset?B|Q?...?= words in a header value. */
export function decodeWords(value) {
    return value
        .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, "$1")
        .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_m, cs, enc, text) => {
        const charset = cs.split("*")[0];
        const bytes = enc.toUpperCase() === "B"
            ? Buffer.from(text, "base64")
            : qpDecode(text.replace(/_/g, " "));
        return decodeCharset(bytes, charset);
    });
}
function headerParams(value) {
    const parts = [];
    let cur = "";
    let quoted = false;
    for (const ch of value) {
        if (ch === '"')
            quoted = !quoted;
        if (ch === ";" && !quoted) {
            parts.push(cur);
            cur = "";
        }
        else
            cur += ch;
    }
    parts.push(cur);
    const params = {};
    for (const p of parts.slice(1)) {
        const k = p.indexOf("=");
        if (k < 0)
            continue;
        const name = p.slice(0, k).trim().toLowerCase().replace(/\*$/, "");
        let v = p.slice(k + 1).trim().replace(/^"|"$/g, "");
        if (/^[\w-]+''/.test(v)) {
            const [cs, , rest] = v.split("'");
            try {
                v = decodeCharset(Buffer.from(decodeURIComponent(rest).split("").map((c) => c.charCodeAt(0))), cs);
            }
            catch {
                /* keep as is */
            }
        }
        params[name] = v;
    }
    return { value: parts[0].trim().toLowerCase(), params };
}
/** Splits an address header into names and addresses. */
export function parseAddresses(value) {
    if (!value)
        return [];
    const decoded = decodeWords(value);
    const out = [];
    const re = /(?:"?([^"<,;]*?)"?\s*<\s*([^<>\s,;]+@[^<>\s,;]+)\s*>)|([^\s<>"',;:()]+@[^\s<>"',;:()]+)/g;
    let m;
    while ((m = re.exec(decoded))) {
        const email = (m[2] ?? m[3] ?? "").trim().toLowerCase().replace(/\.$/, "");
        if (!email)
            continue;
        out.push({ name: (m[1] ?? "").trim(), email });
    }
    return out;
}
function first(h, name) {
    return h.get(name)?.[0];
}
function decodeBody(part) {
    const enc = (first(part.headers, "content-transfer-encoding") ?? "").trim().toLowerCase();
    if (enc === "base64")
        return Buffer.from(part.body.toString("latin1").replace(/[^A-Za-z0-9+/=]/g, ""), "base64");
    if (enc === "quoted-printable")
        return qpDecode(part.body.toString("latin1"));
    return part.body;
}
const ENTITIES = {
    nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "-", mdash: "-",
    rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', bull: "*", middot: "·", rarr: "->", raquo: ">>",
};
/** Turns HTML into plain text with one line per block and cells side by side. */
export function htmlToText(html) {
    let s = html
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|tr|li|h[1-6]|table|tbody|thead|section|article|header|footer|blockquote|ul|ol)\s*>/gi, "\n")
        .replace(/<(p|div|tr|li|h[1-6]|table|section|blockquote)\b[^>]*>/gi, "\n")
        .replace(/<\/(td|th)\s*>/gi, "  ")
        .replace(/<img\b[^>]*\balt\s*=\s*"([^"]*)"[^>]*>/gi, " $1 ")
        .replace(/<[^>]+>/g, " ");
    s = s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
        if (e[0] === "#") {
            const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : m;
        }
        return ENTITIES[e.toLowerCase()] ?? m;
    });
    return s
        .replace(/\u00a0/g, " ")
        .split("\n")
        .map((l) => l.replace(/[ \t]+/g, " ").trim())
        .filter((l) => l !== "")
        .join("\n")
        .trim();
}
function splitMultipart(body, boundary) {
    const text = body.toString("latin1");
    const delim = "--" + boundary;
    const out = [];
    let pos = text.indexOf(delim);
    while (pos >= 0) {
        let start = pos + delim.length;
        if (text.startsWith("--", start))
            break;
        start = text.indexOf("\n", start);
        if (start < 0)
            break;
        start += 1;
        const next = text.indexOf("\n" + delim, start);
        const end = next < 0 ? text.length : next;
        let chunk = text.slice(start, end);
        if (chunk.endsWith("\r"))
            chunk = chunk.slice(0, -1);
        out.push(Buffer.from(chunk, "latin1"));
        if (next < 0)
            break;
        pos = next + 1;
    }
    return out;
}
function walk(part, acc, depth) {
    if (depth > 8)
        return;
    const ct = headerParams(first(part.headers, "content-type") ?? "text/plain");
    const disp = headerParams(first(part.headers, "content-disposition") ?? "");
    const filename = disp.params.filename ?? ct.params.name ?? "";
    if (ct.value.startsWith("multipart/") && ct.params.boundary) {
        const kids = splitMultipart(part.body, ct.params.boundary).map((b) => {
            const { head, body } = splitHeaderBody(b);
            return { headers: parseHeaderBlock(head), body };
        });
        if (ct.value === "multipart/alternative") {
            // Read every alternative: plain and HTML are compared later.
            for (const k of kids)
                walk(k, acc, depth + 1);
        }
        else
            for (const k of kids)
                walk(k, acc, depth + 1);
        return;
    }
    if (ct.value === "message/rfc822") {
        const inner = decodeBody(part);
        const { head, body } = splitHeaderBody(inner);
        const h = parseHeaderBlock(head);
        const lines = ["from", "date", "subject", "to"]
            .map((k) => (first(h, k) ? `${k[0].toUpperCase()}${k.slice(1)}: ${decodeWords(first(h, k))}` : ""))
            .filter(Boolean);
        acc.plain.push(`---------- Forwarded message ----------\n${lines.join("\n")}`);
        walk({ headers: h, body }, acc, depth + 1);
        return;
    }
    const isAttachment = disp.value === "attachment" || (filename !== "" && !ct.value.startsWith("text/"));
    if (ct.value === "text/plain" && !isAttachment) {
        acc.plain.push(decodeCharset(decodeBody(part), ct.params.charset));
        return;
    }
    if (ct.value === "text/html" && !isAttachment) {
        acc.html.push(decodeCharset(decodeBody(part), ct.params.charset));
        return;
    }
    acc.attachments.push({ filename: decodeWords(filename), contentType: ct.value, size: decodeBody(part).length });
}
/** Reads one raw email. */
export function parseMail(raw) {
    const buf = typeof raw === "string" ? Buffer.from(raw, "utf8") : raw;
    const { head, body } = splitHeaderBody(buf);
    const headers = parseHeaderBlock(head);
    const acc = { plain: [], html: [], attachments: [] };
    walk({ headers, body }, acc, 0);
    const plain = acc.plain.join("\n\n").replace(/\r\n/g, "\n").trim();
    const htmlText = acc.html.map(htmlToText).join("\n\n").trim();
    // Some senders put only a stub in the plain part ("view this email in a
    // browser"); keep the HTML text too when it says noticeably more.
    let text = plain;
    if (!plain)
        text = htmlText;
    else if (htmlText.length > plain.length * 1.5)
        text = `${plain}\n\n${htmlText}`;
    const dateRaw = first(headers, "date");
    const date = dateRaw ? new Date(dateRaw.replace(/\s*\([^)]*\)\s*$/, "")) : null;
    const mid = first(headers, "message-id");
    return {
        headers,
        subject: decodeWords(first(headers, "subject") ?? "").trim(),
        from: parseAddresses(first(headers, "from")),
        replyTo: parseAddresses(first(headers, "reply-to")),
        sender: parseAddresses(first(headers, "sender")),
        to: (headers.get("to") ?? []).flatMap((v) => parseAddresses(v)),
        cc: (headers.get("cc") ?? []).flatMap((v) => parseAddresses(v)),
        date: date && !Number.isNaN(date.getTime()) ? date : null,
        messageId: mid ? (mid.match(/<[^>]+>/)?.[0] ?? mid.trim()) : null,
        text,
        hadHtml: acc.html.length > 0,
        attachments: acc.attachments,
    };
}
