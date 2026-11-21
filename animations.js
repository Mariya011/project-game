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
    track(gsap.timeline({onComplete:()=>particles.forEach(el=>el.remove())})
      .fromTo(particles,{scale:.2,opacity:0},{scale:1,opacity:1,duration:.25,stagger:.04})
      .to(particles,{x:()=>end.left+end.width/2-(start.left+start.width/2),y:()=>end.top+end.height/2-Math.max(40,Math.min(innerHeight-40,start.top+30)),rotation:180,scale:.35,opacity:.1,duration:.85,ease:'power2.inOut',stagger:.05})
      .fromTo(target,{scale:1},{scale:1.12,duration:.15,yoyo:true,repeat:1,clearProps:'transform'},'>-.2'));
  }
  function celebrate(element) {
    if (!element || reduce() || !window.gsap) return;
    track(gsap.fromTo(element,{y:12,opacity:.5},{y:0,opacity:1,duration:.45,ease:'power3.out',clearProps:'all'}));
    track(gsap.fromTo(element.querySelector('.result-medal'),{scale:.65,rotation:-12},{scale:1,rotation:0,duration:.6,ease:'back.out(1.4)',clearProps:'all'}));
  }
  function upgrade(subject) {
    const island=document.querySelector(`.selected-art.${subject}`)||document.querySelector(`.island[data-subject="${subject}"]`);
    if (!island || reduce() || !window.gsap) return;
    track(gsap.fromTo(island.querySelector('.island-picture'),{scale:.92},{scale:1,duration:.8,ease:'back.out(1.8)',clearProps:'transform'}));
  }
  // Отдельные контексты завершаются при смене острова и материала.
  let mapMotion, islandMotion, contentMotion, revealMotion, media, initialized=false;
  let mapInView=true, islandInView=true;
  let ambient=[];
  const effects=new Set();
  function track(animation) {
    effects.add(animation);
    const done=animation.eventCallback('onComplete');
    animation.eventCallback('onComplete',()=>{effects.delete(animation);done?.();});
    return animation;
  }
  function clearContexts() {
    mapMotion?.revert();islandMotion?.revert();contentMotion?.revert();revealMotion?.revert();
    mapMotion=islandMotion=contentMotion=revealMotion=null;ambient=[];
  }
  function stop() {
    activeXp?.kill();effects.forEach(t=>{t.progress(1);t.kill();});effects.clear();
    document.querySelectorAll('.flying-star').forEach(el=>el.remove());
    if(window.gsap)gsap.set('.island-picture,.island-tabs button,.level-choice,.button',{clearProps:'scale'});
  }
  function pauseAmbient() {
    ambient.forEach(({t,region})=>t.paused(document.hidden||!(region==='map'?mapInView:islandInView)));
  }
  function world(showMap) {
    mapMotion?.revert();islandMotion?.revert();mapMotion=islandMotion=null;ambient=[];
    if(reduce()||!window.gsap)return;
    if(showMap) {
      const scene=document.querySelector('.map-scene');
      mapMotion=gsap.context(()=>{
        gsap.from('.island',{y:14,opacity:.75,duration:.6,stagger:.07,ease:'power3.out',clearProps:'transform,opacity'});
        scene.querySelectorAll('.island-drift').forEach((art,i)=>{
          const t=gsap.to(art,{y:i%2?7:-7,duration:3.1+i*.35,delay:i*.18,repeat:-1,yoyo:true,ease:'sine.inOut'});
          ambient.push({t,region:'map'});
        });
        scene.querySelectorAll('.cloud').forEach((cloud,i)=>{
          const t=gsap.to(cloud,{x:i%2?-18:18,duration:8+i*2,repeat:-1,yoyo:true,ease:'sine.inOut'});
          ambient.push({t,region:'map'});
        });
        const t=gsap.to('.travel-path',{strokeDashoffset:-44,duration:8,repeat:-1,ease:'none'});
        ambient.push({t,region:'map'});
      },scene);
    } else {
      const interior=document.querySelector('#island-interior');
      if(!interior||interior.hidden)return;
      islandMotion=gsap.context(()=>{
        gsap.timeline({defaults:{duration:.4,ease:'power3.out',clearProps:'transform,opacity'}})
          .from('.island-heading',{y:10,opacity:.8})
          .from('.level-choice',{x:-8,opacity:.75,stagger:.045},'-.2');
        const art=interior.querySelector('.selected-art');
        if(art)ambient.push({t:gsap.to(art,{y:-4,duration:3.3,repeat:-1,yoyo:true,ease:'sine.inOut'}),region:'island'});
      },interior);
    }
    pauseAmbient();
  }
  function content() {
    contentMotion?.revert();contentMotion=null;
    if(reduce()||!window.gsap)return;
    const el=document.querySelector('#island-content');if(!el)return;
    contentMotion=gsap.context(()=>gsap.from(el.children,{y:10,opacity:.85,duration:.36,stagger:.035,ease:'power3.out',clearProps:'transform,opacity'}),el);
  }
  function goals(previous) {
    if(reduce()||!window.gsap)return;
    document.querySelectorAll('[data-goal-id]').forEach(el=>{
      const old=previous.get(el.dataset.goalId),next=+el.dataset.goalProgress;
      if(old===undefined||old===next)return;
      track(gsap.fromTo(el.querySelector('.goal-track>span'),{scaleX:old},{scaleX:next,duration:.7,ease:'power2.out'}));
      if(next===1)track(gsap.fromTo(el.querySelector('.goal-check'),{scale:.65},{scale:1,duration:.5,ease:'back.out(1.7)',clearProps:'transform'}));
    });
  }
  function toast() {
    if(reduce()||!window.gsap)return;
    track(gsap.fromTo('#toast',{y:8,opacity:.8},{y:0,opacity:1,duration:.25,ease:'power3.out',overwrite:true,clearProps:'transform,opacity'}));
  }
  function answer(input) {
    if(reduce()||!window.gsap)return;
    const label=input.closest('.answer-option');if(label)track(gsap.fromTo(label,{scale:.985},{scale:1,duration:.25,ease:'power2.out',overwrite:'auto',clearProps:'transform'}));
  }
  function feedback(element,correct) {
    if(!element||reduce()||!window.gsap)return;
    track(gsap.fromTo(element,{x:correct?0:-3},{x:0,duration:.08,repeat:correct?0:3,yoyo:true,ease:'power1.inOut',overwrite:'auto',clearProps:'transform'}));
  }
  function resetMotion() {stop();clearContexts();}
  function refreshMotion() {
    clearContexts();
    if(!initialized||reduce()||!window.gsap)return;
    world(!document.querySelector('.map-scene').hidden);
    // Только впервые попавшие в экран вспомогательные разделы получают короткий вход.
    const sections=[...document.querySelectorAll('.achievements,.guide')];
    if(window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      revealMotion=gsap.context(()=>sections.forEach(el=>gsap.from(el,{y:14,opacity:.85,duration:.5,ease:'power3.out',clearProps:'transform,opacity',scrollTrigger:{trigger:el,start:'top 92%',once:true}})));
    }
  }
  function init() {
    if(initialized)return;initialized=true;
    // Внешняя обёртка парит, само изображение реагирует на наведение без конфликта transform.
    document.querySelectorAll('.map-scene .island-picture').forEach(art=>{
      if(art.parentElement.classList.contains('island-drift'))return;
      const drift=document.createElement('span');drift.className='island-drift';art.before(drift);drift.append(art);
    });
    const hover=(event,enter)=>{
      if(reduce()||!window.gsap||event.pointerType==='touch')return;
      const island=event.target.closest('.island');if(!island||event.relatedTarget&&island.contains(event.relatedTarget))return;
      track(gsap.to(island.querySelector('.island-picture'),{scale:enter?1.035:1,duration:.25,ease:'power2.out',overwrite:'auto',clearProps:enter?'':'transform'}));
    };
    document.addEventListener('pointerover',event=>hover(event,true));
    document.addEventListener('pointerout',event=>hover(event,false));
    document.addEventListener('focusin',event=>hover(event,true));
    document.addEventListener('focusout',event=>hover(event,false));
    const press=event=>{
      if(reduce()||!window.gsap||event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
      const el=event.target.closest('.button,.island-tabs button,.level-choice');if(!el||el.disabled)return;
      track(gsap.fromTo(el,{scale:.975},{scale:1,duration:.22,ease:'power2.out',overwrite:'auto',clearProps:'transform'}));
    };
    document.addEventListener('pointerdown',press);document.addEventListener('keydown',press);
    document.addEventListener('visibilitychange',pauseAmbient);
    if(window.IntersectionObserver) {
      const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.target.classList.contains('map-scene'))mapInView=entry.isIntersecting;else islandInView=entry.isIntersecting;});pauseAmbient();});
      observer.observe(document.querySelector('.map-scene'));observer.observe(document.querySelector('#island-interior'));
    }
    addEventListener('pagehide',resetMotion);addEventListener('pageshow',event=>{if(event.persisted)refreshMotion();});
    if(window.gsap) {
      media=gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)',()=>{refreshMotion();return resetMotion;});
    }
  }
  window.StudyQuestAnimations={paintXp,xp,stars,celebrate,upgrade,stop,reduce,init,world,content,goals,toast,answer,feedback,refreshMotion};
})();
