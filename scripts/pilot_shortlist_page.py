#!/usr/bin/env python3
"""X76: one static advisor page from the frozen prediction log. Read-only; sends nothing.

Usage: python pilot_shortlist_page.py log.jsonl YYYY-MM-DD out.html [size]"""
import html,sys
from pathlib import Path
import pilot_shadow_log as shadow
def percent(p):return "under 1%" if p<.01 else f"{round(100*p)}%"
def page(rows,day,size=15,target="material_60"):
    e=html.escape;items=shadow.shortlist(rows,target,day,size);body=[]
    for n,item in enumerate(items,1):
        carrier,flight,origin,dest,departure=item["flight"].split("|")
        why="; ".join(f"{r['factor']} {r['effect']}" for r in item["reasons"]) or "No reasons recorded"
        note="" if item["liveStatusUsed"] else '<div class="warn">No current flight status: simpler model used.</div>'
        body.append(f"<tr><td>{n}</td><td><b>{e(carrier)} {e(flight)}</b><br>{e(origin)} to {e(dest)}<br>{e(departure)}</td>"
                    f"<td class='p'>{percent(item['probability'])}</td><td>{e(why)}{note}<div class='age'>Scored {e(item['madeAt'])}</div></td></tr>")
    table="".join(body) or "<tr><td colspan='4'>No predictions recorded for this day.</td></tr>"
    return ("<!DOCTYPE html><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Travnr shortlist</title>"
        "<style>body{font:15px/1.4 system-ui,sans-serif;margin:24px;max-width:860px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:8px;text-align:left;vertical-align:top}"
        ".p{font-size:20px;font-weight:600}.warn{color:#8a4b00}.age{color:#666;font-size:12px}.note{background:#f3f3f3;padding:10px;border-radius:6px}</style>"
        f"<h1>Flights to check first, {e(day)}</h1><p class='note'>Research prototype. The figure is the estimated chance of a 60-minute delay or cancellation. "
        "Most flagged flights still leave roughly on time: confirm with the airline before telling a traveler anything.</p>"
        f"<table><tr><th>#</th><th>Flight</th><th>Risk</th><th>Why the model says so</th></tr>{table}</table>")
if __name__=="__main__":
    log,day,out=sys.argv[1:4];size=int(sys.argv[4]) if len(sys.argv)>4 else 15
    Path(out).write_text(page(shadow.read(log),day,size))
