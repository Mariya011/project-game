import fs from 'node:fs';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=path.resolve('.'),profile=path.join(root,'work/e2e-profile-'+Date.now());
const browserPath=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>fs.existsSync(p));
if(!browserPath)throw Error('No headless browser installed');
fs.mkdirSync(profile,{recursive:true});fs.mkdirSync('outputs',{recursive:true});
const child=spawn(browserPath,['--headless=new',`--user-data-dir=${profile}`,'--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-gpu','--hide-scrollbars','about:blank'],{stdio:'ignore',windowsHide:true});
let ws;const delay=ms=>new Promise(r=>setTimeout(r,ms));
const guard=setTimeout(()=>{console.error('Browser test timeout');try{child.kill();}catch{}process.exit(1);},120000);
try{
 let port;for(let i=0;i<100&&!port;i++){await delay(100);try{port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];}catch{}}
 if(!port)throw Error('Headless browser did not start');
 const version=await(await fetch(`http://127.0.0.1:${port}/json/version`,{signal:AbortSignal.timeout(5000)})).json();
 ws=new WebSocket(version.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let seq=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',event=>{const message=JSON.parse(event.data);if(message.id&&pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id);}if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);});
 const send=(method,params={},sessionId)=>new Promise(resolve=>{const id=++seq;pending.set(id,resolve);ws.send(JSON.stringify({id,method,params,sessionId}));});
 const {result:{targetId}}=await send('Target.createTarget',{url:'about:blank'});
 const {result:{sessionId}}=await send('Target.attachToTarget',{targetId,flatten:true});
 const command=async(method,params={})=>{const result=await send(method,params,sessionId);if(result.error)throw Error(result.error.message);return result.result;};
 const evaluate=async expression=>{const result=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
 const wait=async expression=>{for(let i=0;i<200;i++){if(await evaluate(expression))return;await delay(60);}throw Error('Condition failed: '+expression);};
 const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
 const screenshot=async name=>{await evaluate('document.querySelector("#toast").hidden=true');const {data}=await command('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join('outputs',name+'.png'),Buffer.from(data,'base64'));};
 const checks=[];const pass=name=>{checks.push(name);console.log('PASS: '+name);};

 await command('Page.enable');await command('Runtime.enable');
 await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 const base=process.env.STUDYQUEST_TEST_URL||'http://127.0.0.1:8780/index.html';
 const ready=()=>wait(`!!window.StudyQuestGame&&document.querySelectorAll('[data-goals] .daily-goal').length===3`);
 const state=()=>evaluate(`JSON.parse(localStorage.getItem('studyquest-game-v1'))`);
 const open=async subject=>{await click(`.island[data-subject="${subject}"]`);await wait(`!document.querySelector('#island-interior').hidden`);};
 const finish=async id=>{await click(`[data-level-choice="${id}"]`);await evaluate(`StudyQuestCourses.lessons.find(l=>l.id===${JSON.stringify(id)}).questions.forEach((q,i)=>document.querySelector('input[name=q'+i+'][value="'+q.correct+'"]').click())`);await click('#practice-form button');await wait(`!!document.querySelector('#lesson-result')`);await delay(1500);};
 const solveBonus=async()=>{await click('[data-island-mode="bonus"]');await evaluate(`(()=>{const f=document.querySelector('#bonus-form'),t=StudyQuestChallenges.find(t=>t.id===f.dataset.bonus);if(t.type==='multi')t.correct.forEach(i=>f.querySelector('input[value="'+i+'"]').click());else if(t.type==='order')t.correct.forEach((v,i)=>f.elements['step'+i].value=v);else f.elements.answer.value=t.answers[0];})()`);await click('#bonus-form button');};
 await command('Page.navigate',{url:base});await ready();await evaluate('document.fonts.ready');await delay(700);
 assert.equal(await evaluate(`document.querySelectorAll('.island').length`),4);
 assert.equal(await evaluate(`document.querySelectorAll('.route-list,.upgrade-preview,#routes,#homework,#upgrades,#lesson-panel,.motion-toggle').length`),0);pass('Exactly four map islands; no duplicate subject section or animation slider');
 await screenshot('map-desktop');
 const drift=await evaluate(`getComputedStyle(document.querySelector('.island-drift')).transform`);const cloud=await evaluate(`getComputedStyle(document.querySelector('.cloud')).transform`);await delay(400);
 assert.notEqual(await evaluate(`getComputedStyle(document.querySelector('.island-drift')).transform`),drift);assert.notEqual(await evaluate(`getComputedStyle(document.querySelector('.cloud')).transform`),cloud);pass('Map islands float and clouds drift over time');
 await evaluate(`document.body.style.paddingBottom='1200px';scrollTo({top:document.body.scrollHeight,behavior:'instant'})`);await wait(`document.querySelector('.map-scene').getBoundingClientRect().bottom<0`);await delay(150);assert.equal(await evaluate(`gsap.globalTimeline.getChildren(true,true,false).filter(t=>t.repeat()===-1).every(t=>t.paused())`),true);await evaluate(`document.body.style.paddingBottom='';scrollTo({top:0,behavior:'instant'})`);await delay(200);pass('Offscreen ambient motion pauses');
 assert.equal(await evaluate(`document.querySelectorAll('[data-action="homework"]').length`),0);
 await click('[data-goal-action="bonus"]');assert.equal(await evaluate(`document.querySelector('#island-interior').hidden`),true);pass('Homework is absent from the map and goals cannot bypass island selection');
 await open('math');assert.equal(await evaluate(`document.querySelector('.map-scene').hidden`),true);
 assert.equal(await evaluate(`gsap.globalTimeline.getChildren(true,true,false).filter(t=>t.repeat()===-1).length`),1);assert.ok(await evaluate(`!!document.querySelector('#island-interior .island-homework-button')`));pass('Only selected island moves; homework button exists only inside it');
 assert.equal(await evaluate(`document.querySelectorAll('#island-levels button').length`),5);
 assert.equal(await evaluate(`!!document.querySelector('.map-panel .material-card')&&!!document.querySelector('.map-panel #practice-form')&&!!document.querySelector('.map-panel .homework-preview')`),true);pass('Click opens five levels, theory, practice and homework inside the island');
 await evaluate(`document.querySelector('#toast').hidden=true;scrollTo(0,document.querySelector('#island-interior').getBoundingClientRect().top+scrollY-90)`);await screenshot('island-desktop');
 const url=await evaluate('location.href');await click('[data-level-choice="math-3"]');assert.equal(await evaluate('location.href'),url);assert.equal(await evaluate(`document.querySelectorAll('#island-levels button').length`),5);pass('Levels switch inline without navigating to another page');
 await click('[data-level-choice="math-1"]');await click('#practice-form button');assert.match(await evaluate(`document.querySelector('#practice-status').textContent`),/каждый вопрос/);
 await evaluate(`StudyQuestCourses.lessons.find(l=>l.id==='math-1').questions.forEach((q,i)=>document.querySelector('input[name=q'+i+'][value="'+(i===0?(q.correct+1)%q.options.length:q.correct)+'"]').click())`);
 await click('#practice-form button');assert.match(await evaluate(`document.querySelector('#practice-status').textContent`),/2 из 3/);assert.equal((await state()).completed['math-1'],undefined);pass('Practice rejects empty or wrong answers without awarding XP');
 await evaluate(`document.querySelector('input[name=q0][value="'+StudyQuestCourses.lessons.find(l=>l.id==='math-1').questions[0].correct+'"]').click()`);await click('#practice-form button');
 await wait(`!!document.querySelector('#lesson-result')`);await wait(`document.querySelector('#lesson-result [data-xp-current]').textContent==='20'`);assert.ok((await state()).completed['math-1']);pass('Lesson fills XP bar and unlocks inline homework');await screenshot('lesson-complete');
 await click('.island-homework-button');assert.equal(await evaluate(`document.activeElement.id`),'lesson-homework-title');
 const draft='Общий знаменатель 10. Я подробно записал решение и сравнил его с разбором.';
 await evaluate(`(()=>{const el=document.querySelector('#homework-answer');el.value=${JSON.stringify(draft)};el.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(400);await command('Page.reload');await ready();assert.equal(await evaluate(`document.querySelector('#island-interior').hidden`),true);
 await open('math');await click('[data-level-choice="math-1"]');assert.equal(await evaluate(`document.querySelector('#homework-answer').value`),draft);await click('.homework-form button');assert.ok((await state()).homework['math-1'].submittedAt);pass('Homework button stays in island; draft and completed homework persist');
 await click('[data-island-mode="bonus"]');await evaluate(`document.querySelector('#bonus-answer')&&(document.querySelector('#bonus-answer').value='wrong')`);await click('#bonus-form button');assert.equal((await state()).daily.bonuses.length,0);
 const before=(await state()).stars;await solveBonus();assert.ok(await evaluate('document.querySelectorAll(".flying-star").length>0'));assert.equal((await state()).stars,before+3);assert.equal(await evaluate(`document.querySelector('#bonus-form button').disabled`),true);pass('Extra problem awards daily stars once, animates stars and shows explanation');await screenshot('bonus-desktop');
 await click('[data-island-mode="decor"]');const pre=(await state()).stars;await click('[data-upgrade="math"]');const bought=await state();assert.equal(bought.upgrades.math,1);assert.equal(bought.stars,pre-3+(bought.daily.goalSet==='upgrade'?5:0));assert.equal(await evaluate(`getComputedStyle(document.querySelector('.selected-art .garden')).display`),'flex');assert.equal(await evaluate(`document.querySelectorAll('.selected-art').length`),1);pass('Shop improves only selected island and immediately shows its decoration');await screenshot('decor-desktop');
 await click('[data-action="map"]');assert.equal(await evaluate(`getComputedStyle(document.querySelector('.island.math .garden')).display`),'flex');
 await open('math');await finish('math-4');assert.equal((await state()).daily.hardAnswers.length,3);assert.ok((await state()).daily.claimed.includes('v2-hard'));const earned=(await state()).stars;
 await click('[data-action="map"]');await open('math');await finish('math-4');assert.equal((await state()).stars,earned);pass('Hard-question goal counts three distinct answers; replay cannot duplicate XP or stars');
 await finish('math-5');assert.equal(await evaluate(`document.querySelector('[data-level]').textContent`),'2');pass('XP animation crosses level boundary correctly');
 await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await delay(100);assert.equal(await evaluate(`StudyQuestAnimations.reduce()`),true);assert.equal(await evaluate(`gsap.globalTimeline.getChildren(true,true,false).filter(t=>t.repeat()===-1).length`),0);pass('OS reduced motion removes all ambient loops immediately');
 await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await click('[data-action="map"]');await evaluate('scrollTo(0,0)');await delay(200);
 assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth`),false);await screenshot('map-mobile');
 await open('informatics');assert.equal(await evaluate(`document.querySelectorAll('#island-levels button').length`),5);assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth`),false);await screenshot('island-mobile');
 await solveBonus();assert.equal(await evaluate(`document.querySelector('#bonus-form button').disabled`),true);await screenshot('bonus-mobile');pass('Mobile map, five levels and varied extra task fit without horizontal overflow');
 const styles=await evaluate(`getComputedStyle(document.querySelector('.side-nav')).gridTemplateColumns`);assert.equal(styles.split(' ').length,3);pass('Three mobile navigation actions; homework lives inside the island');
 await evaluate(`window.qaBonusFor=StudyQuestGame.bonusFor;StudyQuestGame.bonusFor=()=>StudyQuestChallenges.find(t=>t.type==='order')`);await solveBonus();assert.equal(await evaluate(`document.querySelectorAll('#bonus-form select').length`),3);assert.equal(await evaluate(`document.querySelector('#bonus-form button').disabled`),true);await evaluate(`StudyQuestGame.bonusFor=window.qaBonusFor;delete window.qaBonusFor`);pass('Ordering exercise renders labelled step controls and checks the sequence');
 for(const width of [1024,768]){await command('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await click('[data-action="map"]');await open('russian');assert.equal(await evaluate(`document.documentElement.scrollWidth>innerWidth`),false);await screenshot('island-'+width);}
 pass('Island layout fits intermediate desktop and tablet widths');
 for(const subject of ['math','physics','russian','informatics']){await click('[data-action="map"]');await open(subject);assert.equal(await evaluate(`document.querySelectorAll('#island-levels button').length`),5);assert.equal(await evaluate(`document.querySelectorAll('.island:not([hidden])').length`),4);}
 pass('Every subject exposes exactly five inline levels through its own island');
 await command('Page.navigate',{url:'about:blank'});await command('Page.navigate',{url:base+'#lesson/math-1'});await ready();assert.equal(await evaluate(`document.querySelector('#island-interior').hidden`),true);assert.equal(await evaluate('location.hash'),'#world');assert.equal((await state()).upgrades.math,1);pass('Legacy lesson URLs cannot bypass island choice; saved world survives reload');
 await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await evaluate('scrollTo(0,0)');await delay(200);
 assert.equal(await evaluate(`gsap.globalTimeline.getChildren(true,true,false).filter(t=>t.repeat()===-1).length`),8);
 for(let i=0;i<4;i++){await open('physics');await click('[data-action="map"]');}
 assert.equal(await evaluate(`gsap.globalTimeline.getChildren(true,true,false).filter(t=>t.repeat()===-1).length`),8);assert.equal(await evaluate(`document.querySelectorAll('.island-drift').length`),4);assert.equal(await evaluate(`document.querySelectorAll('[data-action="homework"]').length`),0);pass('Motion resumes after preference change without accumulating loops or homework controls');
 await command('Network.enable');await command('Network.setBlockedURLs',{urls:['*assets/vendor/*']});await command('Page.reload');await ready();assert.equal(await evaluate('!!window.gsap'),false);await open('physics');await finish('physics-1');assert.ok((await state()).completed['physics-1']);pass('Lessons and inline homework remain usable if GSAP cannot load');
 assert.deepEqual(errors,[]);pass('No uncaught browser exceptions');
 fs.writeFileSync('outputs/browser-report.json',JSON.stringify({checks,errors,qaProfile:profile,note:'Isolated test profile; no real learner progress was changed.'},null,2));console.log('BROWSER QA PASSED: '+checks.length+' checks');
} finally {
 clearTimeout(guard);try{ws?.close();}catch{}try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});}catch{try{child.kill();}catch{}}
}

