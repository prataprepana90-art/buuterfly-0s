import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const env={state:{},dateKey:()=> '2026-12-12',change:f=>f(),tell:()=>{},esc:String,section:(a,b)=>b,blank:String,$:()=>({value:'I tried summing'})};
vm.runInNewContext(fs.readFileSync(new URL('../public/my-feature.js',import.meta.url),'utf8'),env);
vm.runInNewContext(fs.readFileSync(new URL('../public/learning.js',import.meta.url),'utf8'),env);
test('attempt, optional hint, self-check, notebook and retest',()=>{
 assert.match(env.learning(),/Loops/);
 env.labAction('begin','core0');
 assert.doesNotMatch(env.learning(),/150 minutes/);
 env.labAction('clue');
 env.labForm('attempt',{answer:'150 minutes'});
 assert.match(env.learning(),/five active/);
 env.labForm('grade',{result:'pass',link:'weekly tracker'});
 assert.match(env.learning(),/weekly tracker/);
 assert.equal(env.state.lab.history[0].due,'2026-12-13');
});
test('spacing, early repeats, year and leap day boundaries',()=>{
 const a=env.advance(null,'2026-12-31','pass',0);
 assert.equal(a.due,'2027-01-02');
 assert.equal(env.advance(a,'2027-01-01','pass',0).level,1);
 assert.equal(env.advance(a,a.due,'pass',0).due,'2027-01-06');
 assert.equal(env.advance(null,'2028-02-28','retry',0).due,'2028-02-29');
});
