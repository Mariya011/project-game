/* Чистая игровая модель: не зависит от DOM и проверяется отдельно. */
(function (root) {
  const data = typeof module === 'object' && module.exports ? require('./courses.js') : root.StudyQuestCourses;
  const { lessons, subjects, difficulty } = data;
  const challenges = typeof module === 'object' && module.exports ? require('./challenges.js') : root.StudyQuestChallenges;
  const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));
  const upgradeNames = ['Зелёный сад', 'Флаги открытий', 'Маяк знаний'];
  const upgradeCosts = [3, 6, 10];
  function localDay(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function newDaily(day) { return { day, lessons: [], homework: [], claimed: [], hardAnswers: [], bonuses: [], perfect: [], purchases: [], goalSet: null }; }
  function create(day = localDay()) { return { version: 1, completed: {}, homework: {}, stars: 0, upgrades: Object.fromEntries(subjects.map(s => [s.id,0])), daily: newDaily(day) }; }
  function normalize(raw, day = localDay()) {
    const state = create(day);
    if (!raw || typeof raw !== 'object') return state;
    for (const lesson of lessons) {
      const record = raw.completed?.[lesson.id];
      if (record && typeof record === 'object') state.completed[lesson.id] = { at: typeof record.at === 'string' ? record.at : day, firstTry: record.firstTry === true };
      const hw = raw.homework?.[lesson.id];
      if (state.completed[lesson.id] && hw && typeof hw === 'object') {
        state.homework[lesson.id] = { draft: typeof hw.draft === 'string' ? hw.draft.slice(0,6000) : '', submittedAt: typeof hw.submittedAt === 'string' && typeof hw.draft === 'string' && hw.draft.trim().length >= 20 ? hw.submittedAt : null };
      }
      if (state.completed[lesson.id] && !state.homework[lesson.id]) state.homework[lesson.id] = { draft:'', submittedAt:null };
    }
    state.stars = Number.isSafeInteger(raw.stars) && raw.stars >= 0 ? Math.min(raw.stars,100000) : 0;
    for (const s of subjects) state.upgrades[s.id] = Number.isInteger(raw.upgrades?.[s.id]) ? Math.max(0,Math.min(3,raw.upgrades[s.id])) : 0;
    if (raw.daily?.day === day) {
      state.daily.lessons = [...new Set(Array.isArray(raw.daily.lessons) ? raw.daily.lessons.filter(id => lessonById.has(id) && state.completed[id]) : [])];
      state.daily.homework = [...new Set(Array.isArray(raw.daily.homework) ? raw.daily.homework.filter(id => state.homework[id]?.submittedAt) : [])];
      state.daily.claimed = [...new Set(Array.isArray(raw.daily.claimed) ? raw.daily.claimed.filter(id => typeof id === 'string') : [])];
      state.daily.hardAnswers = [...new Set(Array.isArray(raw.daily.hardAnswers) ? raw.daily.hardAnswers.filter(key => {
        if(typeof key!=='string')return false;
        const [id,index]=key.split(':');const lesson=lessonById.get(id);
        return lesson&&lesson.difficulty>=3&&Number.isInteger(+index)&&+index>=0&&+index<lesson.questions.length;
      }) : [])];
      state.daily.bonuses = [...new Set(Array.isArray(raw.daily.bonuses) ? raw.daily.bonuses.filter(id=>challenges.some(task=>task.id===id)) : [])];
      state.daily.perfect = [...new Set(Array.isArray(raw.daily.perfect) ? raw.daily.perfect.filter(id=>lessonById.has(id)&&state.completed[id]) : [])];
      state.daily.purchases = [...new Set(Array.isArray(raw.daily.purchases) ? raw.daily.purchases.filter(id=>typeof id==='string'&&subjects.some(s=>id.startsWith(s.id+':'))) : [])];
      if (raw.daily.goalSet === 'homework') state.daily.goalSet = 'practice';
      else if (['practice','upgrade','perfect'].includes(raw.daily.goalSet)) state.daily.goalSet = raw.daily.goalSet;
    }
    return state;
  }
  function rollover(state, day = localDay()) {
    if (state.daily.day === day) return false;
    state.daily = newDaily(day);
    return true;
  }
  function totalXp(state) { return Object.keys(state.completed).reduce((sum,id) => sum + (lessonById.has(id) ? difficulty[lessonById.get(id).difficulty].xp : 0),0); }
  function levelInfo(xp) {
    let level = 1, threshold = 100, current = Math.max(0,Math.floor(Number(xp)||0));
    while (current >= threshold) { current -= threshold; level++; threshold = 100 + (level-1)*50; }
    return { level, current, threshold, fraction: current / threshold };
  }
  function goals(state, day = localDay()) {
    rollover(state, day);
    const n = [...day].reduce((sum,c) => sum + c.charCodeAt(0),0);
    if(!state.daily.goalSet)state.daily.goalSet=n%3===0?'practice':n%3===1&&subjects.some(s=>state.upgrades[s.id]<3)?'upgrade':'perfect';
    const third={
      // Сохраняем идентификатор и прогресс цели, чтобы не начислить награду повторно.
      practice:{id:'v2-homework',title:'Практика до конца',description:'Реши все задания практики одного уровня',target:1,value:Math.max(state.daily.lessons.length,state.daily.homework.length),reward:5,action:'lesson'},
      upgrade:{id:'v2-upgrade',title:'Сделай остров своим',description:'Добавь одно улучшение на любом острове',target:1,value:state.daily.purchases.length,reward:5,action:'decor'},
      perfect:{id:'v2-perfect',title:'Точность с первой попытки',description:'Реши все задания практики без ошибок с первой проверки',target:1,value:state.daily.perfect.length,reward:5,action:'lesson'}
    }[state.daily.goalSet];
    return [
      {id:'v2-bonus',title:'За пределами урока',description:'Реши дополнительную задачу на любом острове',target:1,value:state.daily.bonuses.length,reward:3,action:'bonus'},
      {id:'v2-hard',title:'Вызов для ума',description:'Верно реши три разных задания сложных или экспертных уровней',target:3,value:state.daily.hardAnswers.length,reward:4,action:'hard'},
      third
    ].map(goal => ({ ...goal, value:Math.min(goal.value,goal.target), claimed:state.daily.claimed.includes(goal.id) }));
  }
  function awardGoals(state, day = localDay()) {
    const awarded = [];
    for (const goal of goals(state,day)) {
      if (goal.value >= goal.target && !goal.claimed) {
        state.daily.claimed.push(goal.id);
        state.stars += goal.reward;
        awarded.push(goal);
      }
    }
    return awarded;
  }
  function complete(state, id, firstTry, day = localDay()) {
    const lesson = lessonById.get(id);
    if (!lesson) throw new Error('Урок не найден');
    rollover(state,day);
    const before = totalXp(state), isNew = !state.completed[id];
    if (isNew) state.completed[id] = { at:day, firstTry:!!firstTry };
    if (!state.homework[id]) state.homework[id] = { draft:'', submittedAt:null };
    if (!state.daily.lessons.includes(id)) state.daily.lessons.push(id);
    if(firstTry&&!state.daily.perfect.includes(id))state.daily.perfect.push(id);
    return { before, after:totalXp(state), xp:isNew ? difficulty[lesson.difficulty].xp : 0, isNew, awarded:awardGoals(state,day) };
  }
  function saveDraft(state,id,text) {
    if (!state.completed[id]) throw new Error('Сначала пройди урок');
    state.homework[id] ||= { draft:'', submittedAt:null };
    state.homework[id].draft = String(text).slice(0,6000);
  }
  function submitHomework(state,id,day = localDay()) {
    rollover(state,day);
    const work = state.homework[id];
    if (!state.completed[id] || !work || work.draft.trim().length < 20) throw new Error('Запиши решение: не меньше 20 символов.');
    const isNew = !work.submittedAt;
    work.submittedAt = day;
    // Одна работа учитывается не больше одного раза в день, включая доработку.
    if (!state.daily.homework.includes(id)) state.daily.homework.push(id);
    return { isNew, awarded:awardGoals(state,day) };
  }
  function buy(state,subjectId,day = localDay()) {
    rollover(state,day);goals(state,day);
    if (!subjects.some(s=>s.id===subjectId)) throw new Error('Остров не найден');
    const tier = state.upgrades[subjectId];
    if (tier >= upgradeCosts.length) throw new Error('Остров уже улучшен полностью');
    const cost = upgradeCosts[tier];
    if (state.stars < cost) throw new Error(`Нужно ещё ${cost-state.stars} звёзд`);
    state.stars -= cost;
    state.upgrades[subjectId]++;
    state.daily.purchases.push(`${subjectId}:${tier+1}`);
    return { tier:tier+1, cost, name:upgradeNames[tier], awarded:awardGoals(state,day) };
  }
  function recordAnswers(state,id,correctIndexes,day=localDay()) {
    rollover(state,day);const lesson=lessonById.get(id);
    if(!lesson)throw new Error('Урок не найден');
    if(lesson.difficulty>=3)for(const index of correctIndexes){
      const key=`${id}:${index}`;
      if(Number.isInteger(index)&&index>=0&&index<lesson.questions.length&&!state.daily.hardAnswers.includes(key))state.daily.hardAnswers.push(key);
    }
    return awardGoals(state,day);
  }
  function bonusFor(subject,day=localDay()) {
    const list=challenges.filter(task=>task.subject===subject);
    const n=[...day].reduce((sum,c)=>sum+c.charCodeAt(0),0);
    return list[n%list.length];
  }
  function solveBonus(state,id,value,day=localDay()) {
    rollover(state,day);const task=challenges.find(t=>t.id===id);
    if(!task)throw new Error('Дополнительное задание не найдено');
    let correct=false;
    if(task.type==='multi')correct=Array.isArray(value)&&JSON.stringify([...new Set(value.map(Number))].sort((a,b)=>a-b))===JSON.stringify(task.correct);
    else if(task.type==='order')correct=Array.isArray(value)&&JSON.stringify(value.map(String))===JSON.stringify(task.correct);
    else {const normalize=text=>String(text).trim().toLowerCase().replace(/ё/g,'е').replace(/,/g,'.').replace(/\s+/g,' ');correct=task.answers.some(answer=>normalize(answer)===normalize(value));}
    if(!correct)return {correct:false,awarded:[]};
    if(!state.daily.bonuses.includes(id))state.daily.bonuses.push(id);
    return {correct:true,awarded:awardGoals(state,day)};
  }
  const api = { localDay, create, normalize, rollover, totalXp, levelInfo, goals, complete, recordAnswers, bonusFor, solveBonus, saveDraft, submitHomework, buy, upgradeNames, upgradeCosts };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudyQuestGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
