const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../courses.js'),G=require('../game.js');
const day='2026-11-19';
test('20 complete lessons: five per subject with valid questions and homework',()=>{
  assert.equal(C.lessons.length,20);assert.equal(new Set(C.lessons.map(l=>l.id)).size,20);
  for(const subject of C.subjects){assert.equal(C.lessons.filter(l=>l.subject===subject.id).length,5);}
  assert.ok(C.subjects.some(s=>s.id==='informatics'));assert.ok(!C.subjects.some(s=>s.name==='Естествознание'));
  for(const l of C.lessons){assert.equal(l.theory.length,3);assert.ok(l.homework.length>50);assert.ok(l.sample.length>30);assert.equal(l.questions.length,3);for(const q of l.questions){assert.ok(q.correct>=0&&q.correct<q.options.length);assert.ok(q.explanation.length>20);}assert.ok(C.difficulty[l.difficulty]);}
});
test('XP is difficulty-based and cannot be farmed by repeating a lesson',()=>{
  const state=G.create(day);const result=G.complete(state,'math-1',true,day);assert.equal(result.xp,20);assert.equal(G.totalXp(state),20);assert.ok(state.homework['math-1']);assert.equal(state.stars,3);
  const repeat=G.complete(state,'math-1',false,day);assert.equal(repeat.xp,0);assert.equal(repeat.awarded.length,0);assert.equal(G.totalXp(state),20);assert.equal(state.daily.lessons.length,1);assert.equal(state.stars,3);
  assert.equal(G.complete(state,'math-5',true,day).xp,70);
});
test('level boundaries roll over with increasing thresholds',()=>{
  assert.deepEqual(G.levelInfo(99),{level:1,current:99,threshold:100,fraction:.99});
  assert.deepEqual(G.levelInfo(100),{level:2,current:0,threshold:150,fraction:0});
  assert.equal(G.levelInfo(250).level,3);
  const state=G.create(day);C.lessons.forEach(l=>G.complete(state,l.id,true,day));assert.equal(G.totalXp(state),780);assert.equal(G.levelInfo(780).level,5);assert.equal(G.levelInfo(780).current,80);
});
test('goals award once per day, persist after reload, and rotate by date',()=>{
  const state=G.create(day);G.complete(state,'math-1',true,day);const stars=state.stars;
  const loaded=G.normalize(JSON.parse(JSON.stringify(state)),day);assert.equal(loaded.stars,stars);assert.equal(G.complete(loaded,'math-1',true,day).awarded.length,0);
  const next='2026-11-20';G.rollover(loaded,next);assert.equal(loaded.daily.lessons.length,0);assert.equal(G.totalXp(loaded),20);const result=G.complete(loaded,'math-1',true,next);assert.equal(result.xp,0);assert.ok(result.awarded.some(g=>g.id==='first'));assert.equal(loaded.daily.lessons.length,1);
  assert.notDeepEqual(G.goals(G.create(day),day).map(g=>g.id),G.goals(G.create(next),next).map(g=>g.id));
});
test('homework requires a completed lesson and a meaningful answer',()=>{
  const state=G.create(day);assert.throws(()=>G.saveDraft(state,'math-1','answer'));G.complete(state,'math-1',true,day);G.saveDraft(state,'math-1','short');assert.throws(()=>G.submitHomework(state,'math-1',day));
  G.saveDraft(state,'math-1','Общий знаменатель 10, сумма равна 1/2. Остаток пиццы 3/8.');G.submitHomework(state,'math-1',day);assert.equal(state.daily.homework.length,1);const stars=state.stars;G.submitHomework(state,'math-1',day);assert.equal(state.daily.homework.length,1);assert.equal(state.stars,stars);
  const loaded=G.normalize(JSON.parse(JSON.stringify(state)),day);assert.equal(loaded.homework['math-1'].draft,state.homework['math-1'].draft);assert.ok(loaded.homework['math-1'].submittedAt);
});
test('upgrades spend stars atomically, cannot go negative or exceed tier 3',()=>{
  const state=G.create(day);assert.throws(()=>G.buy(state,'math'));assert.equal(state.stars,0);
  G.complete(state,'math-1',true,day);assert.equal(state.stars,3);G.buy(state,'math');assert.equal(state.stars,0);assert.equal(state.upgrades.math,1);assert.throws(()=>G.buy(state,'math'));assert.equal(state.upgrades.math,1);
  state.stars=16;G.buy(state,'math');G.buy(state,'math');assert.equal(state.stars,0);assert.equal(state.upgrades.math,3);assert.throws(()=>G.buy(state,'math'));
});
test('malformed or stale saves are normalized without phantom XP',()=>{
  const state=G.normalize({stars:-8,completed:{bad:{at:day}},upgrades:{math:99},daily:{day:'2000-01-01',claimed:['first']}} ,day);
  assert.equal(state.stars,0);assert.equal(G.totalXp(state),0);assert.equal(state.upgrades.math,3);assert.equal(state.daily.claimed.length,0);
  assert.deepEqual(G.normalize(null,day),G.create(day));
});
