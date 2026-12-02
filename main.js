/* Всё обучение живёт внутри выбранного острова. Переходов на страницы уроков нет. */
(async () => {
  'use strict';
  const C=window.StudyQuestCourses,G=window.StudyQuestGame,A=window.StudyQuestAnimations;
  const account=window.StudyQuestAccount;
  if(account)await account.ready;
  const KEY=account?.progressKey||'studyquest-game-v1', $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  function guestAction(action,anchor=null){
    if(account&&!account.account)document.dispatchEvent(new CustomEvent('studyquest:guest-action',{detail:{action,anchor}}));
  }
  const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const subjectOf=id=>C.subjects.find(s=>s.id===id),lessonOf=id=>C.lessons.find(l=>l.id===id),diff=l=>C.difficulty[l.difficulty];
  const sessions=new Map();let state,selected=null,levelId=null,mode='levels',activeTool='map',toastTimer;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function warn(text){$('#storage-warning').hidden=false;$('#storage-warning').textContent=text;}
  try{state=G.normalize(JSON.parse(localStorage.getItem(KEY)));}catch{state=G.create();warn('Не удалось прочитать сохранение. Новый прогресс начнёт сохраняться после следующего действия.');}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{warn('Браузер не смог сохранить прогресс. Не закрывай страницу: разреши хранилище или освободи место.');return false;}}
  function notify(text){clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=text;A.toast();toastTimer=setTimeout(()=>{$('#toast').hidden=true;},5500);}
  function xpMarkup(){return `<div class="xp-label"><span>Уровень <b data-level>1</b></span><strong><span data-xp-current>0</span> / <span data-xp-threshold>100</span> XP</strong></div><div class="xp-track" data-xp-bar role="progressbar" aria-label="Прогресс уровня" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-xp-fill></span></div>`;}
  function session(id){if(!sessions.has(id))sessions.set(id,{answers:{},attempts:0,passed:false,result:null});return sessions.get(id);}
  function goalsMarkup(){return G.goals(state).map(goal=>`<div data-goal-id="${goal.id}" data-goal-progress="${goal.value/goal.target}" class="daily-goal ${goal.claimed?'goal-done':''}"><span class="goal-check" aria-hidden="true">${icon(goal.claimed?'check':'flag')}</span><div><strong>${esc(goal.title)}</strong><p>${esc(goal.description)}</p><div class="goal-footer"><span>${goal.claimed?'Выполнено':`${goal.value} / ${goal.target}`}</span><span class="star-reward">${icon('star')} ${goal.reward}</span></div><div class="goal-track" aria-hidden="true"><span style="transform:scaleX(${goal.value/goal.target})"></span></div>${goal.claimed?'':`<button class="goal-action" data-goal-action="${goal.action}" type="button">К задаче ${icon('arrow')}</button>`}</div></div>`).join('');}
  function renderAchievements(){const ids=Object.keys(state.completed),items=[{name:'Первопроходец',text:'Пройди первый урок',icon:'flag',done:ids.length>0},{name:'На отлично',text:'Реши практику с первой проверки',icon:'star',done:ids.some(id=>state.completed[id].firstTry)},{name:'Новые горизонты',text:'Исследуй уроки трёх предметов',icon:'compass',done:new Set(ids.map(id=>lessonOf(id)?.subject)).size>=3}];$('#achievement-total').textContent=`${items.filter(a=>a.done).length} из 3 наград`;$('#achievement-list').innerHTML=items.map(a=>`<div class="${a.done?'achievement-unlocked':''}"><span class="achievement-icon">${icon(a.icon)}</span><h3>${a.name}</h3><p>${a.text}</p><span class="locked-caption">${a.done?'Открыто':'Пока закрыто'}</span></div>`).join('');}
  function renderLevels(){if(!selected||!$('#island-levels'))return;$('#island-levels').innerHTML=C.lessons.filter(l=>l.subject===selected).map((l,i)=>`<button class="level-choice ${l.id===levelId&&mode==='levels'?'is-selected':''}" type="button" data-level-choice="${l.id}" aria-pressed="${l.id===levelId&&mode==='levels'}"><span class="level-index">${state.completed[l.id]?icon('check'):i+1}</span><span><strong>${esc(l.title)}</strong><small>${diff(l).name} · ${diff(l).xp} XP</small></span></button>`).join('');}
  function renderGlobals(xp=G.totalXp(state)){
    const previousGoals=new Map($$('[data-goal-id]').map(el=>[el.dataset.goalId,+el.dataset.goalProgress]));
    $$('[data-stars]').forEach(el=>{el.textContent=state.stars;});$$('[data-completed-count]').forEach(el=>{el.textContent=Object.keys(state.completed).length;});
    $$('[data-goals]').forEach(el=>{el.innerHTML=goalsMarkup();});$$('[data-daily-date]').forEach(el=>{el.textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});});
    $$('.island').forEach(island => {
      const subject = island.dataset.subject;
      paintIsland(island, subject);
      island.setAttribute('aria-label', subjectOf(subject).name + ', открыть остров, украшений ' + state.upgrades[subject].length + ' из ' + G.decorations.length);
    });
    if (selected) {
      const done = C.lessons.filter(lesson => lesson.subject === selected && state.completed[lesson.id]).length;
      $$('[data-island-progress]').forEach(label => { label.textContent = done + ' из 5 уровней пройдено'; });
      $$('.selected-art,.shop-island').forEach(art => paintIsland(art, selected));
    }
    renderLevels();renderAchievements();A.paintXp(xp);A.goals(previousGoals);
  }
  function rewardTotal(awarded, earned = 0) {
    return awarded.reduce((sum, goal) => sum + goal.reward, earned);
  }
  function rewards(awarded, origin, earned = 0) {
    const stars = rewardTotal(awarded, earned);
    if (!stars) return;
    const goalMessage = awarded.length > 1 ? 'Цели дня выполнены. ' : awarded.length ? 'Цель дня выполнена. ' : '';
    notify(goalMessage + 'Звёзды +' + stars);
    A.stars(stars, origin);
  }
  function scrollToEl(el,instant=false){if(!el)return;const top=el.getBoundingClientRect().top+scrollY-$('.topbar').getBoundingClientRect().height-22;scrollTo({top:Math.max(0,top),behavior:instant||A.reduce()?'instant':'smooth'});}
  function updateNav(){ $$('.side-nav .nav-link').forEach(link=>{const active=activeTool==='achievements'?link.hash==='#achievements':activeTool==='decor'?link.dataset.action==='decor':link.hash==='#world'&&!link.dataset.action;link.classList.toggle('is-active',active);if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});}
  function setWorldHash(){
    if(location.hash!=='#world'||history.state?.island)history.pushState(null,'','#world');
  }
  function activateWorldTool(tool='map'){
    if(location.hash==='#achievements')setWorldHash();
    activeTool=tool;
  }
  function syncNavFromHash(){
    activeTool=location.hash==='#achievements'?'achievements':'map';
    updateNav();
  }
  function paintIsland(container, subject) {
    const picture = container.querySelector('.island-picture');
    const owned = state.upgrades[subject];
    if (!picture.firstElementChild) {
      picture.innerHTML = G.decorations.map(item => '<span class="island-art-layer art-' + item.id + '"></span>').join('');
    }
    picture.dataset.decorations = owned.join(' ');
    picture.toggleAttribute('data-art-complete', owned.length === G.decorations.length);
  }
  function openIsland(id,saved={}){
    if(!subjectOf(id))return;
    A.stop();
    selected=id;
    mode=['bonus','decor'].includes(saved.mode)?saved.mode:'levels';
    activateWorldTool(mode==='decor'?'decor':'map');
    const levels=C.lessons.filter(lesson=>lesson.subject===id);
    levelId=levels.find(lesson=>lesson.id===saved.level)?.id
      ||levels.find(lesson=>!state.completed[lesson.id])?.id||levels[0].id;
    $('.map-scene').hidden=true;
    $('.map-bottom').hidden=true;
    $('#island-interior').hidden=false;
    renderIsland();
    scrollToEl($('#island-interior'),true);
    $('#island-title').focus({preventScroll:true});
    A.world(false);
  }
  function saveIslandLocation(){
    if(history.state?.island===selected)history.replaceState({island:selected,level:levelId,mode},'');
  }
  function leaveIsland(){
    const previous=selected;
    if(!previous)return null;
    A.stop();
    A.paintXp(G.totalXp(state));
    selected=null;
    levelId=null;
    $('#island-interior').hidden=true;
    $('#island-interior').innerHTML='';
    $('.map-scene').hidden=false;
    $('.map-bottom').hidden=false;
    A.world(true);
    return previous;
  }
  function showMap(instant=false){
    const previous=leaveIsland();
    activeTool='map';
    updateNav();
    scrollToEl($('.map-panel'),instant);
    if(previous)$(`.island[data-subject="${previous}"]`).focus({preventScroll:true});
  }
  function showAchievements(instant=false){
    leaveIsland();
    syncNavFromHash();
    $('#achievements').scrollIntoView({behavior:instant?'instant':'auto'});
  }
  function restoreLocation(){
    if(location.hash==='#achievements'){showAchievements(true);return;}
    if(location.hash==='#world'||!location.hash){
      const saved=history.state;
      if(location.hash==='#world'&&subjectOf(saved?.island)){
        if(saved.island!==selected||saved.level!==levelId||saved.mode!==mode)openIsland(saved.island,saved);
        return;
      }
      if(selected){showMap(true);return;}
    }
    syncNavFromHash();
  }
  function requireIsland(){if(selected)return true;activateWorldTool();updateNav();scrollToEl($('.map-panel'));$('.island')?.focus({preventScroll:true});return false;}
  function renderIsland(){const s=subjectOf(selected);$('#island-interior').innerHTML=`<div class="island-heading"><button type="button" class="back-link" data-action="map">${icon('arrow')} К карте островов</button><div class="island-heading-row"><div><h2 id="island-title" tabindex="-1">${esc(s.name)}</h2><p data-island-progress></p></div><span class="selected-art ${selected}" aria-hidden="true"><span class="island-picture"></span></span></div><div class="island-tabs" role="group" aria-label="Разделы острова"><button type="button" data-island-mode="levels" aria-pressed="${mode==='levels'}">Уровни</button><button type="button" data-island-mode="bonus" aria-pressed="${mode==='bonus'}">Дополнительная задача</button><button type="button" data-island-mode="decor" aria-pressed="${mode==='decor'}">Украшения</button></div></div><div class="island-columns"><nav id="island-levels" class="island-levels" aria-label="Все пять уровней острова"></nav><div id="island-content" class="island-content"></div></div>`;renderLevels();renderContent();renderGlobals();updateNav();}
  function resultMarkup(l,s){if(!s.result)return '';const r=s.result,stars=rewardTotal(r.awarded,r.stars);return `<section class="lesson-result" id="lesson-result" aria-labelledby="result-title"><div class="result-medal">${icon('cup')}</div><h3 id="result-title" tabindex="-1">${r.isNew?'Уровень пройден!':'Отличное повторение!'}</h3><p>${r.xp?`Ты заработал(а) ${r.xp} XP.`:'Опыт за этот уровень уже получен.'}</p><div class="result-rewards"><strong>+${r.xp} XP</strong>${stars?`<strong>${icon('star')} +${stars}</strong>`:''}</div><div class="result-xp">${xpMarkup()}</div><button class="button button-primary" data-action="levels" type="button">К списку уровней ${icon('arrow')}</button></section>`;}
  function renderLevel(){const l=lessonOf(levelId),s=session(l.id);return `<div class="level-content-heading"><h3 id="level-title" tabindex="-1">${esc(l.title)}</h3><p><span class="difficulty difficulty-${l.difficulty}">${diff(l).name}</span> · ${l.minutes} минут · ${diff(l).xp} XP и ${G.lessonStars[l.difficulty]} ★ за первое прохождение</p><button class="lesson-practice-link text-button" data-action="practice" type="button">К практике ${icon('arrow')}</button></div><section class="material-card"><h4>Разберись в теме</h4>${l.theory.map(p=>`<p>${esc(p)}</p>`).join('')}<div class="worked-example"><h4>Разобранный пример</h4><pre>${esc(l.example)}</pre></div></section><section class="practice-card"><h4 id="practice-title" tabindex="-1">Проверь себя</h4><p>Реши все задания. После проверки ошибки можно исправить.</p><form data-practice="${l.id}" id="practice-form" novalidate>${l.questions.map((q,i)=>`<fieldset class="question" id="question-${i}"><legend>${i+1}. ${esc(q.text)}</legend>${q.options.map((answer,j)=>`<label class="answer-option"><input type="radio" name="q${i}" data-question="${i}" value="${j}" ${s.answers[i]===j?'checked':''} ${s.passed?'disabled':''}><span>${esc(answer)}</span></label>`).join('')}<p class="question-feedback" id="feedback-${i}">${s.passed?'Верно. '+esc(q.explanation):''}</p></fieldset>`).join('')}<p id="practice-status" role="status" aria-live="polite">${s.passed?'Все задания решены верно.':''}</p><button class="button button-primary" type="submit" ${s.passed?'disabled':''}>${s.passed?'Практика выполнена':'Проверить ответы'} ${icon('check')}</button></form></section>${resultMarkup(l,s)}`;}
  function renderBonus(){const task=G.bonusFor(selected),done=state.daily.bonuses.includes(task.id);let fields;
    if(task.type==='multi')fields=`<fieldset class="bonus-options"><legend>Выбери все подходящие варианты</legend>${task.options.map((text,i)=>`<label class="answer-option"><input type="checkbox" name="choice" value="${i}" ${done&&task.correct.includes(i)?'checked':''} ${done?'disabled':''}><span>${esc(text)}</span></label>`).join('')}</fieldset>`;
    else if(task.type==='order')fields=`<fieldset class="bonus-options"><legend>Порядок шагов</legend>${task.options.map((text,i)=>`<label class="order-option"><span>${esc(text)}</span><select name="step${i}" required ${done?'disabled':''}><option value="">Шаг…</option>${[1,2,3].map(rank=>`<option value="${rank}" ${done&&task.correct[i]===String(rank)?'selected':''}>${rank}</option>`).join('')}</select></label>`).join('')}</fieldset>`;
    else fields=`<label class="bonus-input-label" for="bonus-answer">Твой ответ</label><input class="bonus-text-input" id="bonus-answer" name="answer" type="text" ${task.type==='number'?'inputmode="decimal"':''} maxlength="120" required value="${done?esc(task.answers[0]):''}" ${done?'disabled':''}>`;
    return `<section class="bonus-card"><div class="level-content-heading"><h3 id="bonus-title" tabindex="-1">${esc(task.title)}</h3><p>Дополнительная задача острова · обновляется каждый день</p></div><p>${esc(task.question)}</p><form id="bonus-form" data-bonus="${task.id}">${fields}<p id="bonus-status" role="status" aria-live="polite">${done?'Верно! '+esc(task.explanation):''}</p><button class="button button-primary" type="submit" ${done?'disabled':''}>${done?'Сегодня решено':'Проверить задачу'} ${icon('check')}</button></form><p class="field-hint">За решение каждой задачи сегодня ты получишь 1 звезду. За первую можно получить ещё звёзды за цель дня.</p></section>`;
  }
  function renderDecor() {
    const owned = state.upgrades[selected];
    const catalogue = G.decorations.map(item => {
      const purchased = owned.includes(item.id);
      const missing = Math.max(0, item.cost - state.stars);
      const action = purchased
        ? `<span class="decoration-owned" tabindex="-1" data-owned-decoration="${item.id}">${icon("check")} На острове</span>`
        : `<button type="button" class="button ${missing ? "button-muted" : "button-primary"}" data-upgrade="${item.id}" aria-label="Купить «${esc(item.name)}» за ${item.cost} ${item.cost === 3 ? "звезды" : "звёзд"}" ${missing ? "disabled" : ""}>${missing ? "Не хватает " + missing + " ★" : "Купить за " + item.cost + " ★"}</button>`;
      return `<li class="decoration-item ${purchased ? "is-owned" : ""}"><span class="decoration-icon">${icon(item.icon)}</span><div class="decoration-copy"><h4>${esc(item.name)}</h4><p>${esc(item.subjects?.[selected] ?? item.description)}</p></div>${action}</li>`;
    }).join("");
    return `<section class="island-decor-shop"><div class="level-content-heading"><h3 tabindex="-1" id="decor-title">Укрась этот остров</h3><p>На острове ${owned.length} из ${G.decorations.length} · Баланс ${state.stars} ★</p></div><div class="shop-island ${selected}" aria-hidden="true"><span class="island-picture"></span></div><ul class="decoration-list">${catalogue}</ul>${owned.length < G.decorations.length ? `<button class="text-button" data-island-mode="bonus" type="button">Заработать звезду за задачу ${icon("arrow")}</button>` : ""}</section>`;
  }
  function renderContent(){if(!selected)return;$('#island-content').innerHTML=mode==='bonus'?renderBonus():mode==='decor'?renderDecor():renderLevel();if(mode==='decor')paintIsland($('.shop-island'),selected);$$('[data-island-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.islandMode===mode)));renderLevels();A.paintXp(G.totalXp(state));A.content();
  }
  function action(name){if(name==='map'){setWorldHash();showMap();return;}if(!requireIsland())return;
    if(name==='practice'){const title=$('#practice-title');scrollToEl(title);title?.focus({preventScroll:true});return;}
    mode=name==='decor'?'decor':name==='bonus'?'bonus':'levels';
    activateWorldTool(mode==='decor'?'decor':'map');
    if(name==='hard')levelId=C.lessons.find(l=>l.subject===selected&&l.difficulty>=3).id;
    saveIslandLocation();
    renderContent();
    const target=innerWidth>760?'#island-interior':name==='levels'?'#island-levels':'#island-content';
    scrollToEl($(target));
    updateNav();
  }
  document.addEventListener('click',event=>{
    const island=event.target.closest('.island');
    if(island){
      event.preventDefault();
      if(location.hash&&location.hash!=='#world')setWorldHash();
      // Остров остаётся внутри карты, но получает отдельную запись для кнопки «Назад».
      history.pushState({island:island.dataset.subject},'','#world');
      openIsland(island.dataset.subject);
      saveIslandLocation();
      guestAction('island:'+island.dataset.subject,$('.island-heading'));
      return;
    }
    const control=event.target.closest('[data-action]');if(control){event.preventDefault();action(control.dataset.action);return;}
    const level=event.target.closest('[data-level-choice]');if(level){A.stop();levelId=level.dataset.levelChoice;mode='levels';activateWorldTool();saveIslandLocation();renderContent();updateNav();scrollToEl($('#level-title'));$('#level-title').focus({preventScroll:true});guestAction('level:'+levelId);return;}
    const tab=event.target.closest('[data-island-mode]');if(tab){action(tab.dataset.islandMode);return;}
    const goal=event.target.closest('[data-goal-action]');if(goal){action(goal.dataset.goalAction);return;}
    const buy = event.target.closest('[data-upgrade]');
    if (buy && !buy.disabled) {
      try {
        const result = G.buy(state, selected, buy.dataset.upgrade);
        save();
        renderGlobals();
        renderContent();
        $('[data-owned-decoration="' + result.id + '"]').focus({ preventScroll:true });
        A.upgrade(selected);
        const stars = rewardTotal(result.awarded);
        notify(result.name + ' теперь на острове.' + (stars ? ' Цель дня выполнена. Звёзды +' + stars : ''));
        if (stars) A.stars(stars, $(".shop-island"));
      } catch (error) { notify(error.message); }
      return;
    }
    const home=event.target.closest('a[href="#world"]');if(home){event.preventDefault();action('map');return;}
    if(event.target.closest('a[href="#achievements"]')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
      event.preventDefault();
      if(location.hash!=='#achievements')history.pushState(null,'','#achievements');
      showAchievements();
    }
  });
  document.addEventListener('change',event=>{const input=event.target.closest('[data-question]');if(input&&levelId){session(levelId).answers[+input.dataset.question]=+input.value;A.answer(input);}});
  document.addEventListener('submit',event=>{
    const practice=event.target.closest('[data-practice]');if(practice){event.preventDefault();const l=lessonOf(practice.dataset.practice),s=session(l.id);if(s.passed)return;
      const answers=l.questions.map((_,i)=>practice.querySelector(`input[name="q${i}"]:checked`));if(answers.some(a=>!a)){$('#practice-status').textContent='Выбери ответ на каждый вопрос.';practice.querySelector(`input[name="q${answers.findIndex(a=>!a)}"]`).focus();return;}
      s.attempts++;const correct=[];l.questions.forEach((q,i)=>{const ok=+answers[i].value===q.correct;s.answers[i]=+answers[i].value;if(ok)correct.push(i);$(`#question-${i}`).classList.toggle('is-correct',ok);$(`#question-${i}`).classList.toggle('is-wrong',!ok);$(`#feedback-${i}`).textContent=(ok?'Верно. ':'Пока неверно. ')+q.explanation;});
      const practiceRewards=G.recordAnswers(state,l.id,correct);
      if(correct.length<l.questions.length){save();renderGlobals();$('#practice-status').textContent=`Верно ${correct.length} из ${l.questions.length}. Исправь ответы и попробуй ещё раз.`;A.feedback(practice,false);rewards(practiceRewards,practice);guestAction('practice:'+l.id,practice.closest('.practice-card'));return;}
      s.passed=true;const result=G.complete(state,l.id,s.attempts===1);result.awarded=[...practiceRewards,...result.awarded];s.result=result;save();renderGlobals(result.before);renderContent();const panel=$('#lesson-result');scrollToEl(panel,true);$('#result-title').focus({preventScroll:true});A.xp(result.before,result.after);A.celebrate(panel);rewards(result.awarded,panel,result.stars);guestAction('practice:'+l.id,panel);return;
    }
    const bonus=event.target.closest('[data-bonus]');if(bonus){event.preventDefault();const task=window.StudyQuestChallenges.find(t=>t.id===bonus.dataset.bonus);const value=task.type==='multi'?[...bonus.querySelectorAll('input[name="choice"]:checked')].map(i=>+i.value):task.type==='order'?task.options.map((_,i)=>bonus.elements['step'+i].value):bonus.elements.answer.value;
      if(task.type==='multi'&&!value.length){$('#bonus-status').textContent='Выбери хотя бы один вариант.';return;}
      const result=G.solveBonus(state,task.id,value);if(!result.correct){$('#bonus-status').textContent='Пока неверно. Попробуй другой ответ — подсказки есть в материалах уровней.';A.feedback(bonus,false);guestAction('bonus:'+task.id,bonus.closest('.bonus-card'));return;}
      save();renderGlobals();renderContent();rewards(result.awarded,$('#island-content'),result.stars);guestAction('bonus:'+task.id,$('.bonus-card'));return;
    }
  });
  function syncMotion(){A.stop();document.documentElement.classList.toggle('motion-off',reduce.matches);A.paintXp(G.totalXp(state));A.refreshMotion();}
  reduce.addEventListener('change',syncMotion);
  addEventListener('popstate',restoreLocation);
  addEventListener('hashchange',restoreLocation);
  addEventListener('pagehide',save);
  addEventListener('storage',event=>{if(event.key===KEY&&event.newValue){try{state=G.normalize(JSON.parse(event.newValue));renderGlobals();if(mode==='decor')renderContent();}catch{warn('Не удалось прочитать прогресс из другой вкладки.');}}});
  setInterval(()=>{if(G.rollover(state)){renderGlobals();if(selected&&mode==='bonus')renderContent();save();notify('Начался новый день — появились новые задачи.');}},60000);
  // Старые ссылки на страницы уроков не обходят выбор острова.
  if(location.hash.startsWith('#lesson/')||location.hash.endsWith('-topics')||['#routes','#upgrades','#homework'].includes(location.hash))history.replaceState(null,'',location.pathname+'#world');
  renderGlobals();A.init();syncMotion();restoreLocation();
})();
