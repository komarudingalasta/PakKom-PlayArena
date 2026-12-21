import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
test('preview excludes production config and includes runtime assets',()=>{
 const tmp=mkdtempSync(join(tmpdir(),'playarena-preview-'));
 try{
 const cfg=join(tmp,'config.json'),out=join(tmp,'site');
 const config={apiKey:'test-key',authDomain:'demo-preview.firebaseapp.com',databaseURL:'https://demo-preview-default-rtdb.asia-southeast1.firebasedatabase.app',projectId:'demo-preview',appId:'test-app'};
 const run=()=>spawnSync(process.execPath,['scripts/build-preview.mjs',cfg,out],{encoding:'utf8'});
 writeFileSync(cfg,JSON.stringify({...config,projectId:'pakkom-quizbuzz'}));
 assert.notEqual(run().status,0);assert.equal(existsSync(out),false);
 writeFileSync(cfg,JSON.stringify(config));
 const result=run();assert.equal(result.status,0,result.stderr);
 for(const file of ['index.html','app.js','style.css','sw.js','manifest.json','src','assets','sounds'])assert.ok(existsSync(join(out,file)),file);
 assert.ok(readdirSync(join(out,'sounds')).length>0);
 assert.ok(!readFileSync(join(out,'firebase-config.js'),'utf8').includes('pakkom-quizbuzz'));
 assert.equal(existsSync(join(out,'database.rules.json')),false);
 assert.notEqual(run().status,0);
 }finally{rmSync(tmp,{recursive:true,force:true})}
});
