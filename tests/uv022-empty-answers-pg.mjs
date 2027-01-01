// The watch's own SQL against a real database: an empty answer (204) is not a
// lost airport list, any other failure and a missing receipt still are, and a
// report user without the two columns gets "cannot tell", not an error.
// Needs an empty database in UV022_TEST_DATABASE_URL.
import assert from "node:assert/strict";
import pg from "pg";
import {emptyAnswerColumn,EMPTY_ANSWER_SQL} from "../scripts/uv022-collection-yield.mjs";

const url=process.env.UV022_TEST_DATABASE_URL;
assert.ok(url,"UV022_TEST_DATABASE_URL is not set");
const client=new pg.Client({connectionString:url});await client.connect();
try{
 await client.query("BEGIN");
 await client.query("CREATE SCHEMA IF NOT EXISTS clean");
 await client.query("CREATE TABLE clean.phase5_fids_allowed_query_v39(query_digest text)");
 await client.query("CREATE TABLE clean.phase5_fids_physical_attempt_v39(query_digest text,reservation_sha256 text)");
 await client.query("CREATE TABLE clean.phase5_http_non200_receipt_v39(source_reservation_sha256 text,http_status int,private_note text)");
 await client.query("INSERT INTO clean.phase5_fids_allowed_query_v39 VALUES ('empty'),('failed'),('lost'),('never')");
 await client.query("INSERT INTO clean.phase5_fids_physical_attempt_v39 VALUES ('empty','r1'),('failed','r2'),('lost','r3')");
 await client.query("INSERT INTO clean.phase5_http_non200_receipt_v39 VALUES ('r1',204,'x'),('r2',500,'x')");
 const count=async column=>(await client.query("SELECT "+column+" FROM clean.phase5_fids_allowed_query_v39 q")).rows[0].empty;

 await client.query("CREATE ROLE uv022_empty_test NOLOGIN");
 await client.query("GRANT USAGE ON SCHEMA clean TO uv022_empty_test");
 await client.query("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39 TO uv022_empty_test");
 await client.query("SET LOCAL ROLE uv022_empty_test");
 assert.equal(await count(await emptyAnswerColumn(client)),null,"an unreadable receipt must be unknown, not zero");

 await client.query("RESET ROLE");
 await client.query("GRANT SELECT(source_reservation_sha256,http_status) ON clean.phase5_http_non200_receipt_v39 TO uv022_empty_test");
 await client.query("SET LOCAL ROLE uv022_empty_test");
 assert.equal(await emptyAnswerColumn(client),EMPTY_ANSWER_SQL);
 assert.equal(await count(EMPTY_ANSWER_SQL),1,"only the 204 answer is empty");
 // The grant is those two columns and nothing else.
 await client.query("SAVEPOINT s");
 await assert.rejects(client.query("SELECT private_note FROM clean.phase5_http_non200_receipt_v39"),{code:"42501"});
 await client.query("ROLLBACK TO SAVEPOINT s");
 console.log(JSON.stringify({status:"UV022_EMPTY_ANSWERS_PG_PASS"}));
}finally{await client.query("ROLLBACK").catch(()=>{});await client.end()}
