/**
 * A minimal, read-only IMAP client: log in, open a mailbox read-only
 * (EXAMINE), search by date, and fetch headers or whole messages with
 * BODY.PEEK, which leaves them unread. It never moves, flags or deletes mail.
 * Dependency-free (node:tls), for Hostinger's imap.hostinger.com:993 or any
 * standard IMAP server.
 */
import tls from "node:tls";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function imapDate(d) {
    return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}
/** IMAP quoted string. */
export function quote(s) {
    if (/[\r\n]/.test(s))
        throw new Error("line breaks are not allowed here");
    return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
export class ImapClient {
    sock = null;
    buf = Buffer.alloc(0);
    waiters = [];
    ended = false;
    tagN = 0;
    error = null;
    opts;
    constructor(opts) {
        this.opts = opts;
    }
    onData = (chunk) => {
        this.buf = Buffer.concat([this.buf, chunk]);
        this.wake();
    };
    wake() {
        const w = this.waiters;
        this.waiters = [];
        for (const f of w)
            f();
    }
    async waitMore() {
        if (this.error)
            throw this.error;
        if (this.ended)
            throw new Error("the mail server closed the connection");
        await new Promise((resolve, reject) => {
            const t = setTimeout(() => reject(new Error("the mail server didn't answer in time")), this.opts.timeoutMs ?? 30_000);
            this.waiters.push(() => {
                clearTimeout(t);
                resolve();
            });
        });
        if (this.error)
            throw this.error;
    }
    /** Reads one line (without CRLF). */
    async readLine() {
        for (;;) {
            const i = this.buf.indexOf("\r\n");
            if (i >= 0) {
                const line = this.buf.subarray(0, i).toString("utf8");
                this.buf = this.buf.subarray(i + 2);
                return line;
            }
            await this.waitMore();
        }
    }
    async readBytes(n) {
        while (this.buf.length < n)
            await this.waitMore();
        const out = Buffer.from(this.buf.subarray(0, n));
        this.buf = this.buf.subarray(n);
        return out;
    }
    /** One server response item: a line plus any literals it carries. */
    async readItem() {
        let line = await this.readLine();
        const literals = [];
        let full = "";
        for (;;) {
            const m = /\{(\d+)\}$/.exec(line);
            if (!m) {
                full += line;
                break;
            }
            full += line.slice(0, m.index) + `{#${literals.length}}`;
            literals.push(await this.readBytes(Number(m[1])));
            line = await this.readLine();
        }
        return { line: full, literals };
    }
    async connect() {
        this.sock = this.opts.connect
            ? this.opts.connect()
            : tls.connect({ host: this.opts.host, port: this.opts.port, servername: this.opts.host });
        this.sock.on("data", this.onData);
        this.sock.on("end", () => {
            this.ended = true;
            this.wake();
        });
        this.sock.on("close", () => {
            this.ended = true;
            this.wake();
        });
        this.sock.on("error", (e) => {
            this.error = e;
            this.wake();
        });
        const greeting = await this.readItem();
        if (!/^\* (OK|PREAUTH)/i.test(greeting.line))
            throw new Error(`unexpected greeting from the mail server`);
        const login = await this.command(`LOGIN ${quote(this.opts.user)} ${quote(this.opts.password)}`);
        if (login.status !== "OK")
            throw new Error(`the mail server refused the login (${login.text.slice(0, 120)})`);
    }
    async command(cmd) {
        if (!this.sock)
            throw new Error("not connected");
        const tag = `T${++this.tagN}`;
        this.sock.write(`${tag} ${cmd}\r\n`);
        const untagged = [];
        for (;;) {
            const item = await this.readItem();
            if (item.line.startsWith(`${tag} `)) {
                const m = /^\S+ (OK|NO|BAD)\s?(.*)$/i.exec(item.line);
                return { untagged, status: (m?.[1] ?? "BAD").toUpperCase(), text: m?.[2] ?? "" };
            }
            untagged.push(item);
        }
    }
    /** Opens a mailbox read-only; returns its UIDVALIDITY. */
    async examine(mailbox) {
        const r = await this.command(`EXAMINE ${quote(mailbox)}`);
        if (r.status !== "OK")
            throw new Error(`couldn't open mailbox ${mailbox} (${r.text.slice(0, 120)})`);
        for (const u of r.untagged) {
            const m = /UIDVALIDITY (\d+)/i.exec(u.line);
            if (m)
                return m[1];
        }
        return "";
    }
    /** UIDs of messages received on or after the given day. */
    async searchSince(day) {
        const r = await this.command(`UID SEARCH SINCE ${imapDate(day)}`);
        if (r.status !== "OK")
            throw new Error(`search failed (${r.text.slice(0, 120)})`);
        const out = [];
        for (const u of r.untagged) {
            const m = /^\* SEARCH\s*(.*)$/i.exec(u.line);
            if (m)
                for (const n of m[1].trim().split(/\s+/))
                    if (/^\d+$/.test(n))
                        out.push(Number(n));
        }
        return out;
    }
    async fetch(uids, item) {
        const out = new Map();
        if (uids.length === 0)
            return out;
        const r = await this.command(`UID FETCH ${uids.join(",")} (UID ${item})`);
        if (r.status !== "OK")
            throw new Error(`fetch failed (${r.text.slice(0, 120)})`);
        for (const u of r.untagged) {
            const uid = /\bUID (\d+)/i.exec(u.line);
            if (uid && u.literals.length)
                out.set(Number(uid[1]), u.literals[u.literals.length - 1]);
        }
        return out;
    }
    /** The address and identity headers of each message, unread state untouched. */
    fetchHeaders(uids) {
        return this.fetch(uids, "BODY.PEEK[HEADER.FIELDS (FROM REPLY-TO SENDER TO CC DATE SUBJECT MESSAGE-ID AUTHENTICATION-RESULTS)]");
    }
    /** Whole messages, unread state untouched. */
    fetchMessages(uids) {
        return this.fetch(uids, "BODY.PEEK[]");
    }
    async logout() {
        try {
            if (this.sock && !this.ended)
                await this.command("LOGOUT");
        }
        catch {
            /* closing anyway */
        }
        finally {
            this.sock?.destroy();
            this.sock = null;
        }
    }
}
