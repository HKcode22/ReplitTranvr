// The branch production runs from. Scripts take it from here, so a rename is
// one command (scripts/uv022-rename-release-branch.mjs) and not a code hunt.
import {readFileSync} from "node:fs";

const {branch}=JSON.parse(readFileSync(new URL("../config/phase6b/release-branch.json",import.meta.url),"utf8"));
if(!/^phase6b\/[a-z0-9][a-z0-9-]{2,60}$/.test(branch??""))throw Error("UV022_RELEASE_BRANCH_CONFIG");

export const RELEASE_BRANCH=branch;
export const RELEASE_REF="refs/heads/"+branch;
