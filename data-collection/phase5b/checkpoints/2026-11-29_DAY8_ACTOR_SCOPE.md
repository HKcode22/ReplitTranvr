# Day8 actor scope — I167/T164

Implementation `2d25d3a28e59262bd41beb245ea342a770d5d011` and additional refusal/restart tests `b528e89c0c9374a2a57c68ebc45adb7d97194103` extend the existing actor-only owner helper. The default Day5 digest is preserved. Explicit `P5B_PROSPECTIVE_PILOT_DAY=8` selects a separate Day8 digest, intent day, dispatch input and output day. Unsupported selection refuses before dispatch. The same workflow already accepts a day index and retains no-provider/no-write actor preflight plus skipped paid stages.

Local actor suite passed 54/54, including Day8 unknown ACK byte preservation/no redispatch and rejection of a Day5 intent in Day8 custody. Register and closure matrix passed 7/7 with unchanged F010/F027 NOT_CLOSED statuses. Hosted CI was queued at observation; no hosted pass is claimed for these new bytes. Candidate engineering only; no production actor dispatch or policy activation occurred.

Current register is 59 F /167 I /164 T /10 C; 22 narrow closures /37 not closed. All six P0 remain open. The consolidated runner still needs Day8 commissioning custody and execution integration; this helper alone cannot conduct an unattended scientific run or establish actual SOURCE/PRE/Packet B/POST evidence. Broad pause through Monday and Tuesday informational review remain.
