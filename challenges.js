/* Дополнительные упражнения островов: число, короткий ответ, несколько вариантов и порядок. */
(function(root){
  const tasks=[
    {id:'math-b1',subject:'math',type:'number',title:'Арифметический шифр',question:'Вычисли (18 + 6) × 3 − 5².',answers:['47'],explanation:'Сначала скобки и степень: 24 × 3 − 25 = 72 − 25 = 47.'},
    {id:'math-b2',subject:'math',type:'number',title:'Дробный маршрут',question:'Найди сумму 1/2 + 3/4. Введи десятичную или обыкновенную дробь.',answers:['1.25','5/4','1 1/4'],explanation:'1/2 = 2/4, поэтому сумма 5/4 = 1,25.'},
    {id:'math-b3',subject:'math',type:'multi',title:'Найди простые числа',question:'Отметь все простые числа.',options:['2','9','11','15'],correct:[0,2],explanation:'2 и 11 делятся только на 1 и на себя. 9 делится на 3, а 15 — на 3 и 5.'},
    {id:'physics-b1',subject:'physics',type:'number',title:'Скоростной расчёт',question:'Робот прошёл 180 метров за 12 секунд. Какова его средняя скорость в м/с? Введи только число.',answers:['15'],explanation:'Средняя скорость — путь, делённый на время: 180 / 12 = 15 м/с.'},
    {id:'physics-b2',subject:'physics',type:'number',title:'Тайна материала',question:'Деталь массой 240 г занимает 30 см³. Найди плотность в г/см³. Введи только число.',answers:['8'],explanation:'Плотность равна m/V = 240/30 = 8 г/см³.'},
    {id:'physics-b3',subject:'physics',type:'multi',title:'Проверка единиц',question:'Выбери все записи единиц, соответствующие СИ.',options:['Длина — метр','Масса — килограмм','Время — минута','Сила — ньютон'],correct:[0,1,3],explanation:'В СИ используются метр, килограмм, секунда и ньютон. Минута — внесистемная единица времени.'},
    {id:'russian-b1',subject:'russian',type:'text',title:'Буква под защитой',question:'Вставь пропущенную букву: л_сной. В ответе напиши одну букву.',answers:['е'],explanation:'Проверочное слово — «лес»: ударная е помогает выбрать букву в слове «лесной».'},
    {id:'russian-b2',subject:'russian',type:'multi',title:'Охота на наречия',question:'Отметь все наречия.',options:['Быстро','Вчера','Синий','Читать'],correct:[0,1],explanation:'«Быстро» и «вчера» — неизменяемые наречия. «Синий» — прилагательное, «читать» — глагол.'},
    {id:'russian-b3',subject:'russian',type:'text',title:'Узнай часть речи',question:'Какой частью речи является слово «исследовать»? Напиши название части речи.',answers:['глагол'],explanation:'«Исследовать» обозначает действие и отвечает на вопрос «что делать?» — это глагол.'},
    {id:'informatics-b1',subject:'informatics',type:'number',title:'Двоичный пароль',question:'Переведи 1101₂ в десятичную систему. Введи число.',answers:['13'],explanation:'1101₂ = 8 + 4 + 0 + 1 = 13.'},
    {id:'informatics-b2',subject:'informatics',type:'order',title:'Собери алгоритм',question:'Назначь шагам номера 1–3, чтобы получить алгоритм суммы чисел от 1 до 3.',options:['Вывести s','Присвоить s = 0','Для i от 1 до 3 прибавлять i к s'],correct:['3','1','2'],explanation:'Сначала s = 0, затем цикл сложения, после него вывод результата 6.'},
    {id:'informatics-b3',subject:'informatics',type:'multi',title:'Логический фильтр',question:'Отметь все истинные выражения.',options:['Истина И Истина','Истина И Ложь','НЕ Ложь','Ложь ИЛИ Ложь'],correct:[0,2],explanation:'И требует двух истинных значений; НЕ меняет ложь на истину. Последнее ИЛИ ложно, потому что оба аргумента ложны.'}
  ];
  if(typeof module==='object'&&module.exports)module.exports=tasks;else root.StudyQuestChallenges=tasks;
})(typeof window!=='undefined'?window:globalThis);
