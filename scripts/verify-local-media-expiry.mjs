// Ported from Agent 3's checksum-verified independent expiry acceptance matrix.
// Disposable PostgreSQL + real gateway; synthetic Auth/Storage, never hosted data.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {setupMediaDatabase,seedOnce,actor,USERS,SESSIONS,binding,MEDIA_CURRENT_MIGRATIONS,MEDIA_REVIEW_MIGRATIONS,MEDIA_EXPIRY_MIGRATION} from './verify-local-media-security.mjs';
import {createMediaGateway} from '../server/media/gateway.mjs';
const db=await setupMediaDatabase({full:true});
const results=[];
async function check(name,fn){const began=Date.now();try{const evidence=await fn();results.push({name,status:'PASS',milliseconds:Date.now()-began,evidence});console.log('PASS '+name);}catch(error){results.push({name,status:'FAIL',milliseconds:Date.now()-began,error:error.message});console.log('FAIL '+name+': '+error.message);}}
const page=(post,who='follower')=>({...actor(who),dump_id:post.id,attempt_id:randomUUID(),binding_hash:binding(randomUUID())});
const frame=(post,claim,request)=>({...actor('follower'),claim_id:claim.claim_id,binding_hash:request.binding_hash,item_id:post.items[0]});
const age=(post,hours)=>db.sql(`UPDATE public.dumps SET created_at=clock_timestamp()-interval '${hours} hours' WHERE id='${post.id}'`);
const count=post=>db.sql(`SELECT count(*) FROM private.view_once_claims WHERE dump_id='${post.id}'`);
const deny=promise=>assert.rejects(promise,/media_forbidden|media_expired|media_session_denied|media_consumed/);
const rawCount=async(table,filter,who='follower')=>(await db.sql(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${USERS[who]}',false);SELECT count(*) FROM ${table} WHERE ${filter}`)).split(/\r?\n/).at(-1);
const made=async(type='dump',expiry='once')=>{const post=await seedOnce(db,USERS.owner,expiry);await db.sql(`UPDATE public.dumps SET type='${type}' WHERE id='${post.id}'`);return post;};
try{
 for(const type of ['dump','roll']){
  await check(type+': live first claim, same-page recovery, closed replay denial and permanent row',async()=>{
   const p=await made(type);await age(p,23);const request=page(p),grant=await db.rpc('media_claim_view_once',request);
   assert.equal(grant.status,'claimed');const recovered=await db.rpc('media_claim_view_once',request);assert.equal(recovered.claim_id,grant.claim_id);assert.equal(recovered.status,'recovered');
   await db.rpc('media_once_frame',frame(p,grant,request));await db.rpc('media_close_view_once',frame(p,grant,request));
   await assert.rejects(db.rpc('media_claim_view_once',page(p)),/media_consumed/);assert.equal(await count(p),'1');
   return {claim_status:grant.status,recovery_status:recovered.status,permanent_claims:1};
  });
  await check(type+': expired unconsumed 25h first claim denied without side effects',async()=>{
   const p=await made(type);await age(p,25);assert.equal(await count(p),'0');let granted,error;
   try{granted=await db.rpc('media_claim_view_once',page(p));}catch(e){error=e.message;}
   const claims=await count(p);assert(error,JSON.stringify({unexpected_grant_status:granted?.status,claims_after:claims}));assert.match(error,/media_forbidden|media_expired/);assert.equal(claims,'0');
   assert.equal(await db.sql(`SELECT count(*) FROM public.dump_views WHERE dump_id='${p.id}'`),'0');return {error,claims_after:claims};
  });
  await check(type+': cutoff equality and later deny',async()=>{const p=await made(type);await age(p,24);await deny(db.rpc('media_claim_view_once',page(p)));assert.equal(await count(p),'0');});
  await check(type+': active lease does not survive post deadline (frame, heartbeat, recovery)',async()=>{
   const p=await made(type);const request=page(p),grant=await db.rpc('media_claim_view_once',request);await age(p,25);
   const liveLease=await db.sql(`SELECT lease_until>clock_timestamp() FROM private.view_once_claims WHERE claim_id='${grant.claim_id}'`);assert.equal(liveLease,'t');
   await deny(db.rpc('media_once_frame',frame(p,grant,request)));await deny(db.rpc('media_once_frame',{...actor('follower'),claim_id:grant.claim_id,binding_hash:request.binding_hash}));await deny(db.rpc('media_claim_view_once',request));assert.equal(await count(p),'1');return {transport_lease_still_live:true,permanent_claims:1};
  });
  await check(type+': expired metadata RPC and direct dumps RLS hidden from recipient',async()=>{
   const p=await made(type);await age(p,25);await deny(db.rpc('media_post_metadata',{...actor('follower'),dump_id:p.id}));assert.equal(await rawCount('public.dumps',`id='${p.id}'`),'0');
  });
  await check(type+': once raw item paths and direct Storage remain denied',async()=>{
   const p=await made(type);await age(p,25);assert.equal(await rawCount('public.dump_items',`dump_id='${p.id}'`),'0');
   for(const who of ['owner','follower','stranger'])assert.equal(await rawCount('storage.objects',`name LIKE '%${p.id}%'`,who),'0');
   for(const role of ['anon','authenticated'])await assert.rejects(db.rpc('media_claim_view_once',page(p),role),/permission denied/);
  });
  await check(type+': author reopen twice and private Archive remain valid after 25h',async()=>{
   const p=await made(type);await age(p,25);for(let i=0;i<2;i++)assert.equal((await db.rpc('media_owner_frame',{...actor('owner'),item_id:p.items[0]})).bucket,'flicd-dump-private');
   assert.equal(await count(p),'0');assert.equal((await db.rpc('media_post_metadata',{...actor('owner'),dump_id:p.id})).id,p.id);
   assert((await db.rpc('media_owner_archive',actor('owner'))).some(d=>d.id===p.id));
   assert.equal(await rawCount('public.dumps',`id='${p.id}'`,'owner'),'1');
   await deny(db.rpc('media_owner_frame',{...actor('follower'),item_id:p.items[0]}));
   assert(!(await db.rpc('media_owner_archive',actor('follower'))).some(d=>d.id===p.id));
  });
 }
 await check('archive-backed expired once recipient denied, author still reopens',async()=>{
  const archivedDb=await setupMediaDatabase({drafts:false});
  try {
   const p=await seedOnce(archivedDb);const dest=USERS.owner+'/'+p.id+'/0.png';
   await archivedDb.sql(`DELETE FROM storage.objects WHERE name LIKE '%${p.id}/0.png';INSERT INTO storage.objects(bucket_id,name) VALUES('flicd-archive','${dest}');INSERT INTO public.flicd_archive_items(user_id,dump_id,item_position,archive_path) VALUES('${USERS.owner}','${p.id}',0,'${dest}')`);
   for(const file of MEDIA_CURRENT_MIGRATIONS)await archivedDb.file('supabase/migrations/'+file);
   await archivedDb.sql(`UPDATE public.dumps SET created_at=clock_timestamp()-interval '25 hours' WHERE id='${p.id}'`);
   assert.equal((await archivedDb.rpc('media_owner_frame',{...actor('owner'),item_id:p.items[0]})).bucket,'flicd-archive');
   await deny(archivedDb.rpc('media_claim_view_once',page(p)));return {archive_backed_source:true,author_bucket:'flicd-archive'};
  } finally {await archivedDb.close();}
 });
 await check('ordinary 24h raw media and fresh Keep denied after deadline; owner access survives',async()=>{
  const p=await made('dump','24h');await age(p,25);assert.equal(await rawCount('storage.objects',`name LIKE '%${p.id}%'`),'0');assert.equal(await rawCount('storage.objects',`name LIKE '%${p.id}%'`,'owner'),'2');
  await assert.rejects(db.rpc('media_save_photo',{...actor('follower'),dump_id:p.id,item_position:0}),/keep_forbidden/);await deny(db.rpc('media_post_metadata',{...actor('follower'),dump_id:p.id}));
 });
 await check('Keep saved before deadline remains private, usable and linkable after expiry',async()=>{
  const p=await made('roll','24h');const keep=await db.rpc('media_save_photo',{...actor('follower'),dump_id:p.id,item_position:0});await age(p,25);
  assert.equal((await db.rpc('media_keep_frame',{...actor('follower'),keep_id:keep.id})).bucket,'flicd-dump-private');assert((await db.rpc('media_list_keeps',actor('follower'))).some(k=>k.id===keep.id));
  const board=randomUUID();await db.sql(`INSERT INTO public.boards(id,user_id,name) VALUES('${board}','${USERS.follower}','synthetic expiry review')`);
  await db.rpc('media_link_keep',{...actor('follower'),keep_id:keep.id,board_id:board});
  await assert.rejects(db.rpc('media_keep_frame',{...actor('stranger'),keep_id:keep.id}),/keep_forbidden/);
  const once=await made();await assert.rejects(db.rpc('media_save_photo',{...actor('follower'),dump_id:once.id,item_position:0}),/keep_forbidden/);
 });
 await check('same-account independent concurrent pages still yield exactly one claim',async()=>{
  const p=await made();const grants=await Promise.allSettled(Array.from({length:6},()=>db.rpc('media_claim_view_once',page(p))));assert.equal(grants.filter(x=>x.status==='fulfilled').length,1);assert.equal(await count(p),'1');
 });
 await check('follower revocation and bilateral blocks still deny active frame',async()=>{
  const p=await made(),request=page(p),grant=await db.rpc('media_claim_view_once',request);
  await db.sql(`INSERT INTO private.account_blocks VALUES('${USERS.owner}','${USERS.follower}')`);await deny(db.rpc('media_once_frame',frame(p,grant,request)));await db.sql('DELETE FROM private.account_blocks');
  await db.sql(`UPDATE public.follows SET status='pending' WHERE follower_id='${USERS.follower}' AND following_id='${USERS.owner}'`);await deny(db.rpc('media_once_frame',frame(p,grant,request)));await db.sql(`UPDATE public.follows SET status='accepted' WHERE follower_id='${USERS.follower}' AND following_id='${USERS.owner}'`);
 });
 await check('gateway rejects expired first claim and rechecks expiry after buffered storage read',async()=>{
  const source=await made();let storageReads=0;
  const secret='a'.repeat(64);const requestBody=(path,body)=>new Request('http://127.0.0.1'+path,{method:'POST',headers:{Authorization:'Bearer synthetic-local-only','Content-Type':'application/json'},body:JSON.stringify(body)});
  const grantForGateway=await db.rpc('media_claim_view_once',{...page(source),binding_hash:binding(secret)});
  const gateway=createMediaGateway({authorize:async()=>({id:USERS.follower,sessionId:SESSIONS.follower}),repository:{rpc:(name,payload)=>db.rpc(name,payload)},storage:{read:async()=>{storageReads++;await age(source,25);return {type:'image/png',bytes:new Uint8Array([137,80,78,71])};}},allowedOrigins:['http://127.0.0.1']});
  const response=await gateway(requestBody('/media/once/frame',{claimId:grantForGateway.claim_id,itemId:source.items[0],pageSecret:secret}));assert.equal(response.status,403);assert.equal(storageReads,1);assert.equal(response.headers.get('cache-control'),'private, no-store, max-age=0');
  const expired=await made();await age(expired,25);const denied=await gateway(requestBody('/media/once/claim',{dumpId:expired.id,attemptId:randomUUID(),pageSecret:secret}));assert.equal(denied.status,403);
 });
 await check('claim started before expiry but blocked on post lock cannot be granted after deadline',async()=>{
  const p=await made();await db.sql(`UPDATE public.dumps SET created_at=clock_timestamp()-interval '24 hours'+interval '2 seconds' WHERE id='${p.id}'`);
  const blocker=db.sql(`SET application_name='flicd_expiry_blocker';BEGIN;SELECT id FROM public.dumps WHERE id='${p.id}' FOR UPDATE;SELECT pg_sleep(3);COMMIT;`);
  let waiting=false;for(let i=0;i<30;i++){if(await db.sql("SELECT count(*) FROM pg_stat_activity WHERE application_name='flicd_expiry_blocker' AND wait_event='PgSleep'")==='1'){waiting=true;break;}await new Promise(r=>setTimeout(r,15));}assert(waiting,'blocker did not hold row lock');
  const pre=await db.sql(`SELECT created_at>clock_timestamp()-interval '24 hours' FROM public.dumps WHERE id='${p.id}'`);assert.equal(pre,'t');
  let grant,error;try{grant=await db.rpc('media_claim_view_once',page(p));}catch(e){error=e.message;}finally{await blocker;}
  const postExpired=await db.sql(`SELECT created_at<=clock_timestamp()-interval '24 hours' FROM public.dumps WHERE id='${p.id}'`);assert.equal(postExpired,'t');
  assert(error,JSON.stringify({unexpected_grant:grant?.status,post_expired:true,claims:await count(p)}));assert.match(error,/media_forbidden|media_expired/);assert.equal(await count(p),'0');
  assert.equal(await db.sql(`SELECT count(*) FROM public.dump_views WHERE dump_id='${p.id}'`),'0');
  return {live_before_lock_wait:true,expired_at_return:true,claims_after:'0',views_after:'0'};
 });
 await check('claim return revalidates an actor whose session expires during a post lock wait',async()=>{
  const p=await made();
  await db.sql(`UPDATE auth.sessions SET not_after=clock_timestamp()+interval '2 seconds' WHERE id='${SESSIONS.follower}'`);
  const blocker=db.sql(`SET application_name='flicd_actor_blocker';BEGIN;SELECT id FROM public.dumps WHERE id='${p.id}' FOR UPDATE;SELECT pg_sleep(3);COMMIT;`);
  try {
   let waiting=false;
   for(let i=0;i<30;i++){
    if(await db.sql("SELECT count(*) FROM pg_stat_activity WHERE application_name='flicd_actor_blocker' AND wait_event='PgSleep'")==='1'){waiting=true;break;}
    await new Promise(resolve=>setTimeout(resolve,15));
   }
   assert(waiting,'actor blocker did not hold row lock');
   assert.equal(await db.sql(`SELECT private.media_actor_valid('${USERS.follower}','${SESSIONS.follower}')`),'t');
   await assert.rejects(db.rpc('media_claim_view_once',page(p)),/media_forbidden/);
   await blocker;
   assert.equal(await count(p),'0');
   assert.equal(await db.sql(`SELECT count(*) FROM public.dump_views WHERE dump_id='${p.id}'`),'0');
  } finally {
   await blocker;
   await db.sql(`UPDATE auth.sessions SET not_after=null WHERE id='${SESSIONS.follower}'`);
  }
 });
 await check('denied recovery after a claim-row lock preserves the previously accepted claim and view',async()=>{
  const p=await made(),request=page(p),grant=await db.rpc('media_claim_view_once',request);
  const before=await db.sql(`SELECT row_to_json(c) FROM private.view_once_claims c WHERE claim_id='${grant.claim_id}'`);
  await db.sql(`UPDATE public.dumps SET created_at=clock_timestamp()-interval '24 hours'+interval '2 seconds' WHERE id='${p.id}'`);
  const blocker=db.sql(`SET application_name='flicd_claim_blocker';BEGIN;SELECT claim_id FROM private.view_once_claims WHERE claim_id='${grant.claim_id}' FOR UPDATE;SELECT pg_sleep(3);COMMIT;`);
  try {
   let waiting=false;
   for(let i=0;i<30;i++){
    if(await db.sql("SELECT count(*) FROM pg_stat_activity WHERE application_name='flicd_claim_blocker' AND wait_event='PgSleep'")==='1'){waiting=true;break;}
    await new Promise(resolve=>setTimeout(resolve,15));
   }
   assert(waiting,'claim blocker did not hold row lock');
   assert.equal(await db.sql(`SELECT private.media_post_visible('${USERS.follower}','${p.id}')`),'t');
   await assert.rejects(db.rpc('media_claim_view_once',request),/media_forbidden/);
  } finally { await blocker; }
  assert.equal(await db.sql(`SELECT row_to_json(c) FROM private.view_once_claims c WHERE claim_id='${grant.claim_id}'`),before);
  assert.equal(await db.sql(`SELECT count(*) FROM public.dump_views WHERE dump_id='${p.id}' AND user_id='${USERS.follower}'`),'1');
 });
 await check('forward migration preserves function ACLs and accepted claims; missing marker rolls back',async()=>{
  const upgrade=await setupMediaDatabase({drafts:false});
  try {
   for(const file of MEDIA_REVIEW_MIGRATIONS)await upgrade.file('supabase/migrations/'+file);
   const p=await seedOnce(upgrade),request=page(p),grant=await upgrade.rpc('media_claim_view_once',request);
   const functionState=()=>upgrade.sql("SELECT json_agg(row(p.oid,p.proowner,p.proacl) ORDER BY p.oid) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname='private' AND p.proname='media_post_visible') OR (n.nspname='public' AND p.proname='media_claim_view_once')");
   const beforeAcl=await functionState();
   const beforeClaim=await upgrade.sql(`SELECT row_to_json(c) FROM private.view_once_claims c WHERE claim_id='${grant.claim_id}'`);
   const beforeDefinition=await upgrade.sql("SELECT pg_get_functiondef('private.media_post_visible(uuid,uuid)'::regprocedure)");
   await upgrade.sql('DELETE FROM public.__flicd_staging_marker');
   await assert.rejects(upgrade.file('supabase/migrations/'+MEDIA_EXPIRY_MIGRATION),/Synthetic staging marker required/);
   assert.equal(await upgrade.sql("SELECT pg_get_functiondef('private.media_post_visible(uuid,uuid)'::regprocedure)"),beforeDefinition);
   await upgrade.sql("INSERT INTO public.__flicd_staging_marker VALUES('SYNTHETIC_STAGING_ONLY')");
   await upgrade.file('supabase/migrations/'+MEDIA_EXPIRY_MIGRATION);
   assert.equal(await functionState(),beforeAcl);
   assert.equal(await upgrade.sql(`SELECT row_to_json(c) FROM private.view_once_claims c WHERE claim_id='${grant.claim_id}'`),beforeClaim);
   assert.equal((await upgrade.rpc('media_claim_view_once',request)).status,'recovered');
   for(const role of ['anon','authenticated'])await assert.rejects(upgrade.rpc('media_claim_view_once',request,role),/permission denied/);
  } finally { await upgrade.close(); }
 });
}finally{
 await db.close();const summary={suite:'local media expiry',checks:results.length,passed:results.filter(r=>r.status==='PASS').length,failed:results.filter(r=>r.status==='FAIL').length,results};
 if(process.env.FLICD_EXPIRY_EVIDENCE)await writeFile(process.env.FLICD_EXPIRY_EVIDENCE,JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2));if(summary.failed)process.exitCode=1;
}
