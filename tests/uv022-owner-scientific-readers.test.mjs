import {test} from "node:test";
import assert from "node:assert/strict";
import {scientificReaderInstallSql,preSig} from "../scripts/uv022-owner-scientific-readers.mjs";
import {detachedPostCustodyCensusSignature} from "../scripts/uv022-post-custody-census.mjs";
test("S162 owner-only installation is one transaction, exact predecessor and restricted EXECUTE only",()=>{
 for(const [lane,sig,role] of [["post",detachedPostCustodyCensusSignature,"phase5_fids_source_prod_20261107"],["pre",preSig,"phase7_post_scoped_prod20261120"]]){
  const sql=scientificReaderInstallSql(lane);
  assert.equal((sql.match(/^BEGIN;$/gm)||[]).length,1);
  assert.equal((sql.match(/^COMMIT;$/gm)||[]).length,1);
  assert(sql.includes("to_regprocedure('"+sig+"') IS NOT NULL"));
  assert(sql.includes("GRANT EXECUTE ON FUNCTION "+sig+" TO "+role+";"));
  assert(sql.includes("EXACT_ACL_READBACK_FAILED"));assert(sql.includes("current_user<>session_user"));assert(sql.includes("NOT rolsuper"));
  assert.doesNotMatch(sql,/^\s*(?:ALTER ROLE|CREATE ROLE|ALTER FUNCTION|SET ROLE|GRANT (?!EXECUTE))/mi);
  assert(sql.indexOf("EXACT_ACL_READBACK_FAILED")<sql.indexOf("COMMIT;"));
 }
 assert.match(scientificReaderInstallSql("post"),/set_option AND NOT inherit_option AND NOT admin_option/);
 assert.doesNotMatch(scientificReaderInstallSql("post"),/GRANT EXECUTE ON FUNCTION [^;]+ TO phase5_p5_source_login_20261108/);
 assert.throws(()=>scientificReaderInstallSql("both"),/LANE/);
 assert.throws(()=>scientificReaderInstallSql("pre",{readMigration:()=>"BEGIN;\nCOMMIT;"}),/MIGRATION_SHAPE/);
});
