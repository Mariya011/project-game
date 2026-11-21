/* StudyQuest: маршруты, уроки, домашние задания, цели и улучшения. */
(() => {
  'use strict';
  const C = window.StudyQuestCourses, G = window.StudyQuestGame, A = window.StudyQuestAnimations;
  const KEY = 'studyquest-game-v1';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const esc = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const subjectOf = id => C.subjects.find(subject => subject.id === id);
  const lessonOf = id => C.lessons.find(lesson => lesson.id === id);
  const difficulty = lesson => C.difficulty[lesson.difficulty];
  let state, lessonSession, homeworkFilter = 'pending', toastTimer, draftTimer;
  let userMotionOff = false;
  try { state = G.normalize(JSON.parse(localStorage.getItem(KEY))); }
  catch { state = G.create(); warn('Не удалось прочитать сохранение. Можно начать заново; новый прогресс сохранится после следующего действия.'); }
  try { userMotionOff = localStorage.getItem('studyquest-motion') === 'off'; } catch { /* Необязательная настройка. */ }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function warn(message) { const el=$('#storage-warning');el.hidden=false;el.textContent=message; }
  function save() {
    try { localStorage.setItem(KEY,JSON.stringify(state)); return true; }
    catch { warn('Браузер не смог сохранить прогресс. Не закрывай страницу: разреши локальное хранилище или освободи место.');return false; }
  }
  function notify(message) {
    clearTimeout(toastTimer);const el=$('#toast');el.textContent=message;el.hidden=false;
    toastTimer=setTimeout(()=>{el.hidden=true;},6500);
  }
  function xpMarkup() { return `<div class="xp-label"><span>Уровень <b data-level>1</b></span><strong><span data-xp-current>0</span> / <span data-xp-threshold>100</span> XP</strong></div><div class="xp-track" data-xp-bar role="progressbar" aria-label="Прогресс уровня" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-xp-fill></span></div>`; }
  function goalsMarkup() {
    return G.goals(state).map(goal=>`<div class="daily-goal ${goal.claimed?'goal-done':''}"><span class="goal-check" aria-hidden="true">${icon(goal.claimed?'check':'flag')}</span><div><strong>${esc(goal.title)}</strong><p>${esc(goal.description)}</p><div class="goal-footer"><span>${goal.claimed?'Выполнено':`${goal.value} / ${goal.target}`}</span><span class="star-reward">${icon('star')} ${goal.reward}</span></div><div class="goal-track" aria-hidden="true"><span style="transform:scaleX(${goal.value/goal.target})"></span></div></div></div>`).join('');
  }
  function renderCourses() {
    const open = new Set($$('.route[open]').map(el=>el.id));
    $('#course-list').innerHTML=C.subjects.map(subject=>{
      const lessons=C.lessons.filter(l=>l.subject===subject.id),done=lessons.filter(l=>state.completed[l.id]).length;
      return `<details class="route ${subject.id}" id="${subject.id}-topics" ${open.has(subject.id+'-topics')?'open':''}><summary><span class="subject-icon">${icon(subject.icon)}</span><span class="route-name">${esc(subject.name)}<small>${esc(subject.description)}</small></span><span class="topic-count">${done} / 5 пройдено</span>${icon('chevron')}</summary><div class="route-content">${lessons.map((lesson,index)=>`<div class="lesson-row"><span class="lesson-number">${state.completed[lesson.id]?icon('check'):String(index+1).padStart(2,'0')}</span><div class="lesson-row-copy"><h3>${esc(lesson.title)}</h3><p><span class="difficulty difficulty-${lesson.difficulty}">${difficulty(lesson).name}</span> · ${lesson.minutes} мин · ${difficulty(lesson).xp} XP</p></div><a class="lesson-start" href="#lesson/${lesson.id}">${state.completed[lesson.id]?'Повторить':'Начать'} ${icon('arrow')}</a></div>`).join('')}</div></details>`;
    }).join('');
  }
  function renderHomework() {
    const assigned=C.lessons.filter(l=>state.homework[l.id]);
    const shown=assigned.filter(l=>homeworkFilter==='done'?state.homework[l.id].submittedAt:!state.homework[l.id].submittedAt);
    const pending=assigned.filter(l=>!state.homework[l.id].submittedAt).length;
    $$('[data-homework-count]').forEach(el=>{el.textContent=pending;});
    $$('[data-hw-filter]').forEach(button=>{button.setAttribute('aria-pressed',String(button.dataset.hwFilter===homeworkFilter));});
    if (!shown.length) {
      $('#homework-list').innerHTML=`<div class="empty-state">${icon('book')}<h3>${homeworkFilter==='done'?'Выполненных работ пока нет':assigned.length?'Все назначенные работы выполнены':'Здесь появится твоя первая работа'}</h3><p>${homeworkFilter==='done'?'Сохрани решение после прохождения урока.':'Пройди урок — домашнее задание появится здесь автоматически.'}</p><a class="text-link" href="#routes">Выбрать урок ${icon('arrow')}</a></div>`;
      return;
    }
    $('#homework-list').innerHTML=shown.map(lesson=>{
      const work=state.homework[lesson.id],done=!!work.submittedAt;
      const form=`<form class="homework-form" data-homework="${lesson.id}"><label for="answer-${lesson.id}">Твоё решение</label><textarea id="answer-${lesson.id}" name="answer" data-draft="${lesson.id}" rows="5" minlength="20" maxlength="6000" required aria-describedby="hw-hint-${lesson.id}">${esc(work.draft)}</textarea><p id="hw-hint-${lesson.id}" class="field-hint">Не меньше 20 символов. Черновик сохраняется автоматически.</p><p class="form-error" data-hw-error role="alert"></p><button class="button button-primary" type="submit">${done?'Сохранить дополнение':'Я выполнил(а) работу'} ${icon('check')}</button></form>`;
      return `<article class="homework-card"><div class="homework-card-heading"><span class="subject-tag">${esc(subjectOf(lesson.subject).name)}</span><span>${done?'Выполнено '+esc(work.submittedAt):'К выполнению'}</span></div><h3>${esc(lesson.title)}</h3><p>${esc(lesson.homework)}</p><p class="self-check-note">Это самостоятельная работа: сайт сохраняет ответ, но не оценивает свободный текст. Перед отметкой «выполнено» сравни решение с разбором.</p><details class="answer-key"><summary>Разбор для самопроверки</summary><pre>${esc(lesson.sample)}</pre></details>${done?`<div class="saved-answer"><strong>Твой ответ</strong><pre>${esc(work.draft)}</pre></div><details class="edit-homework"><summary>Дополнить решение</summary>${form}</details>`:form}</article>`;
    }).join('');
  }
  function decor() { return `<span class="island-decor garden">${icon('leaf')}${icon('leaf')}</span><span class="island-decor flags">${icon('flag')}</span><span class="island-decor beacon">${icon('spark')}</span>`; }
  function renderUpgrades() {
    $('#upgrade-list').innerHTML=C.subjects.map(subject=>{
      const tier=state.upgrades[subject.id],cost=G.upgradeCosts[tier],canBuy=tier<3&&state.stars>=cost;
      return `<article class="upgrade-card ${subject.id} tier-${tier}"><div class="upgrade-preview"><span class="island-picture" aria-hidden="true">${decor()}</span><span class="tier-label">Остров · ур. ${tier+1}</span></div><h3>${esc(subject.name)}</h3><ol class="upgrade-steps">${G.upgradeNames.map((name,index)=>`<li class="${index<tier?'purchased':''}">${icon(index<tier?'check':'spark')}<span>${name}</span><span>${G.upgradeCosts[index]} ${icon('star')}</span></li>`).join('')}</ol><button class="button ${canBuy?'button-primary':'button-muted'}" type="button" data-upgrade="${subject.id}" ${canBuy?'':'disabled'}>${tier===3?'Остров полностью улучшен':`Улучшить за ${cost} звёзд`}</button><p class="upgrade-hint">${tier===3?'Все украшения уже на острове.':canBuy?`Следующее улучшение: ${G.upgradeNames[tier]}`:`До улучшения ещё ${cost-state.stars} звёзд`}</p><a class="text-link" href="#world">Посмотреть остров ${icon('arrow')}</a></article>`;
    }).join('');
    $$('.island').forEach(island=>{
      const tier=state.upgrades[island.dataset.subject]||0;
      island.classList.remove('tier-0','tier-1','tier-2','tier-3');island.classList.add(`tier-${tier}`);
      island.setAttribute('aria-label',`${subjectOf(island.dataset.subject).name}, остров уровня ${tier+1}`);
    });
  }
  function renderAchievements() {
    const ids=Object.keys(state.completed),achievements=[
      {name:'Первопроходец',text:'Пройди первый урок',icon:'flag',done:ids.length>0},
      {name:'На отлично',text:'Реши все задания урока с первой проверки',icon:'star',done:ids.some(id=>state.completed[id].firstTry)},
      {name:'Новые горизонты',text:'Пройди уроки трёх разных предметов',icon:'compass',done:new Set(ids.map(id=>lessonOf(id)?.subject)).size>=3}
    ];
    $('#achievement-total').textContent=`${achievements.filter(a=>a.done).length} из 3 наград`;
    $('#achievement-list').innerHTML=achievements.map(a=>`<div class="${a.done?'achievement-unlocked':''}"><span class="achievement-icon">${icon(a.icon)}</span><h3>${a.name}</h3><p>${a.text}</p><span class="locked-caption">${a.done?'Открыто':'Пока закрыто'}</span></div>`).join('');
  }
  function renderAll(xp = G.totalXp(state)) {
    $$('[data-stars]').forEach(el=>{el.textContent=state.stars;});
    $$('[data-completed-count]').forEach(el=>{el.textContent=Object.keys(state.completed).length;});
    $$('[data-goals]').forEach(el=>{el.innerHTML=goalsMarkup();});
    $$('[data-daily-date]').forEach(el=>{el.textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});});
    renderCourses();renderHomework();renderUpgrades();renderAchievements();A.paintXp(xp);
  }
  function rewardNotice(awarded,origin) {
    if (!awarded.length) return;
    const amount=awarded.reduce((sum,goal)=>sum+goal.reward,0);
    notify(`Цели дня выполнены! +${amount} звёзд. Их можно потратить в разделе «Улучшить мир».`);
    A.stars(amount,origin);
  }
  function renderLesson(id) {
    const lesson=lessonOf(id);
    if (!lesson) { location.hash='#routes';notify('Урок не найден. Выбери тему из списка.');return; }
    if (!lessonSession || lessonSession.id!==id) lessonSession={id,attempts:0,passed:false};
    const panel=$('#lesson-panel');
    panel.innerHTML=`<a class="back-link" href="#${lesson.subject}-topics">${icon('arrow')} К предмету «${esc(subjectOf(lesson.subject).name)}»</a><div class="lesson-heading"><span class="subject-tag">${esc(subjectOf(lesson.subject).name)}</span><h1 tabindex="-1" id="lesson-heading">${esc(lesson.title)}</h1><p><span class="difficulty difficulty-${lesson.difficulty}">${difficulty(lesson).name}</span> · ${lesson.minutes} минут · ${difficulty(lesson).xp} XP за первое прохождение</p></div><div class="lesson-layout"><div class="lesson-body"><section class="material-card" aria-labelledby="material-title"><h2 id="material-title">Разберись в теме</h2>${lesson.theory.map(text=>`<p>${esc(text)}</p>`).join('')}<div class="worked-example"><h3>Разобранный пример</h3><pre>${esc(lesson.example)}</pre></div></section><section class="practice-card" aria-labelledby="practice-title"><h2 id="practice-title">Проверь себя</h2><p>Ответь на все три вопроса. Ошибки можно исправить, а затем проверить ответы ещё раз.</p><form id="practice-form" novalidate>${lesson.questions.map((question,index)=>`<fieldset class="question" id="question-${index}"><legend>${index+1}. ${esc(question.text)}</legend>${question.options.map((answer,option)=>`<label class="answer-option"><input type="radio" name="q${index}" value="${option}" required><span>${esc(answer)}</span></label>`).join('')}<p class="question-feedback" id="feedback-${index}"></p></fieldset>`).join('')}<p id="practice-status" role="status" aria-live="polite"></p><button class="button button-primary" type="submit">Проверить ответы ${icon('check')}</button></form></section><section class="lesson-result" id="lesson-result" hidden aria-labelledby="result-title"></section><section class="homework-preview" aria-labelledby="lesson-homework-title"><h2 id="lesson-homework-title">Домашнее задание</h2><p>${esc(lesson.homework)}</p><p class="field-hint">После прохождения урока задание появится в отдельном разделе. Там можно написать и сохранить решение.</p><a class="text-link" href="#homework">К домашним заданиям ${icon('arrow')}</a></section></div><aside class="lesson-sidebar"><section class="progress-panel"><h2>Твой уровень</h2>${xpMarkup()}</section><section class="goals-panel"><h2>Цели дня</h2><div data-goals>${goalsMarkup()}</div></section><div class="lesson-plan"><h2>Маршрут урока</h2><ol><li>Материал и пример</li><li>Три задания</li><li>Опыт и домашняя работа</li></ol></div></aside></div>`;
    A.paintXp(G.totalXp(state));
    $('#practice-form').addEventListener('submit',event=>{
      event.preventDefault();
      if (lessonSession.passed) return;
      const form=event.currentTarget,answers=lesson.questions.map((_,index)=>form.querySelector(`input[name="q${index}"]:checked`));
      if (answers.some(answer=>!answer)) {
        $('#practice-status').textContent='Выбери ответ на каждый вопрос перед проверкой.';
        const missing=answers.findIndex(answer=>!answer);form.querySelector(`input[name="q${missing}"]`).focus();return;
      }
      lessonSession.attempts++;
      let correct=0;
      lesson.questions.forEach((question,index)=>{
        const ok=+answers[index].value===question.correct;if(ok)correct++;
        const field=$(`#question-${index}`),feedback=$(`#feedback-${index}`);
        field.classList.toggle('is-correct',ok);field.classList.toggle('is-wrong',!ok);
        feedback.textContent=(ok?'Верно. ':'Пока неверно. ')+question.explanation;
      });
      if (correct<lesson.questions.length) {$('#practice-status').textContent=`Верно ${correct} из 3. Посмотри объяснения и исправь ответы.`;return;}
      lessonSession.passed=true;form.querySelector('button[type="submit"]').disabled=true;form.querySelectorAll('input').forEach(input=>{input.disabled=true;});
      const result=G.complete(state,lesson.id,lessonSession.attempts===1);save();
      const stars=result.awarded.reduce((sum,goal)=>sum+goal.reward,0);
      $('#practice-status').textContent='Все три задания решены верно.';
      const resultPanel=$('#lesson-result');
      resultPanel.hidden=false;
      resultPanel.innerHTML=`<div class="result-medal">${icon('cup')}</div><h2 id="result-title" tabindex="-1">${result.isNew?'Урок пройден!':'Отличное повторение!'}</h2><p>Все ответы верны. ${result.isNew?`Ты заработал(а) ${result.xp} XP.`:'Опыт за этот урок уже получен. Повторение учитывается в целях дня один раз в сутки.'}</p><div class="result-rewards"><strong>+${result.xp} XP</strong>${stars?`<strong>${icon('star')} +${stars}</strong>`:''}</div><div class="result-xp">${xpMarkup()}</div><p>Домашнее задание ждёт тебя в отдельном разделе.</p><div class="result-actions"><a class="button button-primary" href="#homework">К домашнему заданию ${icon('arrow')}</a><a class="button button-secondary" href="#${lesson.subject}-topics">Другой урок</a></div>`;
      renderAll(result.before);resultPanel.scrollIntoView({behavior:'instant',block:'center'});$('#result-title').focus({preventScroll:true});A.xp(result.before,result.after);A.celebrate(resultPanel);rewardNotice(result.awarded,resultPanel);
    });
  }
  function scrollToTarget(target, instant = false) {
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY - $('.topbar').getBoundingClientRect().height - 24;
    window.scrollTo({ top: Math.max(0, top), behavior: instant || A.reduce() ? 'instant' : 'smooth' });
  }
  function route() {
    A.stop();A.paintXp(G.totalXp(state));
    const hash=location.hash||'#world',isLesson=hash.startsWith('#lesson/');
    $('#lesson-panel').hidden=!isLesson;
    $$('main > section:not(#lesson-panel)').forEach(section=>{section.hidden=isLesson;});
    document.body.classList.toggle('lesson-mode',isLesson);
    if(isLesson){renderLesson(hash.slice(8));$('#lesson-heading')?.focus({preventScroll:true});scrollToTarget($('#lesson-panel'),true);}
    else {
      lessonSession=null;
      const target = document.getElementById(hash.slice(1));
      if(hash.endsWith('-topics') && target) $$('.route').forEach(el=>{el.open=el===target;});
      // Hash-переход мог начаться, пока раздел был скрыт открытым уроком.
      // Прокручиваем после восстановления секций, учитывая закреплённую шапку.
      requestAnimationFrame(()=>scrollToTarget(target));
    }
    const navHash=isLesson||hash.endsWith('-topics')?'#routes':hash==='#progress'||hash==='#world-title'?'#world':hash;
    $$('.side-nav .nav-link').forEach(link=>{const active=link.hash===navHash;link.classList.toggle('is-active',active);if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
  }
  document.addEventListener('click',event=>{
    const filter=event.target.closest('[data-hw-filter]');if(filter){homeworkFilter=filter.dataset.hwFilter;renderHomework();}
    const purchase=event.target.closest('[data-upgrade]');
    if(purchase&&!purchase.disabled){try{const result=G.buy(state,purchase.dataset.upgrade);save();renderAll();A.upgrade(purchase.dataset.upgrade);notify(`${result.name}: остров улучшен до уровня ${result.tier+1}. Потрачено ${result.cost} звёзд.`);}catch(error){notify(error.message);}}
    const island=event.target.closest('.island');if(island){const target=document.getElementById(island.hash.slice(1));if(target)target.open=true;}
  });
  document.addEventListener('input',event=>{
    const field=event.target.closest('[data-draft]');if(!field)return;
    G.saveDraft(state,field.dataset.draft,field.value);clearTimeout(draftTimer);draftTimer=setTimeout(save,300);
  });
  document.addEventListener('submit',event=>{
    const form=event.target.closest('[data-homework]');if(!form)return;
    event.preventDefault();const id=form.dataset.homework;
    try {G.saveDraft(state,id,form.elements.answer.value);const result=G.submitHomework(state,id);save();renderAll();notify('Работа сохранена как выполненная. Самопроверка остаётся доступной.');rewardNotice(result.awarded,$('#homework'));}
    catch(error){form.querySelector('[data-hw-error]').textContent=error.message;form.elements.answer.focus();}
  });
  function syncMotion() {
    A.stop();const disabled=userMotionOff||reducedMotion.matches;
    document.documentElement.classList.toggle('motion-off',disabled);
    const button=$('.motion-toggle');button.setAttribute('aria-pressed',String(disabled));button.setAttribute('aria-label',disabled?'Включить анимацию':'Отключить анимацию');
    A.paintXp(G.totalXp(state));
  }
  $('.motion-toggle').addEventListener('click',()=>{userMotionOff=!userMotionOff;try{localStorage.setItem('studyquest-motion',userMotionOff?'off':'on');}catch{}syncMotion();});
  reducedMotion.addEventListener('change',syncMotion);
  window.addEventListener('hashchange',route);
  window.addEventListener('pagehide',()=>{clearTimeout(draftTimer);save();});
  window.addEventListener('storage',event=>{if(event.key===KEY&&event.newValue){try{state=G.normalize(JSON.parse(event.newValue));renderAll();}catch{warn('Не удалось прочитать прогресс из другой вкладки. Обнови страницу.');}}});
  setInterval(()=>{if(G.rollover(state)){save();renderAll();notify('Начался новый день — появились новые цели.');}},60000);
  renderAll();syncMotion();route();
  if(window.gsap&&!A.reduce()) {
    gsap.from('.page-heading',{y:10,opacity:.6,duration:.55,ease:'power3.out',clearProps:'all'});
    gsap.from('.island-picture',{y:12,opacity:.7,stagger:.08,duration:.6,ease:'power3.out',clearProps:'all'});
  }
})();
