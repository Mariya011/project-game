/* Отдельный файл анимаций GSAP. Прогресс не зависит от наличия GSAP. */
(() => {
  const G = window.StudyQuestGame;
  let activeXp;
  const reduce = () => document.documentElement.classList.contains('motion-off') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paintXp(xp) {
    const info = G.levelInfo(xp);
    document.querySelectorAll('[data-level]').forEach(el=>{el.textContent=info.level;});
    document.querySelectorAll('[data-xp-current]').forEach(el=>{el.textContent=info.current;});
    document.querySelectorAll('[data-xp-threshold]').forEach(el=>{el.textContent=info.threshold;});
    document.querySelectorAll('[data-xp-fill]').forEach(el=>{el.style.transform=`scaleX(${info.fraction})`;});
    document.querySelectorAll('[data-xp-bar]').forEach(el=>{
      el.setAttribute('aria-valuenow',info.current); el.setAttribute('aria-valuemax',info.threshold);
      el.setAttribute('aria-valuetext',`Уровень ${info.level}: ${info.current} из ${info.threshold} XP`);
    });
  }
  function xp(before,after) {
    activeXp?.kill();
    paintXp(before);
    if (!window.gsap || reduce() || before===after) { paintXp(after); return; }
    const value={xp:before};
    // Анимируется число; при переходе порога полоса достигает 100% и начинает новый уровень.
    const from=G.levelInfo(before),to=G.levelInfo(after);
    const timeline=gsap.timeline({onComplete:()=>paintXp(after)});
    if (from.level!==to.level) {
      const boundary=before + from.threshold-from.current;
      timeline.to(value,{xp:boundary-0.001,duration:.7,ease:'power2.out',onUpdate:()=>paintXp(value.xp)})
        .call(()=>{document.querySelectorAll('[data-xp-fill]').forEach(el=>{el.style.transform='scaleX(1)';});})
        .to({}, {duration:.18})
        .call(()=>paintXp(boundary))
        .to(value,{xp:after,duration:.65,ease:'power2.out',onUpdate:()=>paintXp(value.xp)});
    } else timeline.to(value,{xp:after,duration:1.1,ease:'power2.out',onUpdate:()=>paintXp(value.xp)});
    activeXp=timeline;
  }
  function stars(amount,origin) {
    if (!amount || reduce() || !window.gsap) return;
    const target=document.querySelector('.star-wallet');
    if (!target) return;
    const end=target.getBoundingClientRect(),start=(origin||document.querySelector('#progress')).getBoundingClientRect();
    const particles=[];
    for(let i=0;i<Math.min(amount,12);i++) {
      const el=document.createElement('span'); el.className='flying-star';el.setAttribute('aria-hidden','true');
      el.innerHTML='<svg viewBox="0 0 24 24"><path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/></svg>';
      el.style.left=`${start.left+start.width/2}px`;el.style.top=`${Math.max(40,Math.min(innerHeight-40,start.top+30))}px`;
      document.body.append(el); particles.push(el);
    }
    gsap.timeline({onComplete:()=>particles.forEach(el=>el.remove())})
      .fromTo(particles,{scale:.2,opacity:0},{scale:1,opacity:1,duration:.25,stagger:.04})
      .to(particles,{x:()=>end.left+end.width/2-(start.left+start.width/2),y:()=>end.top+end.height/2-Math.max(40,Math.min(innerHeight-40,start.top+30)),rotation:180,scale:.35,opacity:.1,duration:.85,ease:'power2.inOut',stagger:.05})
      .fromTo(target,{scale:1},{scale:1.12,duration:.15,yoyo:true,repeat:1,clearProps:'transform'},'>-.2');
  }
  function celebrate(element) {
    if (!element || reduce() || !window.gsap) return;
    gsap.fromTo(element,{y:12,opacity:.5},{y:0,opacity:1,duration:.45,ease:'power3.out',clearProps:'all'});
    gsap.fromTo(element.querySelector('.result-medal'),{scale:.65,rotation:-12},{scale:1,rotation:0,duration:.6,ease:'back.out(1.4)',clearProps:'all'});
  }
  function upgrade(subject) {
    const island=document.querySelector(`.selected-art.${subject}`)||document.querySelector(`.island[data-subject="${subject}"]`);
    if (!island || reduce() || !window.gsap) return;
    gsap.fromTo(island.querySelector('.island-picture'),{scale:.92},{scale:1,duration:.8,ease:'back.out(1.8)',clearProps:'transform'});
  }
  function stop() { activeXp?.kill(); document.querySelectorAll('.flying-star').forEach(el=>el.remove()); }
  window.StudyQuestAnimations={paintXp,xp,stars,celebrate,upgrade,stop,reduce};
})();
