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
    const t=s.timing;t.pausedAt=Date.now();t.anchorAt=null;t.nextStartAt=null;return true;
  }
  function resume(s){
    if(!open(s)||!stamp(s.timing.pausedAt))return false;
    const t=s.timing;t.pausedMs+=Math.max(0,Date.now()-t.pausedAt);t.pausedAt=null;t.anchorAt=null;t.nextStartAt=null;return true;
  }
  function finish(s){
    const t=s?.timing;if(!t||t.endedAt!=null)return;
    t.endedAt=s.date===today()?Date.now():endFor(s);
    if(s.date!==today())t.estimatedEnd=true;
    t.anchorAt=null;t.nextStartAt=null;
  }
  function beginSet(s){
    const a=anchor(s),t=s?.timing;
    if(!running(s)||a==null||t.nextStartAt!=null)return false;
    t.nextStartAt=Math.max(a,Date.now());return true;
  }
  function setComplete(s,z){
    if(!z.done){delete z.timing;return}
    if(!running(s))return;
    const t=s.timing,now=Date.now(),previous=anchor(s);
    const measured=previous!=null&&stamp(t.nextStartAt)&&t.nextStartAt>=previous&&t.nextStartAt<=now;
    z.timing={completedAt:now};
    if(previous!=null&&previous<now){
      z.timing.previousAt=previous;
      if(measured)z.timing.nextStartAt=t.nextStartAt;
    }
    t.anchorAt=now;t.nextStartAt=null;
  }
  function setCleared(z){delete z.timing}
  function metrics(s,z){
    const t=z?.timing;
    if(!z?.done||!stamp(t?.completedAt))return null;
    const prev=stamp(t.previousAt)&&t.previousAt<t.completedAt&&recorded(s).includes(t.previousAt)?t.previousAt:null;
    const gap=prev==null?null:Math.round((t.completedAt-prev)/1000);
    const rest=gap!=null&&stamp(t.nextStartAt)&&t.nextStartAt>=prev&&t.nextStartAt<=t.completedAt?Math.round((t.nextStartAt-prev)/1000):null;
    return {completedAt:t.completedAt,gap,rest};
  }
  const timeOf=n=>new Date(n).toLocaleTimeString('en-AU',{hour:'numeric',minute:'2-digit'});
  function meta(s,z,withTime=true){
    const m=metrics(s,z);if(!m)return '';
    const parts=withTime?[timeOf(m.completedAt)]:[];
    if(m.rest!=null)parts.push('Rest '+human(m.rest));
    else if(m.gap!=null)parts.push('Set gap '+human(m.gap));
    return parts.join(' · ');
  }
  function row(s,z){
    const txt=meta(s,z);
    return txt?'<div class="setTimingMeta">'+esc(txt)+'</div>':'';
  }
  function report(s,z){
    const m=metrics(s,z);if(!m)return '';
    return ' ['+timeOf(m.completedAt)+(m.rest!=null?', rest '+human(m.rest):m.gap!=null?', set-to-set '+human(m.gap):'')+']';
  }
  const csvHeaders=['Workout elapsed seconds','Set completed at (ISO)','Set-to-set gap seconds','Measured rest seconds'];
  function csvValues(s,z){
    const m=metrics(s,z);return [elapsed(s)??'',m?new Date(m.completedAt).toISOString():'',m?.gap??'',m?.rest??''];
  }
  function sessionPanel(s){
    if(!s)return '';
    const t=s.timing;
    if(!t)return s.date===today()&&!s.finished?'<div class="workoutTimingHeader"><button class="primary finish" data-action="startTimedWorkout">Start workout timer</button><small>Track workout time and set intervals from now.</small></div>':'';
    const saved=t.endedAt!=null||s.finished||s.date!==today();
    return '<div class="workoutTimingHeader"><div class="row between"><div><small>'+ (saved?'Workout duration':t.pausedAt?'Workout paused':'Workout elapsed') +'</small><strong data-workout-clock>'+clock(elapsed(s))+'</strong>'+(t.estimatedEnd?'<small>Estimated end</small>':'')+'</div>'+
      (!saved?'<button class="small" data-action="'+(t.pausedAt?'resumeTimedWorkout':'pauseTimedWorkout')+'">'+(t.pausedAt?'Resume timer':'Pause timer')+'</button>':'')+'</div></div>';
  }
  function toolbar(s){
    if(!open(s))return '';
    return '<div class="workoutTimingStrip" id="workoutTimingStrip"><div class="workoutClock"><small id="workoutClockLabel">Workout</small><b data-workout-clock>'+clock(elapsed(s))+'</b></div>'+
      '<div class="restCountdown" id="restCountdown" hidden><div><small>REST</small><b id="restRemaining">00:00</b></div><div class="restTrack"><i id="restTrackFill"></i></div></div>'+
      '<button type="button" class="timingStartSet" data-action="beginTimedSet" id="beginTimedSet" aria-label="Start next set to measure rest" hidden>Start set</button></div>';
  }
  function update(){
    if(typeof tab==='undefined'||tab!=='train')return;
    const s=session(date);
    if(!s?.timing)return;
    const value=clock(elapsed(s));document.querySelectorAll('[data-workout-clock]').forEach(el=>{if(el.textContent!==value)el.textContent=value});
    const root=$('#workoutTimingStrip');if(!root)return;
    const t=s.timing,r=prefs(),a=anchor(s),isRunning=running(s),started=t.nextStartAt!=null&&a!=null;
    $('#workoutClockLabel').textContent=t.pausedAt?'Paused':'Workout';
    const b=$('#beginTimedSet');b.hidden=!isRunning||a==null||!r.restEnabled;b.disabled=started;b.textContent=started?'Set started':'Start set';
    const rem=a==null?0:Math.max(0,r.restSeconds*1000-(Date.now()-a));
    const display=!!(isRunning&&r.restEnabled&&a!=null&&!started&&rem>0);
    const timer=$('#restCountdown');timer.hidden=!display;
    if(display){
      const v=clock(Math.ceil(rem/1000)),label=$('#restRemaining');
      if(label.textContent!==v)label.textContent=v;
      $('#restTrackFill').style.width=Math.min(100,100*rem/(r.restSeconds*1000))+'%';
    }
    root.classList.toggle('restActive',display);
  }
  function settings(){
    const p=prefs();
    return '<section class="panel"><h2>Workout timing</h2><label class="checklabel"><input type="checkbox" id="restTimerEnabled" '+(p.restEnabled?'checked':'')+'> Show automatic rest countdown</label><label class="label" for="restTimerSeconds">Rest countdown duration</label><select id="restTimerSeconds">'+intervals.map(n=>'<option value="'+n+'" '+(n===p.restSeconds?'selected':'')+'>'+human(n)+'</option>').join('')+'</select><p class="muted">Tick a set to start the countdown. It disappears automatically at zero. Set-to-set time includes your next set; optionally tap Start set to measure the actual rest. Workout and set timing are saved on this device.</p><small>Countdowns use timestamps and catch up when you return to the app. They do not depend on a background timer.</small></section>';
  }
  function change(el){
    if(!['restTimerEnabled','restTimerSeconds'].includes(el.id))return false;
    const p=prefs();if(el.id==='restTimerEnabled')p.restEnabled=el.checked;else if(intervals.includes(+el.value))p.restSeconds=+el.value;
    data.workoutTimingSettings=p;save();update();if(storageOK)toast('Workout timing settings saved');return true;
  }
  function action(a,s){
    if(!['startTimedWorkout','pauseTimedWorkout','resumeTimedWorkout','beginTimedSet'].includes(a))return false;
    const changed=a==='startTimedWorkout'?start(s):a==='pauseTimedWorkout'?pause(s):a==='resumeTimedWorkout'?resume(s):beginSet(s);
    if(changed){save();if(a==='beginTimedSet')update();else renderTrain()}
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
        (t.estimatedEnd!==undefined&&typeof t.estimatedEnd!=='boolean'))throw Error('Invalid workout timer');
    }
    for(const x of s.ex)for(const z of x.sets){
      const v=z.timing;if(v===undefined)continue;
      if(!v||typeof v!=='object'||!z.done||!stamp(v.completedAt)||
        (v.previousAt!=null&&(!stamp(v.previousAt)||v.previousAt>=v.completedAt))||
        (v.nextStartAt!=null&&(!stamp(v.nextStartAt)||!stamp(v.previousAt)||v.nextStartAt<v.previousAt||v.nextStartAt>v.completedAt)))throw Error('Invalid set timing');
    }
  }
  function init(){
    setInterval(update,250);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
    window.addEventListener('pageshow',update);
    update();
  }
  return {start,finish,setComplete,setCleared,elapsed,duration,row,meta,report,csvHeaders,csvValues,sessionPanel,toolbar,update,settings,change,action,validateSettings,validateSession,init};
})();
