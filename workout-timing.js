// Forge Training — local, timestamp-based workout and set timing.
// A completion-to-completion gap includes the subsequent set; precise rest
// requires the optional Start set tap. Never infer timestamps for old logs.
const WorkoutTiming=(()=>{
  const intervals=[30,45,60,90,120,150,180,240,300];
  const stamp=n=>Number.isSafeInteger(n)&&n>0&&n<=8640000000000000;
  const prefs=()=>({restEnabled:true,restSeconds:60,...data.workoutTimingSettings});
  const clock=seconds=>{
    const n=Math.max(0,Math.floor(seconds||0)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;
    return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
  };
  const human=seconds=>{
    const n=Math.max(0,Math.round(seconds||0)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;
    return h?h+'h '+m+'m':m?m+'m'+(s?' '+s+'s':''):s+'s';
  };
  const recorded=s=>(s?.ex||[]).flatMap(x=>x.sets.filter(z=>z.done&&stamp(z.timing?.completedAt)).map(z=>z.timing.completedAt));
  const anchor=s=>stamp(s?.timing?.anchorAt)&&recorded(s).includes(s.timing.anchorAt)?s.timing.anchorAt:null;
  const running=s=>!!(s&&s.date===today()&&!s.finished&&stamp(s.timing?.startedAt)&&s.timing.endedAt==null&&s.timing.pausedAt==null);
  const open=s=>!!(s&&s.date===today()&&!s.finished&&stamp(s.timing?.startedAt)&&s.timing.endedAt==null);
  const endFor=s=>s.timing?.endedAt??(s.date===today()?Date.now():Math.max(s.timing.startedAt,s.timing.pausedAt||0,...recorded(s)));
  function elapsed(s){
    const t=s?.timing;if(!stamp(t?.startedAt))return null;
    const end=endFor(s);
    return Math.max(0,Math.floor((Math.min(end,t.pausedAt??end)-t.startedAt-(t.pausedMs||0))/1000));
  }
  function duration(s){
    const n=elapsed(s);
    return n==null?'':human(n)+(s.timing.estimatedEnd?' (estimated end)':'');
  }
  function start(s){
    if(!s||s.finished||s.date!==today()||s.timing)return false;
    s.timing={startedAt:Date.now(),endedAt:null,pausedAt:null,pausedMs:0,anchorAt:null,nextStartAt:null};
    return true;
  }
  function pause(s){
    if(!running(s))return false;
    const t=s.timing;t.pausedAt=Date.now();t.anchorAt=null;clearStart(t);return true;
  }
  function resume(s){
    if(!open(s)||!stamp(s.timing.pausedAt))return false;
    const t=s.timing;t.pausedMs+=Math.max(0,Date.now()-t.pausedAt);t.pausedAt=null;t.anchorAt=null;clearStart(t);return true;
  }
  function finish(s){
    const t=s?.timing;if(!t||t.endedAt!=null)return;
    t.endedAt=s.date===today()?Date.now():endFor(s);
    if(s.date!==today())t.estimatedEnd=true;
    t.anchorAt=null;clearStart(t);
  }
  function clearStart(t){t.nextStartAt=null;delete t.currentSet}
  const nextSet=s=>{
    for(let i=0;i<s.ex.length;i++){const x=s.ex[i];const j=x.sets.findIndex(z=>!z.done);if(j>=0)return {i,j,x,z:x.sets[j]}}
    return null;
  };
  function targetSet(s){
    const ref=s?.timing?.currentSet;
    if(!ref)return null;
    const i=s.ex.findIndex(x=>x.id===ref.exerciseId),x=s.ex[i],j=ref.setIndex,z=x?.sets[j];
    return z&&!z.done?{i,j,x,z}:null;
  }
  function liveStart(s){return running(s)&&stamp(s.timing.nextStartAt)}
  function matches(s,x,j){const r=s?.timing?.currentSet;return !!(r&&r.exerciseId===x?.id&&r.setIndex===j)}
  function beginSet(s,x,j){
    if(!running(s)||liveStart(s)||!x?.sets[j]||x.sets[j].done)return false;
    const t=s.timing,a=anchor(s);t.nextStartAt=Math.max(a??0,Date.now());
    t.currentSet={exerciseId:x.id,setIndex:j};
    return true;
  }
  function cancelSet(s){if(!liveStart(s))return false;clearStart(s.timing);return true}
  // A checked set can still be logged without a Start tap. Never mistake
  // the completion-to-completion interval for the actual rest period.
  function canComplete(s,x,j){
    if(!liveStart(s)||!s.timing.currentSet||matches(s,x,j))return true;
    toast('Finish or cancel the set already underway first.');return false;
  }
  function setComplete(s,z,x,j){
    if(!z.done){delete z.timing;return}
    if(!running(s))return;
    const t=s.timing,now=Date.now(),previous=anchor(s);
    const started=stamp(t.nextStartAt)&&t.nextStartAt<=now&&(!t.currentSet||matches(s,x,j))?t.nextStartAt:null;
    z.timing={completedAt:now};
    if(started!=null)z.timing.setStartedAt=started;
    if(previous!=null&&previous<now){
      z.timing.previousAt=previous;
      if(started!=null&&started>=previous)z.timing.nextStartAt=started; // v1.17-compatible measured rest
    }
    t.anchorAt=now;clearStart(t);
  }
  function setCleared(z){delete z.timing}
  function metrics(s,z){
    const t=z?.timing;
    if(!z?.done||!stamp(t?.completedAt))return null;
    const prev=stamp(t.previousAt)&&t.previousAt<t.completedAt&&recorded(s).includes(t.previousAt)?t.previousAt:null;
    const gap=prev==null?null:Math.round((t.completedAt-prev)/1000);
    const candidate=t.setStartedAt??t.nextStartAt;
    const started=stamp(candidate)&&candidate<=t.completedAt?candidate:null;
    const rest=prev!=null&&started!=null&&started>=prev?Math.round((started-prev)/1000):null;
    const duration=started==null?null:Math.round((t.completedAt-started)/1000);
    return {completedAt:t.completedAt,startedAt:started,gap,rest,duration};
  }
  function timed(s){return open(s)}
  function cell(s,x,i,z,j){
    const disabled=s.finished?'disabled':'',n=j+1;
    const tick='<button aria-label="Mark set '+n+' '+(z.done?'incomplete':'complete')+'" aria-pressed="'+z.done+'" class="tick '+(z.done?'on':'')+'" data-action="tick" data-i="'+i+'" data-j="'+j+'" '+disabled+'>'+(z.done?'✓':'○')+'</button>';
    if(!timed(s)||z.done)return tick;
    const active=liveStart(s),same=active&&matches(s,x,j),other=active&&!same&&!!s.timing.currentSet;
    const startDisabled=(!running(s)||active&&!same)?'disabled':'';
    return '<button type="button" class="rowSetStart '+(same?'setRunning':'')+'" aria-label="'+(same?'Cancel':'Start')+' set '+n+'" data-action="'+(same?'cancelRowSet':'beginRowSet')+'" data-i="'+i+'" data-j="'+j+'" '+startDisabled+'><span aria-hidden="true">'+(same?'×':'▶')+'</span><small>'+(same?'Cancel':'Start')+'</small></button>'+
      '<button type="button" aria-label="Mark set '+n+' complete" aria-pressed="false" class="tick rowSetDone '+(same?'setRunning':'')+'" data-action="tick" data-i="'+i+'" data-j="'+j+'" '+(other?'disabled':'')+'><span aria-hidden="true">✓</span><small>Done</small></button>';
  }
  function rowControls(s,x,i,z,j){
    return '<div class="setActions" data-set-i="'+i+'" data-set-j="'+j+'">'+cell(s,x,i,z,j)+'</div>';
  }
  function refreshControls(s){
    if(tab!=='train'||session(date)!==s)return;
    document.querySelectorAll('.setActions[data-set-i]').forEach(el=>{
      const i=+el.dataset.setI,j=+el.dataset.setJ,x=s.ex[i],z=x?.sets[j];
      if(!z)return;
      const next=cell(s,x,i,z,j);
      if(el.dataset.rendered!==next){el.innerHTML=next;el.dataset.rendered=next}
      el.closest('.setgrid')?.classList.toggle('currentSetRow',!!(liveStart(s)&&matches(s,x,j)&&!z.done));
    });
  }
  const timeOf=n=>new Date(n).toLocaleTimeString('en-AU',{hour:'numeric',minute:'2-digit'});
  function meta(s,z,withTime=true){
    const m=metrics(s,z);if(!m)return '';
    const parts=withTime?[timeOf(m.completedAt)]:[];
    if(m.rest!=null)parts.push('Rest before '+human(m.rest));
    else if(m.gap!=null)parts.push('Gap (incl. set) '+human(m.gap));
    if(m.duration!=null)parts.push('Set '+human(m.duration));
    return parts.join(' · ');
  }
  function row(s,z){
    const txt=meta(s,z);
    return txt?'<div class="setTimingMeta">'+esc(txt)+'</div>':'';
  }
  function report(s,z){
    const m=metrics(s,z);if(!m)return '';
    return ' ['+timeOf(m.completedAt)+(m.rest!=null?', rest before '+human(m.rest):m.gap!=null?', set-to-set gap incl. set '+human(m.gap):'')+(m.duration!=null?', set duration '+human(m.duration):'')+']';
  }
  const csvHeaders=['Workout elapsed seconds','Set completed at (ISO)','Set-to-set gap seconds','Measured rest seconds','Set started at (ISO)','Set duration seconds'];
  function csvValues(s,z){
    const m=metrics(s,z);return [elapsed(s)??'',m?new Date(m.completedAt).toISOString():'',m?.gap??'',m?.rest??'',m?.startedAt!=null?new Date(m.startedAt).toISOString():'',m?.duration??''];
  }
  function sessionPanel(s){
    if(!s)return '';
    const t=s.timing;
    if(!t)return s.date===today()&&!s.finished?'<div class="workoutTimingHeader"><button class="primary finish" data-action="startTimedWorkout">Start workout timer</button><small>Track workout time and set intervals from now.</small></div>':'';
    if(open(s))return ''; // The active workout clock and pause controls live in the fixed dock.
    return '<div class="workoutTimingHeader"><div class="row between"><div><small>Workout duration</small><strong data-workout-clock>'+clock(elapsed(s))+'</strong>'+(t.estimatedEnd?'<small>Estimated end</small>':'')+'</div></div></div>';
  }
  // Dock belongs to today's timed workout, regardless of selected date or tab.
  const active=()=>session(today());
  const dockMarkup=()=>'<div class="workoutDockInner"><div class="workoutTimingStrip" id="workoutTimingStrip">'+
    '<div class="workoutClock"><small id="workoutClockLabel">WORKOUT</small><b id="activeWorkoutClock">00:00</b></div>'+
    '<div class="workoutRest"><small id="restLabel">REST</small><div class="restCountdown" id="restCountdown" hidden><b id="restRemaining">00:00</b><div class="restTrack"><i id="restTrackFill"></i></div></div><b id="restStatus" class="restStatus">Waiting</b><small id="setPhaseDetail" class="setPhaseDetail" hidden></small></div>'+
    '<div class="timingActions"><button type="button" class="timingControl" data-action="pauseTimedWorkout" id="dockPause" aria-label="Pause workout timer">Ⅱ Pause</button>'+
    '<button type="button" class="timingStartSet" data-action="beginTimedSet" id="beginTimedSet" aria-label="Start next set to measure rest" disabled>Start next</button></div></div></div>';
  const setText=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value};
  let dockHeight=0,viewportTop=0,resizeObserver;
  function syncDockHeight(){
    const dock=$('#workoutDock');
    const next=dock&&!dock.hidden?Math.ceil(dock.getBoundingClientRect().height):0;
    if(next!==dockHeight){dockHeight=next;document.documentElement.style.setProperty('--workout-dock-height',next+'px')}
  }
  function syncViewport(){
    // The visual viewport can pan during iOS keyboard input. The dock follows
    // its visible top rather than the scroll position of the document.
    const vv=window.visualViewport;
    const next=vv?Math.max(0,Math.round(vv.offsetTop)):0;
    if(next!==viewportTop){viewportTop=next;document.documentElement.style.setProperty('--workout-vv-top',next+'px')}
  }
  function update(){
    if(typeof tab==='undefined')return;
    const selected=tab==='train'?session(date):null;
    if(selected?.timing)document.querySelectorAll('[data-workout-clock]').forEach(el=>setText(el,clock(elapsed(selected))));
    const dock=$('#workoutDock');if(!dock)return;
    const s=active(),show=open(s);
    if(!show){
      if(!dock.hidden){dock.hidden=true;document.documentElement.classList.remove('workoutDocked');syncDockHeight()}
      return;
    }
    if(!dock.firstElementChild)dock.innerHTML=dockMarkup();
    if(dock.hidden){dock.hidden=false;syncViewport();syncDockHeight();document.documentElement.classList.add('workoutDocked')}
    const t=s.timing,r=prefs(),a=anchor(s),isRunning=running(s);
    // A row that was removed/replaced no longer owns an active timer.
    if(liveStart(s)&&t.currentSet&&!targetSet(s)){clearStart(t);save();refreshControls(s)}
    const started=liveStart(s),target=targetSet(s),next=nextSet(s);
    setText($('#activeWorkoutClock'),clock(elapsed(s)));
    setText($('#workoutClockLabel'),t.pausedAt?'PAUSED':'WORKOUT');
    const pauseButton=$('#dockPause');
    pauseButton.dataset.action=t.pausedAt?'resumeTimedWorkout':'pauseTimedWorkout';
    pauseButton.setAttribute('aria-label',t.pausedAt?'Resume workout timer':'Pause workout timer');
    setText(pauseButton,t.pausedAt?'▶ Resume':'Ⅱ Pause');
    const b=$('#beginTimedSet');
    b.disabled=!isRunning||(!started&&!next);
    b.dataset.action=started?'cancelTimedSet':'beginTimedSet';
    b.setAttribute('aria-label',started?'Cancel active set':next?'Start '+exercise(s.day,next.x.id).name+' set '+(next.j+1):'No remaining sets');
    setText(b,started?'Cancel set':'Start next');
    const rem=a==null?0:Math.max(0,r.restSeconds*1000-(Date.now()-a));
    const display=!!(isRunning&&r.restEnabled&&a!=null&&!started&&rem>0);
    const timer=$('#restCountdown'),status=$('#restStatus'),detail=$('#setPhaseDetail');
    timer.hidden=!display;status.hidden=display;
    setText($('#restLabel'),started?'SET TIME':'REST');
    status.classList.toggle('liveSetClock',!!started);
    if(display){
      setText($('#restRemaining'),clock(Math.ceil(rem/1000)));
      $('#restTrackFill').style.width=Math.min(100,100*rem/(r.restSeconds*1000))+'%';
    }else if(started){
      setText(status,clock(Math.max(0,(Date.now()-t.nextStartAt)/1000)));
    }else{
      setText(status,t.pausedAt?'Paused':!r.restEnabled?'Off':a==null?'Ready':'Ready');
    }
    const detailText=started?(a!=null?'Rest '+human(Math.max(0,(t.nextStartAt-a)/1000)):'First set / no prior rest'):isRunning&&a!=null&&r.restEnabled?'Elapsed '+clock(Math.max(0,(Date.now()-a)/1000)):'';
    detail.hidden=!detailText;setText(detail,detailText);
    $('#workoutTimingStrip').classList.toggle('restActive',display);
    $('#workoutTimingStrip').classList.toggle('setActive',!!started);
    syncDockHeight();
  }
  function settings(){
    const p=prefs();
    return '<section class="panel"><h2>Workout timing</h2><label class="checklabel"><input type="checkbox" id="restTimerEnabled" '+(p.restEnabled?'checked':'')+'> Show automatic rest countdown</label><label class="label" for="restTimerSeconds">Rest countdown duration</label><select id="restTimerSeconds">'+intervals.map(n=>'<option value="'+n+'" '+(n===p.restSeconds?'selected':'')+'>'+human(n)+'</option>').join('')+'</select><p class="muted">Tap Start beside a set before lifting, then Done in that same row when you finish. Rest ends at Start, and set time ends at Done. If you only tap Done, the app logs the set without claiming a measured rest. At zero the countdown becomes Ready; actual rest keeps tracking until Start.</p><small>Countdowns use timestamps and catch up when you return to the app. They do not depend on a background timer.</small></section>';
  }
  function change(el){
    if(!['restTimerEnabled','restTimerSeconds'].includes(el.id))return false;
    const p=prefs();if(el.id==='restTimerEnabled')p.restEnabled=el.checked;else if(intervals.includes(+el.value))p.restSeconds=+el.value;
    data.workoutTimingSettings=p;save();update();if(storageOK)toast('Workout timing settings saved');return true;
  }
  function action(a,s,i,j){
    if(!['startTimedWorkout','pauseTimedWorkout','resumeTimedWorkout','beginTimedSet','cancelTimedSet','beginRowSet','cancelRowSet'].includes(a))return false;
    const isRow=a==='beginRowSet'||a==='cancelRowSet';
    const target=a==='startTimedWorkout'||isRow?s:active();
    let changed=false;
    if(a==='startTimedWorkout')changed=start(target);
    else if(a==='pauseTimedWorkout')changed=pause(target);
    else if(a==='resumeTimedWorkout')changed=resume(target);
    else if(a==='cancelTimedSet'||a==='cancelRowSet')changed=cancelSet(target);
    else if(a==='beginRowSet')changed=beginSet(target,target?.ex[i],j);
    else if(target){const n=nextSet(target);if(n)changed=beginSet(target,n.x,n.j)}
    if(changed){save();if(a==='startTimedWorkout')renderTrain();else{refreshControls(target);update()}}
    return true;
  }
  function validateSettings(v){
    if(v===undefined)return;
    if(!v||typeof v!=='object'||typeof v.restEnabled!=='boolean'||!intervals.includes(v.restSeconds))throw Error('Invalid workout timing settings');
  }
  function validateSession(s){
    const t=s.timing;
    if(t!==undefined){
      if(!t||typeof t!=='object'||!stamp(t.startedAt)||!Number.isSafeInteger(t.pausedMs)||t.pausedMs<0||
        ['endedAt','pausedAt','anchorAt','nextStartAt'].some(k=>t[k]!=null&&(!stamp(t[k])||t[k]<t.startedAt))||
        (t.estimatedEnd!==undefined&&typeof t.estimatedEnd!=='boolean')||(t.currentSet!=null&&(!t.currentSet||typeof t.currentSet.exerciseId!=='string'||!Number.isInteger(t.currentSet.setIndex)||t.currentSet.setIndex<0||t.currentSet.setIndex>=12||!stamp(t.nextStartAt))))throw Error('Invalid workout timer');
    }
    for(const x of s.ex)for(const z of x.sets){
      const v=z.timing;if(v===undefined)continue;
      if(!v||typeof v!=='object'||!z.done||!stamp(v.completedAt)||
        (v.previousAt!=null&&(!stamp(v.previousAt)||v.previousAt>=v.completedAt))||
        (v.nextStartAt!=null&&(!stamp(v.nextStartAt)||!stamp(v.previousAt)||v.nextStartAt<v.previousAt||v.nextStartAt>v.completedAt))||(v.setStartedAt!=null&&(!stamp(v.setStartedAt)||v.setStartedAt>v.completedAt)))throw Error('Invalid set timing');
    }
  }
  function init(){
    const dock=$('#workoutDock');
    if(dock&&typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(syncDockHeight);resizeObserver.observe(dock)}
    window.addEventListener('resize',()=>{syncViewport();syncDockHeight()},{passive:true});
    window.visualViewport?.addEventListener('resize',syncViewport,{passive:true});
    window.visualViewport?.addEventListener('scroll',syncViewport,{passive:true});
    setInterval(update,250);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncViewport();update()}});
    window.addEventListener('pageshow',()=>{syncViewport();update()});
    update();
  }
  return {start,finish,setComplete,setCleared,canComplete,timed,rowControls,refreshControls,elapsed,duration,row,meta,report,csvHeaders,csvValues,sessionPanel,update,settings,change,action,validateSettings,validateSession,init};
})();
