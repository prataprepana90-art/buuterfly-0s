import vm from 'node:vm';
import fs from 'node:fs';
const env={};
vm.runInNewContext(fs.readFileSync(new URL('./public/my-feature.js',import.meta.url),'utf8'),env);
let passed=0;
for(const [sample,total,activeDays] of [[[2,0,1,3,0,0,4],10,4],[[0,0,0,0,0,0,0],0,0],[[],0,0],[[1,1,1],3,3]]){
  const result=env.weeklyStats(sample);
  if(result?.total===total && result?.activeDays===activeDays)passed++;
  else console.log({sample,expected:{total,activeDays},result});
}
console.log(passed+'/4 examples passed. '+(passed===4?'Refresh the Learning Lab with Ctrl+F5.':'Edit public/my-feature.js and try again.'));
