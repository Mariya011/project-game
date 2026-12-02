/* Чистая игровая модель: не зависит от DOM и проверяется отдельно. */
(function (root) {
  const data = typeof module === 'object' && module.exports ? require('./courses.js') : root.StudyQuestCourses;
  const { lessons, subjects, difficulty } = data;
  const challenges = typeof module === 'object' && module.exports ? require('./challenges.js') : root.StudyQuestChallenges;
  const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));
  const decorations = [
    { id: 'garden', name: 'Цветущая роща', cost: 3, icon: 'leaf', description: 'По краям острова вырастут два дерева с цветами.' },
    { id: 'path', name: 'Каменная дорожка', cost: 6, icon: 'map', description: 'От входа через лужайку пройдёт мощёная дорожка.' },
    { id: 'hall', name: 'Украшение двора', cost: 10, icon: 'book', subjects: {
      math: 'На лужайке появятся фиолетовые кристаллы.',
      physics: 'Перед обсерваторией появится астрономическая сфера.',
      russian: 'Рядом с библиотекой появится раскрытая книга на постаменте.',
      informatics: 'Возле лаборатории появится серверная стойка.'
    } }
  ];
  const decorationIds = decorations.map(item => item.id);
  const lessonStars = [0, 1, 1, 2, 3];
  function localDay(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function newDaily(day) { return { day, lessons: [], homework: [], claimed: [], hardAnswers: [], bonuses: [], perfect: [], purchases: [], goalSet: null }; }
  function create(day = localDay()) { return { version: 2, completed: {}, homework: {}, stars: 0, upgrades: Object.fromEntries(subjects.map(s => [s.id, []])), daily: newDaily(day) }; }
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
    for (const subject of subjects) {
      const stored = raw.upgrades?.[subject.id];
      state.upgrades[subject.id] = Number.isInteger(stored)
        ? decorationIds.slice(0, Math.max(0, Math.min(decorationIds.length, stored)))
        : decorationIds.filter(id => Array.isArray(stored) && stored.includes(id));
    }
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
    if(!state.daily.goalSet)state.daily.goalSet=n%3===0?'practice':n%3===1&&subjects.some(s=>state.upgrades[s.id].length<decorations.length)?'upgrade':'perfect';
    const third={
      // Сохраняем идентификатор и прогресс цели, чтобы не начислить награду повторно.
      practice:{id:'v2-homework',title:'Практика до конца',description:'Реши все задания практики одного уровня',target:1,value:Math.max(state.daily.lessons.length,state.daily.homework.length),reward:3,action:'lesson'},
      upgrade:{id:'v2-upgrade',title:'Сделай остров своим',description:'Купи любое украшение на острове',target:1,value:state.daily.purchases.length,reward:1,action:'decor'},
      perfect:{id:'v2-perfect',title:'Точность с первой попытки',description:'Реши все задания практики без ошибок с первой проверки',target:1,value:state.daily.perfect.length,reward:3,action:'lesson'}
    }[state.daily.goalSet];
    return [
      {id:'v2-bonus',title:'За пределами урока',description:'Реши дополнительную задачу на любом острове',target:1,value:state.daily.bonuses.length,reward:2,action:'bonus'},
      {id:'v2-hard',title:'Вызов для ума',description:'Верно реши три разных задания сложных или экспертных уровней',target:3,value:state.daily.hardAnswers.length,reward:2,action:'hard'},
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
    const stars = isNew ? lessonStars[lesson.difficulty] : 0;
    state.stars += stars;
    if (!state.homework[id]) state.homework[id] = { draft:'', submittedAt:null };
    if (!state.daily.lessons.includes(id)) state.daily.lessons.push(id);
    if(firstTry&&!state.daily.perfect.includes(id))state.daily.perfect.push(id);
    return { before, after:totalXp(state), xp:isNew ? difficulty[lesson.difficulty].xp : 0, stars, isNew, awarded:awardGoals(state,day) };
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
  function buy(state, subjectId, decorationId, day = localDay()) {
    if (!subjects.some(subject => subject.id === subjectId)) throw new Error('Остров не найден');
    const item = decorations.find(decoration => decoration.id === decorationId);
    if (!item) throw new Error('Украшение не найдено');
    const owned = state.upgrades[subjectId];
    if (owned.includes(decorationId)) throw new Error('Это украшение уже есть на острове');
    if (state.stars < item.cost) throw new Error(`Не хватает звёзд: ${item.cost - state.stars}`);
    goals(state, day);
    state.stars -= item.cost;
    owned.push(decorationId);
    state.daily.purchases.push(`${subjectId}:${decorationId}`);
    return { ...item, awarded: awardGoals(state, day) };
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
    if(!correct)return {correct:false,stars:0,awarded:[]};
    const stars = state.daily.bonuses.includes(id) ? 0 : 1;
    if (stars) state.daily.bonuses.push(id);
    state.stars += stars;
    return {correct:true,stars,awarded:awardGoals(state,day)};
  }
  const api = { localDay, create, normalize, rollover, totalXp, levelInfo, goals, complete, recordAnswers, bonusFor, solveBonus, saveDraft, submitHomework, buy, decorations, lessonStars };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudyQuestGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
