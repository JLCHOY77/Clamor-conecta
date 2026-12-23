import test from 'node:test';
import assert from 'node:assert/strict';
import {getVerifiedIdentity,mayInitialize,withAuthRequest,currentAuthRequest} from '../lib/server/auth.ts';
const owner={userId:'auth-owner',email:'owner@example.test',displayName:'Owner',emailVerified:true};
test('setup requires configured verified owner, never first visitor',()=>{
 assert.equal(mayInitialize(owner,undefined),false);
 assert.equal(mayInitialize({...owner,email:'other@example.test'},owner.email),false);
 assert.equal(mayInitialize({...owner,emailVerified:false},owner.email),false);
 assert.equal(mayInitialize(owner,' OWNER@example.test '),true);
});
test('identity trusts live backend user result, not a cookie value',async()=>{
 process.env.AMPLIFY_BACKEND_URL='https://backend.example.test';process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY='test-public';
 const req=new Request('https://app.example.test/api/state',{headers:{cookie:'forged=owner'}});
 let received;
 const factory=(options)=>{received=options;return {getUser:async()=>({data:{user:{id:'live-id',email:owner.email,name:'Owner',emailVerified:true}},error:null})}};
 const identity=await getVerifiedIdentity(req,factory);
 assert.equal(identity?.userId,'live-id');assert.equal(received.cookies,req);
 const noSession=()=>({getUser:async()=>({data:{user:null},error:null})});
 assert.equal(await getVerifiedIdentity(req,noSession),null);
 const unverified=()=>({getUser:async()=>({data:{user:{id:'id',email:owner.email,emailVerified:false}},error:null})});
 assert.equal(await getVerifiedIdentity(req,unverified),null);
});
test('request identity context stays isolated during concurrent calls',async()=>{
 const a=new Request('https://app.test/a'),b=new Request('https://app.test/b');
 const result=await Promise.all([a,b].map(r=>withAuthRequest(r,async()=>{await Promise.resolve();return currentAuthRequest()?.url})));
 assert.deepEqual(result,[a.url,b.url]);assert.equal(currentAuthRequest(),undefined);
});
