// BUTTERFLY-OS • Learning Lab v1
// Edit these examples to connect what you learn to what you build.
const coreCards = [
 ['Loops & totals','A week has study minutes [25, 0, 50, 35, 0, 30, 10]. Write a loop to find total minutes and active days.','What two values must survive each iteration?','Start both at zero. Only increase the day counter when minutes exceed zero.','150 minutes across five active days. Check that an empty week gives two zeros.','Build a weekly summary that also reports the longest day.'],
 ['Digital logic','When should the timer award credit? Use the conditions focus mode, finished and already counted. Write the Boolean expression.','Which condition prevents double counting?','Combine two positive conditions and one negation.','focus AND finished AND NOT counted. Try a break, an unfinished session and a duplicate.','Test all eight input combinations for the timer.'],
 ['Arrays & averages','Scores are [4, 3, missing, 5] out of five. How would you calculate the average without treating absence as failure?','What should the denominator count?','Keep valid zeros. Skip only missing results.','12 divided by 3 is 4. If all are missing, display no data.','Add a rolling average and test a zero score.'],
 ['Sets & connections','Two topics have tags {C, loops, arrays} and {Python, loops, arrays}. Compute shared tags divided by all distinct tags.','Draw two overlapping circles.','Count shared tags once in the union.','2 shared and 4 distinct gives 0.5. Decide how to handle two empty sets.','Use tag overlap to recommend a related topic.'],
 ['Probability & evidence','You solved 3 of 4 unaided retests and 12 of 20 hinted attempts. Calculate the rates. Does this prove hints hurt?','Compare the problems as well as the percentages.','Harder questions may prompt more hint requests.','75% and 60%. Different difficulty and small samples prevent that causal conclusion.','Design a comparison with matched question difficulty.']
].map(([topic,question,h1,h2,check,build],i)=>({id:'core'+i,topic,question,h1,h2,check,build}));

// Each level needs an unassisted success on a later day.
// Early repeats are practice only. Change the intervals and run the tests.
function advance(previous, day, result, hints){
  const intervals=[1,2,4,7,14,30];
  if(previous && previous.due>day) return {level:previous.level,due:previous.due,early:true};
  const level=result==='pass' && hints===0 ? Math.min(5,(previous?.level||0)+1) : 0;
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+intervals[level]);
  return {level,due:d.toISOString().slice(0,10),early:false};
}

function labData(){
  return state.lab??={cards:[],history:[],active:null};
}
function learning(){
  const {cards,history,active}=labData(), today=dateKey();
  const latest=c=>history.find(h=>h.id===c.id);
  const all=[...cards,...coreCards].map(c=>({...c,last:latest(c)}));
  const due=all.filter(c=>c.last?.due<=today).sort((a,b)=>a.last.due.localeCompare(b.last.due));
  const current=all.find(c=>c.id===active?.id);
  const next=due[0]||all.find(c=>!c.last);
  const tests=history.filter(h=>h.retest&&!h.early);
  const solo=tests.filter(h=>h.result==='pass'&&!h.hints).length;
  const button=(id,title)=>`<button class="primary" data-act="begin" data-id="${esc(id)}">${title}</button>`;
  const intro=`<div class="labhero"><small>BUTTERFLY-OS &nbsp; / &nbsp; LEARNING LAB &nbsp; • &nbsp; V1</small>
  <h1>${current?esc(current.topic):'What can you solve on your own?'}</h1>
  <p>${current?'Try first. Ask for a clue if you get stuck.':next?'Up next · '+esc(next.topic):'Reviews are up to date. Try a new problem or take a break.'}</p>
  ${!current&&next?button(next.id,next.last?'Start retest →':'Try this problem →'):''}</div>
  <div class="labstats"><div><strong>${due.length}</strong>Due now</div><div><strong>${history.length}</strong>Attempts</div><div><strong>${solo} / ${tests.length}</strong>Unaided passes on due retests</div></div>`;
  if(current){
    const a=active,c=current;
    return intro+section(a.stage==='review'?'Check your reasoning':'Your attempt',`
      <p>${esc(c.question)}</p>
      ${a.hints?'<p>Hint 1 · '+esc(c.h1)+'</p>':''}${a.hints>1?'<p>Hint 2 · '+esc(c.h2)+'</p>':''}
      ${a.stage==='review'?`<div class="entry">${esc(a.answer)}</div><p><b>Self-check</b> · ${esc(c.check)}</p>
      <p><b>Build challenge</b> · ${esc(c.build)}</p>
      <form class="editor" data-form="grade"><label>How did your original answer compare?<select name="result" required><option value="">Choose a result</option><option value="pass">Correct</option><option value="partial">Partly correct</option><option value="retry">Need another try</option></select></label>
      <label>What connects this to another concept or feature?<textarea name="link" required maxlength="600" placeholder="I can apply this to…"></textarea></label>
      <button class="primary">Record result and schedule review</button></form>`:
      `<form class="editor" data-form="attempt"><textarea name="answer" required maxlength="2000" placeholder="Explain your approach or write pseudocode.">${esc(a.answer)}</textarea>
      <button class="primary">Compare with self-check</button>
      ${a.hints<2?'<button type="button" class="iconbtn" style="width:auto" data-act="clue">Save attempt and reveal hint '+(a.hints+1)+'</button>':''}</form>`}
      <p class="muted">${c.last?.due>today?'Early practice keeps the current review date.':'Hinted or incomplete answers return tomorrow. Independent passes extend the interval.'}</p>
      <button data-act="abandon" class="iconbtn" style="width:auto">Discard attempt</button>`);
  }
  return intro+myFeature(history,today)+section('Practice queue',all.map(c=>`<div class="listrow"><div class="grow"><b>${esc(c.topic)}</b><small>${c.last?'Review '+esc(c.last.due)+' · '+esc(c.build):'New problem'}</small></div>${button(c.id,c.last?.due>today?'Practise':'Start')}</div>`).join(''))+
  section('Add your own problem',`<details><summary>+ Turn a class topic into a challenge</summary><form class="editor" data-form="newCard">${Object.entries({topic:'Topic',question:'Question',h1:'First clue',h2:'Second clue',check:'Answer or assessment criteria',build:'How could this improve Butterfly?' }).map(([k,t])=>`<label>${t}<input required name="${k}" maxlength="400"></label>`).join('')}<button class="primary">Save problem</button></form></details>`)+
  section('Research notebook',history.map(h=>`<details class="entry"><summary>${esc(h.day)} · ${esc(h.topic)} · ${esc(h.result)} · ${h.hints} hints ${h.early?'· early practice':''}</summary><p>${esc(h.answer)}</p><p>Connection · ${esc(h.link)}</p><small>Review scheduled for ${esc(h.due)} · rules v1</small></details>`).join('')||blank('Your attempts and connections will appear here.'),'Self-rated results measure performance on these questions. A repeat may reflect memory. Try a fresh problem to check transfer.');
}
function labAction(action,id){
  const data=labData();
  if(action==='begin')change(()=>data.active={id,hints:0,answer:'',stage:'try'});
  if(action==='abandon'&&confirm('Discard this unfinished attempt?'))change(()=>data.active=null);
  if(action==='clue'){
    const text=$('[name=answer]').value.trim();
    if(!text)return tell('Write what you tried first.',true);
    change(()=>{data.active.answer=text;data.active.hints++});
  }
}
function labForm(kind,v){
  const data=labData(),a=data.active;
  if(Object.values(v).some(t=>!t.trim()))return tell('Complete the empty fields first.',true);
  if(kind==='newCard')return change(()=>data.cards.unshift({...v,id:uuid()}));
  if(kind==='attempt')return change(()=>{a.answer=v.answer;a.stage='review'});
  if(kind==='grade'){
    const c=[...data.cards,...coreCards].find(x=>x.id===a.id);
    const prior=data.history.find(x=>x.id===a.id),day=dateKey();
    const review=advance(prior,day,v.result,a.hints);
    change(()=>{
      data.history.unshift({...a,...v,...review,topic:c.topic,day,retest:!!prior,rule:1});
      data.active=null;
    });
    tell('Review date · '+review.due);
  }
}

function myFeature(history,today){
  const counts=Array.from({length:7},(_,i)=>{
    const day=new Date(today+'T12:00:00Z');
    day.setUTCDate(day.getUTCDate()-6+i);
    return history.filter(h=>h.day===day.toISOString().slice(0,10)&&h.result==='pass'&&!h.hints&&!h.early).length;
  });
  try{
    const stats=weeklyStats(counts);
    if(stats)return section('Your feature · Last seven days',esc(stats.total)+' unaided passes across '+esc(stats.activeDays)+' active days.');
  }catch{}
  return section('Your first code change','Open public/my-feature.js and turn these seven daily counts into a weekly summary. Run node workshop.js to check your work.','Unaided passes, oldest first · '+counts.join(' • '));
}
