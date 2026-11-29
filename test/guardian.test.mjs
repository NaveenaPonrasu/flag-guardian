import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Guardian} from '../lib/guardian.mjs';
test('approval and rollback recover a broken checkout',async()=>{
 const g=new Guardian();const p=await g.propose('enable');assert.equal((await g.state()).enabled,false);
 await assert.rejects(()=>g.apply(p.id,'wrong'),/Approval/);await g.apply(p.id,p.digest);
 g.broken=true;assert.equal((await g.checkout()).ok,false);
 const r=await g.propose('rollback');await g.apply(r.id,r.digest);assert.equal((await g.checkout()).ok,true);
 await assert.rejects(()=>g.apply(r.id,r.digest),/Approval/);
});
test('stale and expired approval cannot apply',async()=>{
 const g=new Guardian();const p=await g.propose('enable');g.enabled=true;await assert.rejects(()=>g.apply(p.id,p.digest),/changed/);
 const q=await g.propose('rollback');q.expires=0;await assert.rejects(()=>g.apply(q.id,q.digest),/expired/);assert.equal(g.enabled,true);
});
test('live execution pins context and verifies state',async()=>{
 let enabled=false;const calls=[];const g=new Guardian({live:true,environment:'env',project:'project',run:async args=>{calls.push(args);if(args[0]==='flag')enabled=args[1]==='enable';return {enabled};}});
 const p=await g.propose('enable');await g.apply(p.id,p.digest);assert.equal(enabled,true);assert.ok(calls.every(c=>c.includes('env')&&c.includes('project')&&c.includes('--no-input')));
 assert.deepEqual(p.command.slice(1),calls.find(c=>c[0]==='flag'));
 g.run=async()=>({unknown:true});await assert.rejects(()=>g.state(),/refusing/);
});
test('failed verification is never reported as success',async()=>{
 const g=new Guardian({live:true,environment:'e',project:'p',wait:async()=>{},run:async()=>({enabled:false})});const p=await g.propose('enable');await assert.rejects(()=>g.apply(p.id,p.digest),/verification failed/);assert.equal(g.events.at(-1).type,'failed');
});
test('SDK propagation is polled without repeating the write',async()=>{
 let writes=0,readsAfterWrite=0;
 const g=new Guardian({live:true,environment:'e',project:'p',wait:async()=>{},run:async args=>{
   if(args[0]==='flag'){writes++;return {enabled:true};}
   return {enabled:writes>0 && ++readsAfterWrite>=3};
 }});
 const p=await g.propose('enable');const result=await g.apply(p.id,p.digest);
 assert.equal(result.enabled,true);assert.equal(writes,1);assert.equal(readsAfterWrite,3);
 assert.equal(g.events.at(-1).reads,3);
});
test('no-op proposals are rejected and dismissed plans cannot execute',async()=>{
 const g=new Guardian();await assert.rejects(()=>g.propose('rollback'),/already disabled/);
 const p=await g.propose('enable');await g.cancel(p.id);await assert.rejects(()=>g.apply(p.id,p.digest),/Approval/);
 const q=await g.propose('enable');await g.apply(q.id,q.digest);await assert.rejects(()=>g.propose('enable'),/already enabled/);
 assert.equal(g.events.find(e=>e.type==='verified').elapsedMs>=0,true);
});
test('a new proposal invalidates the old approval',async()=>{
 const g=new Guardian();const first=await g.propose('enable');const second=await g.propose('enable');
 await assert.rejects(()=>g.apply(first.id,first.digest),/Approval/);await g.apply(second.id,second.digest);
 assert.equal(g.enabled,true);assert.ok(g.events.some(e=>e.type==='proposal_superseded'&&e.id===first.id));
});
