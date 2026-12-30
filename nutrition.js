// Forge Training – food records are stored in the existing on-device backup.
const Nutrition=(()=>{
  const fields={kcal:'Calories',protein:'Protein',carbs:'Carbs',fat:'Fat',fibre:'Fibre',sugar:'Sugars',sodium:'Sodium'};
  const keys=Object.keys(fields),main=keys.slice(0,4),meals=['Breakfast','Lunch','Dinner','Snacks'];
  const goals=['Track intake','Lose weight','Maintain weight','Gain weight'];
  const labels={g:'100 g',mL:'100 mL',serving:'1 serving'};
  const sheet=document.getElementById('foodSheet');
  const unit=k=>k==='kcal'?'kcal':k==='sodium'?'mg':'g';
  const val=n=>n==null?'—':Number(n.toFixed(1)).toLocaleString('en-AU');
  const round=n=>Math.round(n*10000)/10000;
  const num=v=>v==null||String(v).trim()===''||!Number.isFinite(+v)||+v<0?null:+v;
  const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const positive=v=>Number.isFinite(v)&&v>0&&v<=100000;
  const dayOK=d=>validDate(d)&&addDays(d,0)===d;
  const timeOK=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
  const localTime=(d=new Date())=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  const dateTime=(d,t)=>new Date(d+'T'+t+':00').getTime();
  const timeLabel=t=>timeOK(t)?t:'Time not set';
  const timeField=(id,value)=>`<label class="label mealTimeField">Time eaten<input type="time" id="${id}" value="${esc(value||'')}"><small>Change this if you ate earlier. Leave blank if unknown.</small></label>`;
  const nutrients=v=>isObj(v)&&keys.every(k=>v[k]==null||Number.isFinite(v[k])&&v[k]>=0&&v[k]<=100000);
  function validate(n){
    if(n===undefined)return;
    const fail=()=>{throw Error('Invalid nutrition backup')};
    if(!isObj(n)||!isObj(n.days)||!isObj(n.goals))fail();
    for(const [d,g] of Object.entries(n.goals)){
      if(!dayOK(d)||!nutrients(g)||!goals.includes(g.aim)||!positive(g.kcal))fail();
    }
    if(n.reminders!==undefined){
      const r=n.reminders;
      if(!isObj(r)||typeof r.enabled!=='boolean'||typeof r.phone!=='boolean'||!Number.isInteger(r.interval)||r.interval<60||r.interval>360||!timeOK(r.start)||!timeOK(r.end)||r.start>=r.end)fail();
    }
    if(n.recipes!==undefined){
      if(!Array.isArray(n.recipes)||n.recipes.length>2000)fail();
      for(const r of n.recipes){
        if(!isObj(r)||typeof r.name!=='string'||!r.name.trim()||r.name.length>180||!Number.isFinite(r.servings)||r.servings<1||r.servings>1000||!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.length>200)fail();
        validate({goals:{},days:{[today()]:r.ingredients}});
        const v=recipeValues(r);if(!nutrients(v)||v.kcal==null)fail();
      }
    }
    for(const [d,entries] of Object.entries(n.days)){
      if(!dayOK(d)||!Array.isArray(entries))fail();
      for(const f of entries)if(!isObj(f)||typeof f.name!=='string'||!f.name.trim()||f.name.length>180||
        typeof f.code!=='string'||!/^\d{0,14}$/.test(f.code)||!meals.includes(f.meal)||!Object.hasOwn(labels,f.unit)||
        (f.eatenTime!=null&&!timeOK(f.eatenTime))||(f.loggedAt!=null&&(typeof f.loggedAt!=='string'||!Number.isFinite(Date.parse(f.loggedAt))))||
        !positive(f.qty)||!nutrients(f.values)||f.values.kcal==null||typeof f.byServe!=='boolean'||
        (f.portion!=null&&!positive(f.portion))||(f.byServe&&f.unit!=='serving'&&!f.portion))fail();
    }
  }
  let day=today(),calendarToday=day,meal='',stream=null,loop=0,run=0,request=null;
  let recipeDraft=null,recipeIndex=-1,ingredientMode=false,ingredientIndex=-1;
  const book=()=>data.nutrition||{goals:{},days:{}};
  const goalAt=d=>book().goals[Object.keys(book().goals).filter(k=>k<=d).sort().at(-1)];
  const entries=d=>book().days[d]||[];
  const mealNow=()=>{let h=new Date().getHours();return meals[h<11?0:h<15?1:h<21?2:3]};
  function commit(next,msg){
    const prev=data.nutrition;
    validate(next);
    data.nutrition=next;save();
    if(!storageOK){data.nutrition=prev;$('#foodError').textContent='Storage full or unavailable. Changes were not saved.';return}
    close();renderFood();toast(msg);
  }
  function scale(f){
    return f.unit==='serving'?f.qty:f.qty*(f.byServe?f.portion:1)/100;
  }
  function amount(f){
    if(f.source==='sushi-train'&&f.restaurantPiece&&f.unit==='serving')return val(f.qty)+' piece'+(f.qty===1?'':'s');
    if(f.unit==='serving'||f.byServe)return val(f.qty)+' serving'+(f.qty===1?'':'s')+(f.unit==='serving'?'':' · '+val(f.qty*f.portion)+' '+f.unit);
    return val(f.qty)+' '+f.unit;
  }
  function totals(items){
    const sums={},missing={};
    for(const k of keys){
      const known=items.filter(f=>f.values[k]!=null);
      sums[k]=known.length||!items.length?round(known.reduce((s,f)=>s+scale(f)*f.values[k],0)):null;
      missing[k]=known.length<items.length;
    }
    return {sums,missing};
  }
  function summary(d,items){
    const g=goalAt(d),{sums,missing}=totals(items),used=sums.kcal;
    const diff=g?Math.round((g.kcal-used)*10)/10:null,over=g&&diff<0;
    const pct=g?Math.min(100,used/g.kcal*100):0;
    const message=!g?'Set your own daily calorie and macro goals.':over?val(-diff)+' kcal over goal':diff===0?'Calorie goal reached':val(diff)+' kcal remaining';
    const largest=over?meals.map(m=>[m,totals(items.filter(f=>f.meal===m)).sums.kcal]).sort((a,b)=>b[1]-a[1])[0]:null;
    const meter=k=>{
      const n=sums[k],target=g?.[k],excess=target&&n!=null?Math.round((n-target)*10)/10:null;
      const balance=excess==null?'':excess>0?val(excess)+' g over':missing[k]?'Partial total':excess===0?'At goal':val(-excess)+' g to go';
      return `<div class="foodMacro"><small>${fields[k]}</small><div><b>${val(n)}</b>${target?' / '+val(target):''} g</div>
        ${target?`<div class="progress"><i style="width:${Math.min(100,(n||0)/target*100)}%"></i></div><small class="${excess>0?'warning':''}">${balance}</small>`:''}</div>`;
    };
    return `<section class="panel foodSummary ${over?'foodOver':''}">
      <div class="row between"><div class="eyebrow">${g?.aim||'Daily intake'}</div><button class="small" data-food="goals">${g?'Edit goals':'Set goals'}</button></div>
      <div class="energy"><div class="foodRing" style="--fill:${pct}%"><div><strong>${val(used)}</strong><small>kcal logged</small></div></div>
      <div class="grow"><h2>${message}</h2>${g?`<small>${val(g.kcal)} kcal goal · ${val(used/g.kcal*100)}%</small>`:''}<small>${val(used*4.184)} kJ logged</small></div></div>
      ${largest?`<p class="foodInsight">Largest meal · ${largest[0]} accounted for ${val(largest[1])} kcal (${Math.round(100*largest[1]/used)}% of this day's log).</p>`:''}
      <div class="foodMacros">${main.slice(1).map(meter).join('')}</div>
      <details><summary>Fibre, sugars &amp; sodium</summary>${keys.slice(4).map(k=>`<div class="row between"><span>${fields[k]}</span><b>${val(sums[k])} ${unit(k)}${missing[k]?' *':''}</b></div>`).join('')}</details>
      ${keys.some(k=>missing[k])?`<small class="warning">Missing label values for ${keys.filter(k=>missing[k]).map(k=>fields[k].toLowerCase()).join(', ')}. Totals include known values only.</small>`:''}
    </section>`;
  }
  function weekPanel(){
    const days=Array.from({length:7},(_,i)=>addDays(day,i-6));
    const logged=days.filter(d=>entries(d).length);
    if(!logged.length)return '';
    const calories=d=>totals(entries(d)).sums.kcal;
    const comparable=logged.filter(d=>goalAt(d));
    const over=comparable.filter(d=>calories(d)>goalAt(d).kcal);
    const avg=logged.reduce((s,d)=>s+calories(d),0)/logged.length;
    const difference=comparable.length?Math.round(comparable.reduce((sum,d)=>sum+calories(d)-goalAt(d).kcal,0)/comparable.length):0;
    const top=Math.max(1,...days.flatMap(d=>[goalAt(d)?.kcal||0,calories(d)]));
    return `<section class="panel"><h2>Last 7 days</h2><p>${val(avg)} kcal average · ${logged.length} of 7 days logged</p>
      <div class="foodBars">${days.map(d=>`<button data-food="date" data-value="${d}" class="${d===day?'selected':''}" aria-label="${dateFmt(d)}, ${entries(d).length?val(calories(d))+' kcal':'no entries'}">
        <span><i style="height:${calories(d)/top*100}%;background:var(--${over.includes(d)?'warn':'accent'})"></i>${goalAt(d)?`<b style="bottom:${goalAt(d).kcal/top*100}%"></b>`:''}</span>${DAY[dayOf(d)]}</button>`).join('')}</div>
      ${comparable.length>=2&&difference>0?`<p class="foodInsight">Your logged intake averaged ${val(difference)} kcal above your daily goal across ${comparable.length} days.</p>`:''}
      <small>${comparable.length?over.length+' of '+comparable.length+' logged days with a goal were over target. ':''}Empty days are excluded. Partial days count only what you logged.</small></section>`;
  }
  const action=(a,t,cls='',v='')=>`<button type="button" data-food="${a}" data-value="${esc(v)}" class="${cls}">${t}</button>`;
  const scanIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M6 8v8m3-8v8m3-8v8m2-8v8m4-8v8"/></svg>';
  const credit='<a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">Open Food Facts</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>';
  // Meal reminders use today’s actual diary times, never the time of an older imported record.
  const reminderDefaults={enabled:false,phone:false,interval:180,start:'06:00',end:'21:00'};
  const reminderPrefs=()=>({...reminderDefaults,...book().reminders});
  const reminderKey='forge_training_meal_reminder_v1';
  let fallbackReminder={};
  function reminderState(){
    try{return JSON.parse(localStorage.getItem(reminderKey)||'{}')||{}}catch{return fallbackReminder}
  }
  function writeReminder(state){
    fallbackReminder=state;
    try{localStorage.setItem(reminderKey,JSON.stringify(state))}catch{}
  }
  function reminderInfo(now=Date.now()){
    const r=reminderPrefs(),d=today(),list=entries(d);
    const start=dateTime(d,r.start),end=dateTime(d,r.end);
    const timed=list.filter(f=>timeOK(f.eatenTime)&&dateTime(d,f.eatenTime)<=now);
    const latest=timed.map(f=>f.eatenTime).sort().at(-1);
    const last=latest?dateTime(d,latest):null;
    const signature=[d,latest||'none',r.interval,r.start,r.end].join('|');
    const saved=reminderState(),state=saved.signature===signature?saved:{signature};
    const result={r,d,latest,signature,state,active:false,due:false,status:'',next:null};
    if(!r.enabled){result.status='Reminders off · set a check-in interval';return result}
    if(now>=end){result.status='Quiet hours · reminders resume tomorrow';return result}
    if(list.some(f=>!timeOK(f.eatenTime))){result.status='Add times to today’s untimed entries to calculate your next check-in.';return result}
    const goal=goalAt(d);
    if(goal&&totals(list).sums.kcal>=goal.kcal){result.status='Calorie goal logged · reminders paused for today';return result}
    const next=Math.max(start,(last??start)+r.interval*60000,Number(state.snoozeUntil)||0);
    result.next=next;
    if(next>=end){result.status='No further check-ins scheduled today';return result}
    if(state.dismissed){result.status='Check-in dismissed · next reminder after a new timed entry';return result}
    if(now<start){result.status='Quiet hours · check-in at '+localTime(new Date(next));return result}
    result.active=true;
    result.due=now>=next;
    const minutes=Math.max(0,Math.floor((now-(last??start))/60000));
    const elapsed=Math.floor(minutes/60)+'h '+String(minutes%60).padStart(2,'0')+'m';
    result.status=result.due?(latest?'No food logged for '+elapsed+'.':'No timed food logged yet today.'):'Next check-in '+localTime(new Date(next))+' · '+(latest?'last food '+latest:'no food logged yet');
    return result;
  }
  function reminderContents(info){
    return `<div class="row between"><b>Meal reminders</b>${action('reminders','Settings','small')}</div>
      <small>${esc(info.status)}</small>
      ${info.due?`<p>If you planned to eat, check your diary or have a snack if hungry.</p><div class="mealReminderActions">${action('reminderSnooze','Snooze 30 min','small')}${action('reminderDismiss','Dismiss','small')}</div>`:''}`;
  }
  function tickReminder(){
    if(document.hidden)return;
    const info=reminderInfo(),box=$('#mealReminderStatus');
    if(box){const html=reminderContents(info);if(box.innerHTML!==html)box.innerHTML=html;box.classList.toggle('reminderDue',info.due)}
    if(!info.due||info.state.notified)return;
    writeReminder({...info.state,signature:info.signature,notified:true});
    toast('Meal check-in: no recent timed food logged. Check your diary.');
    if(info.r.phone&&typeof Notification!=='undefined'&&Notification.permission==='granted'&&navigator.serviceWorker){
      navigator.serviceWorker.getRegistration().then(reg=>reg?.showNotification('Forge Training · Meal check-in',{
        body:'No recent timed food logged. Check your diary or have a snack if hungry.',tag:'forge-meal-check',icon:'./icon-192.png'
      })).catch(()=>{});
    }
  }
  function changeReminder(actionName){
    const info=reminderInfo();
    if(!info.due)return;
    writeReminder(actionName==='reminderSnooze'?{signature:info.signature,snoozeUntil:Date.now()+30*60000}:{signature:info.signature,dismissed:true});
    tickReminder();
  }
  const notificationStatus=()=>typeof Notification==='undefined'||!navigator.serviceWorker?'Phone notification permission unavailable in this browser.':Notification.permission==='granted'?'Phone notification permission granted.':Notification.permission==='denied'?'Phone notifications blocked. Check iPhone settings.':'Permission not yet granted.';
  function reminderSettings(){
    const r=reminderPrefs();
    show('Meal reminders',`<form id="mealReminderForm">
      <label class="row mealConfirm"><input type="checkbox" id="reminderEnabled" ${r.enabled?'checked':''}> Enable meal check-ins</label>
      <label class="label">Check in after<select id="reminderInterval">${[60,90,120,150,180,210,240,300,360].map(n=>`<option value="${n}" ${n===r.interval?'selected':''}>${Math.floor(n/60)}h${n%60?' '+n%60+'m':''}</option>`).join('')}</select></label>
      <div class="grid2"><label class="label">From<input type="time" id="reminderStart" required value="${r.start}"></label><label class="label">Until<input type="time" id="reminderEnd" required value="${r.end}"></label></div>
      <small>Check-ins pause after your calorie goal is logged and outside these hours. They use food diary times, not proof that you've eaten.</small>
      <div class="foodPreview"><label class="row mealConfirm"><input type="checkbox" id="reminderPhone" ${r.phone?'checked':''}> Phone alerts while app is active</label><small id="reminderPermission">${notificationStatus()}</small>${action('mealPermission','Allow phone notifications','small finish')}<small>On iPhone, add Forge Training to the Home Screen. Background or lock-screen alerts are not guaranteed; this version checks while the app is open and when you return.</small></div>
      <button class="primary finish">Save reminder settings</button></form>`);
    $('#mealReminderForm').onsubmit=ev=>{
      ev.preventDefault();
      const next={enabled:$('#reminderEnabled').checked,phone:$('#reminderPhone').checked,interval:+$('#reminderInterval').value,start:$('#reminderStart').value,end:$('#reminderEnd').value};
      if(!timeOK(next.start)||!timeOK(next.end)||next.start>=next.end){$('#foodError').textContent='Choose a start time earlier than the end time.';return}
      writeReminder({});
      commit({...book(),reminders:next},'Reminder settings saved');
      tickReminder();
    };
  }
  async function allowMealNotifications(){
    try{
      if(typeof Notification==='undefined'||!navigator.serviceWorker)throw Error();
      const permission=await Notification.requestPermission();
      if(!$('#reminderPermission'))return;
      $('#reminderPermission').textContent=notificationStatus();
      if(permission==='granted')$('#reminderPhone').checked=true;
    }catch{if($('#reminderPermission'))$('#reminderPermission').textContent='Phone notification permission is unavailable. In-app check-ins still work.'}
  }
  function rollDay(){
    const now=today();
    if(calendarToday===now||sheet.open)return;
    if(day===calendarToday)day=now;
    calendarToday=now;
    if(tab==='nutrition')renderFood();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){rollDay();tickReminder()}});
  window.addEventListener('pageshow',()=>{rollDay();tickReminder()});
  setInterval(()=>{rollDay();tickReminder()},30000);
  function renderFood(){
    const items=entries(day);
    $('#app').innerHTML=`<div id="foodPage"><div class="row between"><h1>Nutrition</h1>${action('today','Today','small')}</div>
    <div class="foodDate">${action('date','‹','',addDays(day,-1))}<input type="date" aria-label="Food diary date" id="foodDay" value="${day}">${action('date','›','',addDays(day,1))}</div>
    ${summary(day,items)}
    ${day===today()?'<section class="panel mealReminder" id="mealReminderStatus"></section>':''}
    <div class="foodActions">${action('add','Search / add food','primary')}${action('scan',scanIcon+' Barcode')}${action('mealPhoto',photoIcon+' Meal photo')}</div><button class="finish" data-food="recipes">Saved recipes · ${(book().recipes||[]).length} ›</button>
    <section class="panel"><h2>Food diary</h2>
    ${meals.map(m=>{
      const group=items.filter(f=>f.meal===m);
      return `<div class="mealHead row between"><b>${m}</b><small>${group.length?val(totals(group).sums.kcal)+' kcal':''}</small><button aria-label="Add to ${m}" data-food="add" data-value="${m}">+</button></div>
        ${group.map(f=>{const i=items.indexOf(f),v=totals([f]).sums;return `<div class="diaryFoodLine">
          <button class="foodRow" data-food="edit" data-value="${i}" aria-label="Edit food details for ${esc(f.name)}"><span class="grow">${esc(f.name)}<small>${timeLabel(f.eatenTime)} · ${amount(f)}${f.userCorrected?' · Edited nutrition':f.source==='sushi-train'?' · Estimated macros':''}</small><small>P ${val(v.protein)} · C ${val(v.carbs)} · F ${val(v.fat)} g</small></span></button>
          <div class="diaryFoodActions"><b>${val(v.kcal)} kcal</b><button type="button" class="macroEdit" data-food="editMacros" data-value="${i}" aria-label="Edit macros for ${esc(f.name)}">Edit macros</button></div>
        </div>`}).join('')}`;
    }).join('')}</section>
    ${weekPanel()}
    <small>Saved on this device. JSON backups include your food diary, goals and recipes. Packaged products: ${credit}. Everyday foods: ${afcdCredit}. Check values against the label.</small></div>`;
    $('#foodDay').onchange=ev=>{if(dayOK(ev.target.value)){day=ev.target.value;renderFood()}};
    tickReminder();
  }
  function stop(){
    run++;clearTimeout(loop);request?.abort();request=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    const video=$('#foodVideo');if(video)video.srcObject=null;
  }
  function close(){stop();mealPhotoDraft=null;recipeDraft=null;recipeIndex=-1;ingredientMode=false;ingredientIndex=-1;sheet.close()}
  sheet.addEventListener('cancel',ev=>{if(recipeDraft){ev.preventDefault();if(ingredientMode)drawRecipe();else if(confirm('Discard unsaved recipe changes?'))close();}});
  sheet.addEventListener('close',()=>{if(!sheet.open){stop();mealPhotoDraft=null;recipeDraft=null;recipeIndex=-1;ingredientMode=false;ingredientIndex=-1;sheet.replaceChildren()}});
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&$('#foodVideo')){stop();$('#scanInfo').textContent='Camera paused. Tap Scan again to restart.'}});
  function show(title,html){
    stop();
    sheet.innerHTML=`<div class="sheetTop row between"><h2 id="foodTitle">${title}</h2>${action('close','Close','small')}</div>
      <p class="eyebrow">${DAY[dayOf(day)]} · ${dateFmt(day)}</p>${html}<p role="alert" class="warning" id="foodError"></p>`;
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
  }
  function input(id,label,value='',attrs=''){
    return `<label class="label">${label}<input type="number" min="0" max="100000" step="any" inputmode="decimal" id="${id}" value="${esc(value??'')}" ${attrs}></label>`;
  }
  const options=(list,selected)=>list.map(t=>`<option ${t===selected?'selected':''}>${esc(t)}</option>`).join('');
  function setGoals(){
    const g=goalAt(day)||{};
    show('Daily goals',`<form id="goalForm"><label class="label">My goal<select id="foodAim">${options(goals,g.aim)}</select></label>
      ${input('goal-kcal','Daily calories (kcal)',g.kcal,'min="1" required')}
      <p class="muted">Optional daily macro goals in grams</p>
      <div class="foodTriple">${main.slice(1).map(k=>input('goal-'+k,fields[k],g[k],'min="0.1"')).join('')}</div>
      <p class="muted">Applies from ${dateFmt(day)} until the next goal change. Only your own targets are used.</p>
      <button class="primary finish">Save goals</button></form>`);
    $('#goalForm').onsubmit=ev=>{
      ev.preventDefault();
      const next={aim:$('#foodAim').value};
      for(const k of main)next[k]=num($('#goal-'+k).value);
      commit({...book(),goals:{...book().goals,[day]:next}},'Daily goals saved');
    };
  }
  function recent(){
    const seen=new Set(),foods=[];
    for(const d of Object.keys(book().days).sort().reverse()){
      for(const food of entries(d).slice().reverse()){
        const key=foodKey(food);
        if(!seen.has(key)){seen.add(key);foods.push(food)}
      }
    }
    return foods;
  }
  function recipeList(){ 
  const list=book().recipes||[];
  show('Saved recipes',`<button class="primary finish" data-food="newRecipe">+ Create recipe</button><p class="muted">Choose a saved recipe to log a portion. Editing a recipe does not change earlier diary entries.</p>${list.map((r,i)=>{const v=recipeValues(r);return `<div class="historyitem"><div class="row between"><div class="grow"><b>${esc(r.name)}</b><small style="display:block">${r.ingredients.length} ingredients · ${val(r.servings)} portions · ${val(v.kcal)} kcal/portion</small></div>${action('logRecipe','Log','primary small',i)}${action('editRecipe','Edit','small',i)}</div><small>${v.protein==null?'Protein incomplete':val(v.protein)+' g protein'} · ${v.carbs==null?'Carbs incomplete':val(v.carbs)+' g carbs'} · ${v.fat==null?'Fat incomplete':val(v.fat)+' g fat'} per portion</small></div>`}).join('')||'<p>No saved recipes yet.</p>'}`);
}
  function recipeValues(r){
  const {sums,missing}=totals(r.ingredients);
  return Object.fromEntries(keys.map(k=>[k,missing[k]||sums[k]==null?null:round(sums[k]/r.servings)]));
}
  function beginRecipe(idx=-1){
  const old=(book().recipes||[])[idx];
  recipeDraft=old?{name:old.name,servings:old.servings,ingredients:old.ingredients.map(f=>({...f,values:{...f.values}}))}:{name:'',servings:1,ingredients:[]};
  recipeIndex=old?idx:-1;ingredientMode=false;ingredientIndex=-1;drawRecipe();
}
  function drawRecipe(){
  ingredientMode=false;ingredientIndex=-1;mealPhotoDraft=null;
  const d=recipeDraft;
  show(recipeIndex>=0?'Edit recipe':'Create recipe',`<form id="recipeForm"><label class="label">Recipe name<input id="recipeName" maxlength="180" required placeholder="e.g. Chicken and rice" value="${esc(d.name)}"></label><label class="label">Portions in the whole batch<input id="recipeServings" type="number" inputmode="decimal" min="1" max="1000" step="any" required value="${esc(d.servings)}"></label><p class="muted">Enter the quantities used in the entire batch. Include oils, sauces and seasonings if applicable.</p><h3>Ingredients (${d.ingredients.length})</h3>${d.ingredients.map((f,i)=>`<div class="historyitem"><div class="row between"><div class="grow"><b>${esc(f.name)}</b><small style="display:block">${amount(f)} · ${val(totals([f]).sums.kcal)} kcal</small></div>${action('editIngredient','Edit','small',i)}${action('removeIngredient','Remove','small danger',i)}</div></div>`).join('')}<button type="button" class="finish" data-food="addIngredient">+ Add ingredient</button><div id="recipePreview" class="foodPreview" style="margin-top:12px"></div><button class="primary finish" type="submit">Save recipe</button>${recipeIndex>=0?action('deleteRecipe','Delete recipe','danger finish',recipeIndex):''}</form>`);
  const form=$('#recipeForm');
  function capture(){d.name=$('#recipeName').value;d.servings=num($('#recipeServings').value);}
  function update(){
    capture();
    const {sums,missing}=totals(d.ingredients);
    const v=d.servings>=1?recipeValues(d):null;
    $('#recipePreview').innerHTML=`<b>Whole batch · ${val(sums.kcal)} kcal</b>${v?`<p><b>Per portion · ${val(v.kcal)} kcal</b></p><div class="foodTriple">${main.slice(1).map(k=>`<span>${fields[k]}<br><b>${val(v[k])} g</b></span>`).join('')}</div>`:'<p>Enter the number of portions.</p>'}${d.ingredients.length&&keys.some(k=>missing[k])?'<small>Some nutrients are missing from ingredient labels. Unknown recipe totals remain blank rather than being counted as zero.</small>':''}`;
  }
  form.oninput=update;update();
  form.onsubmit=ev=>{
    ev.preventDefault();capture();
    const name=d.name.trim();
    if(!name||!d.ingredients.length){$('#foodError').textContent='Enter a name and add at least one ingredient.';return;}
    const list=(book().recipes||[]).slice(),record={name,servings:d.servings,ingredients:d.ingredients};
    if(recipeIndex>=0)list[recipeIndex]=record;else list.push(record);
    try{commit({...book(),recipes:list},'Recipe saved');}catch(err){$('#foodError').textContent=err.message;}
  };
}
  function chooseIngredient(i=-1){
  ingredientMode=true;ingredientIndex=i;
  if(i>=0)editFood(recipeDraft.ingredients[i]);else addFood();
}
  function logRecipe(i){
  const r=(book().recipes||[])[i];if(!r)return;
  editFood({name:r.name,code:'',source:'recipe',unit:'serving',qty:1,byServe:true,portion:null,values:recipeValues(r),meal},-1,'Saved recipe · nutrition per portion. Choose how many portions you ate.');
}
  const foodKey=f=>f.code?'barcode:'+f.code:(f.name||'').toLowerCase()+'|'+f.unit;
  const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/yogurt/g,'yoghurt').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const afcdCredit='<a href="https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd" target="_blank" rel="noopener noreferrer">FSANZ Australian Food Composition Database, Release 3</a> · <a href="./afcd-README.md" target="_blank" rel="noopener noreferrer">data licence and limitations</a>';
  const afcdNotice='Australian reference averages may vary between batches, brands and preparation methods. Australian data may not be appropriate for use in other countries.';
  function refFood(row){
    const [id,name,u,kcal,protein,carbs,fat,fibre,sugar,sodium]=row;
    return {name,code:'',source:'afcd',foodId:id,unit:u,qty:100,byServe:false,portion:null,values:{kcal,protein,carbs,fat,fibre,sugar,sodium}};
  }
  // The official AFCD reference averages are bundled with the app and searchable offline.
  const referenceFoods=typeof AFCD_FOODS==='undefined'?[]:AFCD_FOODS.map(row=>({food:refFood(row),search:norm(row[1])}));
  const restaurantCredit='<a href="https://sushitrain.com.au/menu/" target="_blank" rel="noopener noreferrer">Sushi Train Australia menu</a> · <a href="./sushi-train-README.md" target="_blank" rel="noopener noreferrer">nutrition sources &amp; assumptions</a>';
  const sushiNorm=s=>norm(s).replace(/\band\b/g,' ').replace(/ +/g,' ').trim();
  const restaurantFoods=typeof SUSHI_TRAIN_FOODS==='undefined'?[]:SUSHI_TRAIN_FOODS.map(r=>{
    const food={name:'Sushi Train — '+r.name,code:'',source:'sushi-train',unit:'serving',qty:r.defaultQty,byServe:true,portion:null,
      restaurantPiece:r.pieces>0,estimatedMini:!!r.estimatedMini,restaurantCategory:r.category,menuEnergy:r.publishedKj!=null,menuKj:r.publishedKj,menuReferenceCount:r.pieces||1,
      values:Object.fromEntries(keys.map(k=>[k,r.values[k]==null?null:round(r.values[k])]))};
    return {food,search:sushiNorm(food.name+' '+r.category+' Australia '+(r.category==='Entree'?'side appetizer':'')+' '+(r.name.includes('Karaage')?'karage fried chicken':'')+' '+(r.name.includes('Mixed Sashimi')?'mix sashimi':'')+' '+(r.name.includes('Kakiage')?'vegetable tempura':'') )};
  });
  const restaurantCategories=['All categories',...new Set(restaurantFoods.map(x=>x.food.restaurantCategory))];
  const restaurantNote=f=>f.estimatedMini?'Mini bowl estimate: assumed half the energy and macros of a regular udon. Actual mini serving size and nutrition are unverified; adjust if needed.':f.menuEnergy
    ?'Starting energy from a published Australian takeaway listing, scaled to the selected amount. Protein, carbs and fat are estimates, not official Sushi Train values.'
    :'Estimated energy, protein, carbs and fat using typical ingredients and portion assumptions; not an official Sushi Train nutrition panel.';
  const searchCache=new Map(),searchTimes=[];
  const searchLimit=8,searchTTL=5*60*1000;
  function matchScore(query,name){
    if(!query)return 0;
    const words=name.split(' '),terms=query.split(' ');
    if(!terms.every(term=>words.some(word=>word.startsWith(term))))return -1;
    return (name===query?100:name.startsWith(query)?50:name.includes(query)?30:15)+terms.filter(term=>words.includes(term)).length*3-name.length/100;
  }
  function findMatches(list,query){
    return list.map(x=>({...x,score:matchScore(query,x.search)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).map(x=>x.food);
  }
  function searchRow(f,i,kind){
    const restaurant=f.source==='sushi-train',mult=restaurant?f.qty:1;
    const v=Object.fromEntries(keys.map(k=>[k,f.values?.[k]==null?null:f.values[k]*mult]));
    const basis=restaurant?amount(f):labels[f.unit]||'1 serving';
    return `<button type="button" class="foodRow foodResult" data-result-kind="${kind}" data-result-index="${i}">
      <span class="grow"><b class="foodResultName">${esc(f.name)}</b><small>${v.kcal==null?'Energy not listed':val(v.kcal)+' kcal / '+basis} · P ${val(v.protein)} · C ${val(v.carbs)} · F ${val(v.fat)} g${f.userCorrected?' · Edited nutrition':restaurant?' · '+(kind==='saved'?'Previously logged / estimated macros':f.menuEnergy?'Listed energy / estimated macros':'All estimated'):kind==='saved'?' · Last: '+esc(amount(f)):''}</small></span><span class="foodResultAdd" aria-hidden="true">+</span></button>`;
  }
  function addFood(){
    const list=recent().filter(f=>!ingredientMode||f.source!=='recipe');
    const seen=new Set(list.map(foodKey));
    for(const f of (book().recipes||[]).flatMap(r=>r.ingredients)){
      const key=foodKey(f);if(!seen.has(key)){seen.add(key);list.push(f)}
    }
    const saved=list.map(food=>({food,search:norm(food.name+' '+(food.code||''))}));
    show(ingredientMode?'Add ingredient':'Add food',`
      <form id="foodSearchForm" class="foodSearchForm">
        <label class="label" for="foodSearch">Search foods</label>
        <div class="row foodSearchBox"><input id="foodSearch" class="grow" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="100" placeholder="e.g. Sushi Train, chicken breast" aria-label="Search foods"><button type="submit" class="primary" id="searchOnline">Search</button></div>
        <div class="row between searchScope"><small>Search saved, restaurant &amp; everyday foods as you type.</small><select id="foodRegion" aria-label="Packaged product search region"><option value="au">Australia</option><option value="world">Worldwide</option></select></div>
      </form>
      <div class="foodSearchActions">${action('scan',scanIcon+' Barcode')}${action('mealPhoto',photoIcon+' Meal photo')}${action('manual','Enter label')}${ingredientMode?'':action('recipes','Saved recipes')}</div>
      <details class="typedBarcode"><summary>Enter barcode digits</summary><div class="row"><input id="typedCode" class="grow" inputmode="numeric" aria-label="Barcode number" placeholder="Type barcode digits">${action('lookup','Find')}</div></details>
      <div id="foodSearchResults"></div>
      <small>Everyday food values: ${afcdCredit}. ${afcdNotice} Packaged food searches send your search terms to ${credit}. Your diary and recipe data stay on this device. Verify product labels.</small>`);
    wireCode();
    const input=$('#foodSearch'),region=$('#foodRegion'),results=$('#foodSearchResults'),form=$('#foodSearchForm'),button=$('#searchOnline'),token=run;
    const quick=['Sushi Train','Chicken breast','Rice','Egg','Banana','Oats','Milk','Beef steak'];
    let query='',localLimit=16,savedLimit=8,restaurantLimit=12,restaurantCategory='All categories',restaurant=[],restaurantAll=[],local=[],my=[],remote=[],remoteStatus='',remotePage=0,hasMore=false,loading=false,serial=0,searched=false;
    const current=()=>run===token&&sheet.contains(input);
    function renderResults(){
      if(!current())return;
      const section=(heading,items,kind,limit,more)=>items.length?`<section class="foodResultSection"><div class="row between"><h3>${heading}</h3><small>${items.length} matches</small></div>${items.slice(0,limit).map((f,i)=>searchRow(f,i,kind)).join('')}${items.length>limit?`<button type="button" class="finish" data-search-more="${more}">Show more</button>`:''}</section>`:'';
      const restaurantSection=query&&restaurantAll.length?`<section class="foodResultSection restaurantResults">
          <div class="row between"><h3>Sushi Train Australia</h3><small>${restaurant.length} matches</small></div>
          <p class="foodSearchStatus">Pick a dish and adjust the number of pieces or portions. Macros are estimates; energy is from the menu where listed.</p>
          <label class="restaurantFilter">Category<select id="restaurantCategory" aria-label="Sushi Train category">${options(restaurantCategories,restaurantCategory)}</select></label>
          ${restaurant.slice(0,restaurantLimit).map((f,i)=>searchRow(f,i,'restaurant')).join('')}
          ${restaurant.length>restaurantLimit?'<button type="button" class="finish" data-search-more="restaurant">Show more Sushi Train foods</button>':''}
          ${!restaurant.length?'<p class="muted">No dishes in this category. Choose All categories.</p>':''}
        </section>`:'';
      const restaurantFirst=/\b(sushi|train|nigiri|aburi|karaage|katsu|gyoza|sashimi|udon|roll|kakitama|teriyaki|ship|tempura|inari|edamame|wagyu)\b/.test(query);
      results.innerHTML=`
        ${!query?`<div class="foodQuick"><small>Common foods</small><div>${quick.map(t=>`<button type="button" data-quick="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`:''}
        ${section('My foods',my,'saved',savedLimit,'saved')}
        ${restaurantFirst?restaurantSection:''}
        ${query?`<section class="foodResultSection"><div class="row between"><h3>Packaged products</h3>${remote.length?`<small>${remote.length} results</small>`:''}</div>
          <p class="foodSearchStatus" role="status">${esc(remoteStatus||'Tap Search for matching branded products online.')}</p>
          ${remote.map((f,i)=>searchRow(f,i,'remote')).join('')}
          ${hasMore&&!loading?`<button type="button" class="finish" data-search-more="online">More packaged products</button>`:''}
          ${remoteStatus&&!loading&&!remote.length&&searched?`<div class="row">${action('manual','Enter label','small')}${action('scan','Scan barcode','small')}</div>`:''}
        </section>`:''}
        ${query?section('Everyday foods',local,'reference',localLimit,'reference'):''}
        ${restaurantFirst?'':restaurantSection}
        ${query&&!local.length&&!my.length&&!remote.length&&!restaurantAll.length?`<p class="muted">No saved, restaurant or everyday foods match. Try fewer words or search for packaged products.</p>`:''}
        ${!query&&!my.length?'<p class="muted">Foods from your diary and recipes will appear here for quick reuse.</p>':''}`;
      const catSelect=$('#restaurantCategory');
      if(catSelect)catSelect.onchange=()=>{restaurantCategory=catSelect.value;restaurantLimit=12;filterRestaurant();renderResults()};
      button.disabled=loading||query.length<2;
      button.textContent=loading?'Searching…':'Search';
    }
    function filterRestaurant(){restaurant=restaurantAll.filter(f=>restaurantCategory==='All categories'||f.restaurantCategory===restaurantCategory)}
    function resetSearch(){
      serial++;
      request?.abort();request=null;
      query=norm(input.value);remote=[];remoteStatus='';remotePage=0;hasMore=false;loading=false;searched=false;localLimit=16;savedLimit=8;
      restaurantLimit=12;restaurantCategory='All categories';
      const restaurantQuery=sushiNorm(query);
      restaurantAll=restaurantQuery==='sushi train'||restaurantQuery==='sushi train australia'?restaurantFoods.map(x=>x.food):restaurantQuery?findMatches(restaurantFoods,restaurantQuery):[];
      filterRestaurant();
      my=query?findMatches(saved,query):list;
      local=query?findMatches(referenceFoods,query):[];
      renderResults();
    }
    async function online(page=1){
      if(!current()||query.length<2||loading)return;
      // The search query is deliberately submitted only by tapping Search/More (not on typing).
      const text=query,scope=region.value,cacheKey=scope+'|'+text+'|'+page,id=++serial;
      searched=true;
      const now=Date.now();while(searchTimes.length&&now-searchTimes[0]>=60000)searchTimes.shift();
      const cached=searchCache.get(cacheKey);
      if(cached&&now-cached.time<searchTTL){apply(cached.data);return}
      if(searchTimes.length>=searchLimit){remoteStatus='Too many online searches. Wait a minute and try again; saved and everyday foods still work.';renderResults();return}
      if(navigator.onLine===false){remoteStatus='No internet connection. Saved and everyday foods are still available.';renderResults();return}
      loading=true;remoteStatus='Searching Open Food Facts…';if(page===1)remote=[];renderResults();
      const controller=request=new AbortController();searchTimes.push(now);
      const timeout=setTimeout(()=>controller.abort(),18000);
      function apply(data){
        if(!current()||id!==serial)return;
        const found=Array.isArray(data.hits)?data.hits:[],unique=new Map();
        if(page>1)for(const f of remote)unique.set(foodKey(f),f);
        for(const p of found){
          if(!p||typeof p!=='object')continue;
          const code=String(p.code||'');
          if(!/^\d{8,14}$/.test(code))continue;
          const f=product(p,code);
          if(f.name)unique.set(foodKey(f),f);
        }
        remote=[...unique.values()];remotePage=page;hasMore=found.length>0&&Number(data.page_count)>page;
        if(!Number.isFinite(Number(data.page_count)))hasMore=found.length>=24;
        loading=false;remoteStatus=remote.length?'Nutrition shown per label basis. Select a product and verify the packet.':scope==='au'?'No Australian packaged products found. Try Worldwide or a shorter search.':'No packaged products found. Try a shorter search or scan the barcode.';
        renderResults();
      }
      try{
        const params=new URLSearchParams({q:(scope==='au'?'countries:"en:australia" ':'')+text,page_size:'24',page:String(page),boost_phrase:'true',fields:fieldsQuery+',countries'});
        const response=await fetch('https://search.openfoodfacts.org/search?'+params,{credentials:'omit',referrerPolicy:'no-referrer',headers:{'X-User-Agent':'ForgeTraining/1.15 (https://github.com/qharr1/forge-training)'},signal:controller.signal});
        if(!response.ok)throw new Error('HTTP '+response.status);
        const data=await response.json();
        if(!Array.isArray(data.hits))throw Error('Invalid search response');
        searchCache.set(cacheKey,{time:Date.now(),data});if(searchCache.size>40)searchCache.delete(searchCache.keys().next().value);
        apply(data);
      }catch{
        if(current()&&id===serial){loading=false;remoteStatus='Could not reach the packaged-food database. Try again, search everyday foods, scan a barcode or enter the label.';renderResults()}
      }finally{clearTimeout(timeout);if(request===controller)request=null}
    }
    input.oninput=resetSearch;region.onchange=resetSearch;
    form.onsubmit=ev=>{ev.preventDefault();input.blur();online(1)};
    results.onclick=ev=>{
      const quickButton=ev.target.closest('[data-quick]');
      if(quickButton){input.value=quickButton.dataset.quick;resetSearch();return}
      const more=ev.target.closest('[data-search-more]');
      if(more){const m=more.dataset.searchMore;if(m==='online')online(remotePage+1);else{if(m==='saved')savedLimit+=16;else if(m==='restaurant')restaurantLimit+=24;else localLimit+=24;renderResults()}return}
      const b=ev.target.closest('[data-result-kind]');if(!b)return;
      const kind=b.dataset.resultKind,f=({saved:my,reference:local,remote,restaurant})[kind]?.[+b.dataset.resultIndex];
      if(!f)return;
      const note=f.source==='sushi-train'?restaurantNote(f):kind==='reference'?'Australian reference average. Match preparation (raw/cooked) and measure by '+labels[f.unit]+'. Adjust your quantity.':kind==='remote'?'Open Food Facts. Check the label and serving size. Fill missing nutrition if needed.':'From your saved foods. Adjust the quantity for this entry.';
      editFood({...f,meal:meal||mealNow()},-1,note);
    };
    resetSearch();
  }
  // Meal photo workflow: image stays in memory until the user explicitly requests
  // analysis or shares it. Estimates are reviewed before diary/recipe persistence.
  const photoIcon='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>';
  let mealPhotoDraft=null;
  function startMealPhoto(){
    if(!sheet.open)meal=mealNow();
    mealPhotoDraft={photo:null,hint:'',raw:'',estimate:null};
    drawMealPhoto();
  }
  function drawMealPhoto(){
    if(!mealPhotoDraft)mealPhotoDraft={photo:null,hint:'',raw:'',estimate:null};
    const d=mealPhotoDraft,c=MealPhoto.getConfig();
    show(ingredientMode?'Photograph ingredients':'Photograph meal',`
      <p class="muted">Take a clear photo of the food, including a reference for portion size if possible. Calories and quantities are estimates.</p>
      <div class="mealPhotoFrame" id="mealPhotoFrame">${d.photo?`<img id="mealPhotoPreview" src="${d.photo.data}" alt="Selected meal photo">`:`<div>${photoIcon}<b>Take a meal photo</b><small>Use a well-lit, overhead view.</small></div>`}</div>
      <div class="grid2">${action('mealCamera',photoIcon+' Take photo','primary')}${action('mealLibrary','Photo library')}</div>
      <input id="mealCameraFile" type="file" accept="image/*" capture="environment" hidden>
      <input id="mealLibraryFile" type="file" accept="image/*" hidden>
      <label class="label">Portion details (optional)<textarea id="mealPhotoHint" rows="2" maxlength="800" placeholder="e.g. 150 g cooked chicken, rice, 1 tbsp olive oil">${esc(d.hint)}</textarea></label>
      <small>Known weights and ingredients are more reliable than visual estimates.</small>
      <p id="mealPhotoStatus" class="foodSearchStatus" role="status">${d.photo?'Photo ready.':''}</p>
      ${c?`<button type="button" class="primary finish" data-food="mealAnalyze" id="mealAnalyze" ${d.photo?'':'disabled'}>Analyse photo with AI</button><small>Uploads only this photo and portion note to your connected AI service. Usage charges may apply.</small>${action('mealChatGPT','Use ChatGPT &amp; import estimate','finish')}${action('mealPhotoSettings','Photo settings','finish small')}`:`${action('mealChatGPT','ChatGPT estimate (copy / import)','primary finish')}<small>Automatic AI is not connected. Use ChatGPT manually, or configure your private server for one-tap analysis.</small>${action('mealPhotoSettings','Connect automatic analysis','finish')}`}
      <small>Photos are kept in memory only, not in your food diary or backup. No estimates are saved until you review them.</small>`);
    const hint=$('#mealPhotoHint');hint.oninput=()=>d.hint=hint.value;
    const token=run;
    for(const id of ['mealCameraFile','mealLibraryFile'])$('#'+id).onchange=async ev=>{
      const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
      $('#mealPhotoStatus').textContent='Preparing photo…';
      const analyse=$('#mealAnalyze');if(analyse)analyse.disabled=true;
      try{const photo=await MealPhoto.fromImage(file);if(token!==run)return;d.photo=photo;d.estimate=null;drawMealPhoto()}
      catch(e){if(token===run){$('#mealPhotoStatus').textContent=e.message;if(analyse)analyse.disabled=!d.photo}}
    };
  }
  function mealPhotoSettings(){
    const c=MealPhoto.getConfig()||{};
    show('Connect photo analysis',`
      <p>Automatic photo analysis requires your private server. Never paste an OpenAI API key into this app.</p>
      <form id="mealConnectForm"><label class="label">Analysis endpoint (HTTPS)<input id="mealEndpoint" type="url" placeholder="https://your-worker.workers.dev/analyze" required value="${esc(c.endpoint||'')}"></label>
      <label class="label">Private server access token<input id="mealToken" type="password" autocomplete="off" required minlength="24" value="${esc(c.token||'')}"></label>
      <button type="button" class="finish" id="makeMealToken">Generate a private token</button>
      <small>Use the same token in your server's MEAL_ACCESS_TOKEN secret. This is not your OpenAI API key. The connection is stored only on this device and is excluded from backups.</small>
      <button class="primary finish">Save connection</button></form>
      <p><a href="https://github.com/qharr1/forge-training/blob/main/PHOTO-SETUP.md" target="_blank" rel="noopener noreferrer">Automatic analysis setup instructions</a></p>
      ${c?action('mealDisconnect','Disconnect','danger finish'):''}
      ${action('mealPhotoBack','Back to meal photo','finish')}`);
    $('#makeMealToken').onclick=()=>{const f=$('#mealToken');f.value=MealPhoto.randomToken();f.type='text';f.select();$('#foodError').textContent='Copy this private token into the server secret before saving the connection.'};
    $('#mealConnectForm').onsubmit=ev=>{ev.preventDefault();try{MealPhoto.setConfig({endpoint:$('#mealEndpoint').value.trim(),token:$('#mealToken').value.trim()});drawMealPhoto();toast('Photo connection saved')}catch(e){$('#foodError').textContent=e.message}};
  }
  function mealChatGPT(){
    const d=mealPhotoDraft||(mealPhotoDraft={photo:null,hint:'',raw:'',estimate:null});
    const prompt=MealPhoto.instruction+(d.hint?'\nUser-provided portion details: '+d.hint:'');
    show('ChatGPT photo estimate',`
      <p>Upload your meal photo to ChatGPT with the prompt below, then paste the JSON response here. This does not use a separate API key.</p>
      ${d.photo?`<div class="mealPhotoFrame smallPhoto"><img alt="Selected meal photo" src="${d.photo.data}"></div>`:''}
      <div class="grid2"><button type="button" class="primary" id="copyMealPrompt">Copy prompt</button><a class="foodLinkButton" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT</a></div>
      ${d.photo?'<button type="button" class="finish" id="shareMealPhoto">Share photo &amp; prompt</button>':''}
      <small>Attach the image yourself in ChatGPT if the share sheet does not support it. ChatGPT will not receive anything until you share or upload it.</small>
      <details><summary>View prompt</summary><textarea id="mealPrompt" rows="5" readonly>${esc(prompt)}</textarea></details>
      <form id="mealImportForm"><label class="label">Paste ChatGPT's JSON estimate<textarea id="mealResponse" rows="7" required placeholder='{"items":[...],"note":"..."}'>${esc(d.raw)}</textarea></label><button class="primary finish">Review estimates</button></form>
      ${action('mealPhotoBack','Back to meal photo','finish')}`);
    $('#copyMealPrompt').onclick=async()=>{
      try{await navigator.clipboard.writeText(prompt);toast('Prompt copied')}catch{$('#mealPrompt').closest('details').open=true;$('#mealPrompt').select();$('#foodError').textContent='Select and copy the prompt manually.'}
    };
    const share=$('#shareMealPhoto');
    if(share){
      if(!navigator.share||!navigator.canShare?.({files:[d.photo.file]}))share.hidden=true;
      else share.onclick=async()=>{try{await navigator.share({files:[d.photo.file],text:prompt,title:'Meal photo estimate'})}catch(e){if(e.name!=='AbortError')$('#foodError').textContent='Sharing not available. Copy the prompt and attach the photo in ChatGPT.'}};
    }
    $('#mealResponse').oninput=ev=>d.raw=ev.target.value;
    $('#mealImportForm').onsubmit=ev=>{ev.preventDefault();try{const estimate=MealPhoto.parse($('#mealResponse').value);reviewMealPhoto(estimate)}catch(e){$('#foodError').textContent=e.message}};
  }
  async function analyzeMealPhoto(){
    const d=mealPhotoDraft;if(!d?.photo)return;
    const c=MealPhoto.getConfig();if(!c){mealPhotoSettings();return}
    const btn=$('#mealAnalyze'),status=$('#mealPhotoStatus'),token=run;
    if(btn.disabled)return;btn.disabled=true;status.textContent='Identifying foods and estimating portions…';
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),60000);
    try{
      const estimate=await MealPhoto.analyze(d.photo,d.hint,controller.signal);
      if(token===run)reviewMealPhoto(estimate);
    }catch(e){if(token===run){status.textContent=e.name==='AbortError'?'Analysis timed out. Try again or use ChatGPT import.':e.message;btn.disabled=false}}
    finally{clearTimeout(timeout);if(request===controller)request=null}
  }
  function reviewMealPhoto(estimate){
    const d=mealPhotoDraft||(mealPhotoDraft={photo:null,hint:'',raw:''});
    d.estimate=estimate;
    if(!estimate.items.length){show('No food recognised',`<p>${esc(estimate.note||'The image did not contain a recognisable meal.')}</p>${action('mealPhotoBack','Try another photo','primary finish')}${action('add','Find food manually','finish',meal||mealNow())}`);return}
    let mealTime=day===today()?localTime():'';
    const draft=estimate.items.map(f=>({...f,values:{...f.values}}));
    const basis=f=>f.unit==='serving'?1:100;
    const density=f=>Object.fromEntries(keys.map(k=>[k,f.values[k]==null?null:round(f.values[k]*basis(f)/f.qty)]));
    const items=draft.map(f=>({name:f.name,code:'',source:'photo',unit:f.unit,qty:f.qty,byServe:f.unit==='serving',portion:null,meal:meal||mealNow(),values:density(f),confidence:f.confidence,note:f.note}));
    function draw(){
      show('Review meal estimate',`
        <div class="foodPreview mealEstimateNotice"><b>AI estimate — confirm before saving</b><small>${esc(estimate.note||'Portions, oils and preparation can be difficult to identify from a photo.')}
        Adjust quantities and remove incorrect items. All amounts are approximate.</small></div>
        <div class="foodPreview" id="mealEstimateTotal"></div>
        <form id="mealReviewForm">
        ${ingredientMode?'':`<label class="label">Meal<select id="mealEstimateMeal">${options(meals,meal||mealNow())}</select></label>${timeField('mealEstimateTime',mealTime)}`}
        <div id="mealEstimatedItems">${items.map((f,i)=>`<section class="mealEstimateItem" data-meal-item="${i}">
          <div class="row between"><small>${esc(f.confidence)} confidence</small><button type="button" class="small danger" data-remove-estimate="${i}">Remove</button></div>
          <label class="label">Food<input data-est-name="${i}" maxlength="180" required value="${esc(f.name)}"></label>
          <div class="grid2">${input('estQty-'+i,ingredientMode?'Batch quantity ('+f.unit+')':'Quantity ('+f.unit+')',f.qty,'min="0.001" required')}<div class="mealEstimateEnergy"><small>Estimated energy</small><b data-meal-energy="${i}">—</b></div></div>
          <div class="foodTriple" data-meal-macros="${i}"></div>
          ${f.note?`<small class="muted">${esc(f.note)}</small>`:''}
          <details><summary>Edit nutrition per ${labels[f.unit]}</summary><div class="grid2">${keys.map(k=>input('est-'+i+'-'+k,fields[k]+' ('+unit(k)+')',f.values[k],k==='kcal'?'required':'')).join('')}</div></details>
        </section>`).join('')}</div>
        <label class="row mealConfirm"><input type="checkbox" id="mealEstimateChecked" required> I reviewed the foods and estimated quantities.</label>
        <button class="primary finish" id="saveMealEstimate">${ingredientMode?'Add to recipe':'Add meal to diary'}</button>
        </form>${action('mealPhotoBack','Back to photo','finish')}`);
      const form=$('#mealReviewForm');
      function capture(){
        if(!ingredientMode){meal=$('#mealEstimateMeal').value;mealTime=$('#mealEstimateTime').value;}
        items.forEach((f,i)=>{
          f.name=$('[data-est-name="'+i+'"]').value.trim();
          f.qty=num($('#estQty-'+i).value);
          f.meal=meal||mealNow();
          for(const k of keys)f.values[k]=num($('#est-'+i+'-'+k).value);
        });
      }
      function update(){
        capture();
        const validItems=items.filter(f=>positive(f.qty)&&f.values.kcal!=null);
        items.forEach((f,i)=>{
          const s=positive(f.qty)?totals([f]).sums:{};
          $('[data-meal-energy="'+i+'"]').textContent=s.kcal==null?'—':val(s.kcal)+' kcal';
          $('[data-meal-macros="'+i+'"]').innerHTML=main.slice(1).map(k=>`<span>${fields[k]}<br><b>${val(s[k])} g</b></span>`).join('');
        });
        const t=totals(validItems);
        $('#mealEstimateTotal').innerHTML=`<b>Meal estimate · ${val(t.sums.kcal)} kcal</b><div class="foodTriple">${main.slice(1).map(k=>`<span>${fields[k]}<br><b>${val(t.sums[k])} g</b></span>`).join('')}</div>${keys.some(k=>t.missing[k])?'<small>Some nutrients are missing. Totals include known values only.</small>':''}`;
        $('#saveMealEstimate').disabled=!items.length||validItems.length!==items.length;
      }
      form.oninput=ev=>{if(ev.target.id!=='mealEstimateChecked')$('#mealEstimateChecked').checked=false;update()};
      form.addEventListener('invalid',ev=>{const detail=ev.target.closest('details');if(detail)detail.open=true},true);
      $('#mealEstimatedItems').onclick=ev=>{
        const b=ev.target.closest('[data-remove-estimate]');if(!b)return;capture();items.splice(+b.dataset.removeEstimate,1);draw();
      };
      form.onsubmit=ev=>{
        ev.preventDefault();capture();
        if(!items.length||!$('#mealEstimateChecked').checked)return;
        // No image or raw AI payload is persisted, just reviewed food snapshots.
        const logs=items.map(({confidence,note,...f})=>f);
        try{
          validate({goals:{},days:{[day]:logs}});
          if(ingredientMode&&recipeDraft){
            if(recipeDraft.ingredients.length+logs.length>200)throw Error('Maximum 200 recipe ingredients.');
            recipeDraft.ingredients.push(...logs);mealPhotoDraft=null;drawRecipe();return;
          }
          const stamp=new Date().toISOString();
          for(const f of logs){if(mealTime)f.eatenTime=mealTime;f.loggedAt=stamp;}
          commit({...book(),days:{...book().days,[day]:[...entries(day),...logs]}},'Meal estimate added');
        }catch(e){$('#foodError').textContent=e.message}
      };
      update();
    }
    draw();
  }
  // Edit the actual consumed totals, not per-100g or per-serving label values.
  // Only this historical record is replaced; original units and quantities are retained.
  function editLoggedMacros(idx){
    const editDay=day,f=entries(editDay)[idx];
    if(!f)return;
    const multiplier=scale(f);
    if(!Number.isFinite(multiplier)||multiplier<=0)return;
    const initial=Object.fromEntries(keys.map(k=>[k,f.values[k]==null?'':String(Math.round(f.values[k]*multiplier*100)/100)]));
    show('Edit macros',`
      <div class="macroEditHeader"><b>${esc(f.name)}</b><small>${esc(f.meal)} · ${esc(amount(f))} · total logged amount</small></div>
      <p class="muted">Enter the nutrition for everything you ate in this entry, not per 100 g. The amount and meal stay unchanged.</p>
      <form id="macroEditForm">
        <div class="grid2 macroEditFields">${main.map(k=>input('logged-'+k,fields[k]+' ('+unit(k)+')',initial[k],k==='kcal'?'required':'')).join('')}</div>
        <details><summary>Fibre, sugars &amp; sodium</summary><div class="grid2">${keys.slice(4).map(k=>input('logged-'+k,fields[k]+' ('+unit(k)+')',initial[k])).join('')}</div></details>
        <small>Leave unknown nutrients blank; use zero only if the value is actually zero.</small>
        <div class="foodPreview" id="macroDayPreview" aria-live="polite"></div>
        <button type="submit" class="primary finish" id="saveMacros">Save macros</button>
        ${action('edit','Edit time, food details or quantity','finish',idx)}
      </form>`);
    const form=$('#macroEditForm');
    const read=()=>{
      const values={...f.values};let changed=false;
      for(const k of keys){
        const field=$('#logged-'+k);
        if(field.value===initial[k])continue; // preserve full original precision and unknowns
        const n=num(field.value);
        values[k]=n==null?null:n/multiplier;
        changed=true;
      }
      return {...f,values,...(changed?{userCorrected:true}:{})};
    };
    const preview=()=>{
      const item=read(),box=$('#macroDayPreview');
      if(item.values.kcal==null||!nutrients(item.values)||!form.checkValidity()){
        box.textContent='Enter valid nutrition values to preview the updated totals.';return;
      }
      const list=entries(editDay).map((entry,i)=>i===idx?item:entry);
      const {sums,missing}=totals(list);
      box.innerHTML=`<b>Updated daily total · ${val(sums.kcal)} kcal</b><div class="foodTriple">${main.slice(1).map(k=>`<span>${fields[k]}<br><b>${val(sums[k])} g</b></span>`).join('')}</div>${main.some(k=>missing[k])?'<small>Totals include known values only.</small>':''}`;
    };
    form.oninput=preview;preview();
    form.onsubmit=ev=>{
      ev.preventDefault();
      const list=entries(editDay).slice();
      if(day!==editDay||list[idx]!==f){$('#foodError').textContent='This entry changed. Close and reopen it.';return}
      const item=read();
      if(item.values.kcal==null||!nutrients(item.values)){$('#foodError').textContent='Check nutrition values and quantity; entered totals are outside the supported range.';return}
      list[idx]=item;
      try{commit({...book(),days:{...book().days,[editDay]:list}},'Nutrition updated');}
      catch(err){$('#foodError').textContent=err.message}
    };
  }
  function editFood(f={},idx=-1,note=''){
    const v=f.values||{},basis=f.unit||'serving';
    const restaurant=f.source==='sushi-train',piece=restaurant&&f.restaurantPiece;
    show(ingredientMode?(ingredientIndex>=0?'Edit ingredient':'Add ingredient'):idx>=0?'Edit food':'Log food',`
      ${note?`<p class="muted">${esc(note)}</p>`:''}
      ${idx>=0?action('editMacros','Edit calories &amp; macros for this entry','primary finish',idx):''}
      <form id="foodForm">
      <label class="label">Food name<input id="foodName" required maxlength="180" placeholder="e.g. Chicken and rice" value="${esc(f.name)}"></label>
      ${ingredientMode?'':timeField('foodTime',idx>=0?f.eatenTime:day===today()?localTime():'')}
      <div class="grid2"><label class="label" ${ingredientMode?'hidden':''}>Meal<select id="foodMeal">${options(meals,f.meal||meal)}</select></label>
      <label class="label">Label values per<select id="basis">${Object.entries(labels).map(([k,t])=>`<option value="${k}" ${basis===k?'selected':''}>${piece&&k==='serving'?'1 piece':t}</option>`).join('')}</select></label></div>
      <div class="grid2">${input('qty',piece?(ingredientMode?'Pieces in batch':'Pieces eaten'):ingredientMode?'Batch amount':'Amount eaten',f.qty??(basis==='serving'?1:100),'min="0.001" required')}
      <label class="label">Measured in<select id="portionMode"></select></label></div>
      <div id="serveSize">${input('portion','Serving size',f.portion,'min="0.001"')}</div>
      <div class="foodPreview" aria-live="polite" id="portionTotal"></div>
      <details id="foodValues" ${idx<0&&!f.name||main.some(k=>v[k]==null)?'open':''}><summary>Nutrition per <b id="labelUnit"></b> · check or edit</summary>
      <div class="grid2">${input('nut-kcal','Energy',v.kcal,'required')}<label class="label">Energy unit<select id="energyUnit"><option>kcal</option><option>kJ</option></select></label></div>
      <div class="grid2">${keys.slice(1).map(k=>input('nut-'+k,fields[k]+' ('+unit(k)+')',v[k])).join('')}</div>
      <small>${restaurant?'Review or adjust these estimates if you have more accurate nutrition information.':'Use the same column on the pack for every value.'} Leave unknown nutrients blank.</small></details>
      ${f.userCorrected?'<small>Nutrition was manually corrected in your diary. Check the actual label before logging again.</small>':''}
      ${f.code?`<small>Barcode ${esc(f.code)} · ${f.source==='off'?credit:'Label entry'}</small>`:f.source==='afcd'?`<small>Reference: ${afcdCredit}. ${afcdNotice}</small>`:f.source==='photo'?'<small>Reviewed photo estimate. Values remain approximate.</small>':restaurant?`<small>${restaurantCredit}. ${esc(restaurantNote(f))} ${f.menuEnergy&&f.menuKj?`Original listing: ${val(f.menuKj)} kJ per ${f.restaurantPiece?val(f.menuReferenceCount)+' pieces':'dish'}. `:''}Serving sizes and recipes vary; saved edits may differ from the original estimates.</small>`:''}
      <button class="primary finish" id="logFood">${ingredientMode?'Save ingredient':idx>=0?'Save changes':'Add to diary'}</button>
      ${idx>=0?action('delete','Remove entry','danger finish',idx):''}</form>`);
    const form=$('#foodForm'),unitField=$('#basis'),qty=$('#qty'),mode=$('#portionMode'),size=$('#portion');
    const configure=(byServe)=>{
      const u=unitField.value;
      mode.innerHTML=(u==='serving'?'':`<option value="amount">${u}</option>`)+`<option value="serving">${piece?"Pieces":"Servings"}</option>`;
      if(byServe)mode.value='serving';
      $('#labelUnit').textContent=piece?'1 piece':labels[u];
      size.parentElement.firstChild.textContent='One serving ('+u+')';
    };
    configure(f.byServe);
    if(f.source==='recipe'&&!ingredientMode||f.source==='afcd'||restaurant)unitField.disabled=true;
    function read(){
      const values={};
      for(const k of keys)values[k]=num($('#nut-'+k).value);
      if(values.kcal!=null&&$('#energyUnit').value==='kJ')values.kcal=round(values.kcal/4.184);
      return {name:$('#foodName').value.trim(),code:f.code||'',source:['off','recipe','afcd','photo','sushi-train'].includes(f.source)?f.source:'label',...(f.userCorrected?{userCorrected:true}:{}),...(restaurant?{restaurantPiece:!!f.restaurantPiece,estimatedMini:!!f.estimatedMini,restaurantCategory:f.restaurantCategory,menuEnergy:!!f.menuEnergy,menuKj:f.menuKj,menuReferenceCount:f.menuReferenceCount}:{}),...(f.source==='afcd'&&f.foodId?{foodId:f.foodId}:{}),unit:unitField.value,
        meal:$('#foodMeal').value,qty:num(qty.value),portion:num(size.value),byServe:mode.value==='serving',values};
    }
    function preview(){
      const item=read(),needSize=item.byServe&&item.unit!=='serving';
      $('#serveSize').hidden=!needSize;size.required=needSize;size.disabled=!needSize;
      const box=$('#portionTotal');
      if(!item.qty||needSize&&!item.portion||item.values.kcal==null){box.textContent='Enter the amount, serving size if needed, and energy.';return}
      const {sums}=totals([item]),g=goalAt(day);
      const after=totals([...entries(day).filter((_,i)=>i!==idx),item]).sums.kcal;
      const balance=g?Math.round((g.kcal-after)*10)/10:0;
      box.innerHTML=`<b>${val(sums.kcal)} kcal · ${amount(item)}</b>
        <div class="foodTriple">${main.slice(1).map(k=>`<span>${fields[k]}<br><b>${val(sums[k])} g</b></span>`).join('')}</div>
        ${g&&!ingredientMode?`<small class="${balance<0?'warning':''}">After this entry · ${balance===0?'at goal':val(Math.abs(balance))+' kcal '+(balance<0?'over goal':'remaining')}</small>`:''}`;
    }
    unitField.onchange=()=>{
      configure(false);size.value='';qty.value=unitField.value==='serving'?1:100;
      $('#foodError').textContent='Check that the nutrition numbers match the new label column.';
      $('#foodValues').open=true;preview();
    };
    mode.onchange=()=>{qty.value=mode.value==='serving'?1:(size.value||100);preview()};
    form.oninput=preview;form.onchange=preview;preview();
    form.addEventListener('invalid',ev=>{if(ev.target.closest('details'))$('#foodValues').open=true},true);
    form.onsubmit=ev=>{
      ev.preventDefault();
      const item=read();
      if(!item.name){$('#foodError').textContent='Enter the food name.';$('#foodName').focus();return}
      if(ingredientMode&&recipeDraft){
        if(recipeDraft.ingredients.length>=200&&ingredientIndex<0){$('#foodError').textContent='Maximum 200 ingredients.';return;}
        if(ingredientIndex>=0)recipeDraft.ingredients[ingredientIndex]=item;else recipeDraft.ingredients.push(item);
        drawRecipe();return;
      }
      const eaten=$('#foodTime').value;
      if(eaten)item.eatenTime=eaten;
      if(idx<0)item.loggedAt=new Date().toISOString();
      else if(f.loggedAt)item.loggedAt=f.loggedAt;
      const list=entries(day).slice();
      if(idx>=0)list[idx]=item;else list.push(item);
      commit({...book(),days:{...book().days,[day]:list}},idx>=0?'Food updated':'Added to '+item.meal.toLowerCase());
    };
  }
  function product(p,code){
    const n=p.nutriments||{};
    const energy=s=>{
      const kj=num(n['energy-kj_'+s])??num(n['energy_'+s]);
      return num(n['energy-kcal_'+s])??(kj==null?null:kj/4.184);
    };
    const per=energy('100g')==null&&energy('serving')!=null?'serving':'100g';
    const read=k=>num(n[k+'_'+per]);
    const servingText=String(p.serving_size||'').replace(',','.');
    const match=servingText.match(/([\d.]+)\s*(ml|kg|g|l)\b/i);
    const servingUnit=String(match?.[2]||p.serving_quantity_unit||'').toLowerCase();
    const isLiquid=[servingUnit,p.product_quantity_unit].some(u=>/^(ml|l)$/i.test(u||''));
    const u=per==='serving'?'serving':isLiquid?'mL':'g';
    const amount=num(match?.[1])??num(p.serving_quantity);
    const compatible=u==='mL'?/^(ml|l)$/.test(servingUnit):/^(g|kg)$/.test(servingUnit);
    const portion=compatible&&amount!=null?amount*(/^(kg|l)$/.test(servingUnit)?1000:1):null;
    const useSize=u!=='serving'&&positive(portion);
    const raw={kcal:energy(per),protein:read('proteins'),carbs:read('carbohydrates'),fat:read('fat'),sugar:read('sugars'),fibre:read('fiber'),sodium:read('sodium')==null?null:read('sodium')*1000};
    const values=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v!=null&&v<=100000?round(v):null]));
    const name=String(p.product_name_en||p.product_name||'').trim();
    const brand=String(Array.isArray(p.brands)?p.brands[0]||'':p.brands||'').split(',')[0].replace(/^[a-z]{2,3}:/i,'').trim();
    return {code,name:([brand&&!name.toLowerCase().includes(brand.toLowerCase())?brand:'',name].filter(Boolean).join(' · ')).slice(0,180),
      unit:u,qty:useSize||u==='serving'?1:100,byServe:useSize||u==='serving',portion:useSize?portion:null,values,source:'off'};
  }
  const fieldsQuery='code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,nutrition_data_per';
  function wireCode(){
    $('#typedCode').onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();lookup(ev.target.value)}};
  }
  async function lookup(raw){
    const code=String(raw).replace(/[\s-]/g,'');
    if(!/^(?:\d{8}|\d{12,14})$/.test(code)){$('#foodError').textContent='Enter the 8, 12, 13 or 14 digits printed under the barcode.';return}
    const cached=[...recent(),...(book().recipes||[]).flatMap(r=>r.ingredients)].find(f=>f.code===code);
    if(cached){editFood({...cached,meal},-1,'From your diary. Check the serving amount and label.');return}
    show('Finding product',`<p>Looking up ${code} on Open Food Facts…</p>${action('manual','Enter label instead','finish',code)}`);
    const id=run;
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields='+fieldsQuery,
        {credentials:'omit',referrerPolicy:'no-referrer',headers:{'X-User-Agent':'ForgeTraining/1.15 (https://github.com/qharr1/forge-training)'},signal:controller.signal});
      if(!response.ok&&response.status!==404)throw Error();
      const info=response.status===404?{}:await response.json();
      if(id!==run)return;
      if(!info.product||info.status===0){editFood({code},-1,'Product not found. Enter the label once to reuse this barcode.');return}
      const f=product(info.product,code);
      editFood(f,-1,'Check the product, units and portion against the packet. Edit any missing or incorrect values.');
    }catch{
      if(id===run)editFood({code},-1,'Could not reach the database. Check your connection or enter the label to save this barcode.');
    }finally{clearTimeout(timeout)}
  }
  async function startCamera(){
    show('Scan barcode',`<div class="camera"><video id="foodVideo" playsinline muted autoplay></video></div>
      <p id="scanInfo" role="status">Starting camera…</p>
      <div class="grid2">${action('scan','Scan again','small')}${action('photo','Use photo','small')}</div>
      <input type="file" accept="image/*" id="codePhoto" hidden>
      <label class="label" for="typedCode">Or enter the barcode digits</label>
      <div class="row"><input id="typedCode" class="grow" inputmode="numeric" placeholder="Barcode number">${action('lookup','Find','primary')}</div>
      ${action('manual','Enter nutrition label','finish')}
      <p><small>Images stay on this device. New barcodes are sent to ${credit} for lookup.</small></p>`);
    wireCode();
    const id=run,video=$('#foodVideo'),info=$('#scanInfo');
    const decoder=import('./barcode.js').catch(()=>null);
    $('#codePhoto').onchange=async ev=>{
      const file=ev.target.files[0];if(!file)return;
      stop();const token=run;
      ev.target.value='';
      const image=new Image(),url=URL.createObjectURL(file);
      info.textContent='Checking photo…';
      try{
        image.src=url;await image.decode();
        const lib=await decoder;
        if(token!==run)return;
        const result=lib?.decode(image,true);
        if(result)lookup(result);else info.textContent='No barcode found. Try a clear, straight photo or type the digits.';
      }catch{if(token===run)info.textContent='Photo could not be read. Try another or type the digits.'}
      finally{URL.revokeObjectURL(url)}
    };
    try{
      const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:900}}});
      if(run!==id){camera.getTracks().forEach(t=>t.stop());return}
      stream=camera;video.srcObject=camera;await video.play();
      const lib=await decoder;
      if(id!==run)return;
      if(!lib)throw Error();
      info.textContent='Centre the entire barcode across the line. Hold still in good light.';
      let previous='';
      const frame=()=>{
        if(id!==run)return;
        let result='';
        try{if(video.readyState>=2)result=lib.decode(video)}catch{ /* Skip frames during camera rotation. */ }
        if(result&&result===previous){lookup(result);return}
        previous=result;
        loop=setTimeout(frame,180);
      };
      frame();
    }catch{
      if(id!==run)return;
      stop();video.parentElement.hidden=true;
      info.textContent='Camera unavailable. Allow camera access, choose a photo or type the barcode digits.';
    }
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('button[data-food]');
    if(!b||tab!=='nutrition')return;
    const a=b.dataset.food,v=b.dataset.value;
    if(a==='close'){if(ingredientMode&&recipeDraft){drawRecipe();return;}if(recipeDraft&&!confirm('Discard unsaved recipe changes?'))return;close();return}
    if(a==='recipes'){if(!sheet.open)meal=mealNow();else meal=meal||mealNow();recipeList();return}
    if(a==='newRecipe'){beginRecipe();return}
    if(a==='editRecipe'){beginRecipe(+v);return}
    if(a==='logRecipe'){logRecipe(+v);return}
    if(a==='addIngredient'){chooseIngredient();return}
    if(a==='editIngredient'){chooseIngredient(+v);return}
    if(a==='removeIngredient'&&recipeDraft){recipeDraft.ingredients.splice(+v,1);drawRecipe();return}
    if(a==='deleteRecipe'&&recipeDraft&&confirm('Delete this saved recipe? Past diary entries stay unchanged.')){const list=(book().recipes||[]).filter((_,i)=>i!==+v);commit({...book(),recipes:list},'Recipe deleted');return}
    if(a==='today'||a==='date'){day=a==='today'?today():v;renderFood();window.scrollTo(0,0);return}
    if(a==='goals'){setGoals();return}
    if(a==='reminders'){reminderSettings();return}
    if(a==='mealPermission'){allowMealNotifications();return}
    if(a==='reminderSnooze'||a==='reminderDismiss'){changeReminder(a);return}
    if(a==='add'){meal=v||mealNow();addFood();return}
    if(a==='editMacros'){editLoggedMacros(+v);return}
    if(a==='edit'){const f=entries(day)[+v];if(f)editFood(f,+v);return}
    if(a==='manual'){editFood({code:v||''});return}
    if(a==='mealPhoto'){startMealPhoto();return}
    if(a==='mealPhotoBack'){drawMealPhoto();return}
    if(a==='mealPhotoSettings'){mealPhotoSettings();return}
    if(a==='mealDisconnect'){if(confirm('Disconnect your private photo service? Past entries stay saved.')){MealPhoto.setConfig(null);drawMealPhoto()}return}
    if(a==='mealCamera'){$('#mealCameraFile').click();return}
    if(a==='mealLibrary'){$('#mealLibraryFile').click();return}
    if(a==='mealAnalyze'){analyzeMealPhoto();return}
    if(a==='mealChatGPT'){mealChatGPT();return}
    if(a==='scan'){if(!sheet.open)meal=mealNow();startCamera();return}
    if(a==='photo'){$('#codePhoto').click();return}
    if(a==='lookup'){lookup($('#typedCode').value);return}
    if(a==='delete'&&confirm('Remove this entry from '+dateFmt(day)+'?')){
      const days={...book().days,[day]:entries(day).filter((_,i)=>i!==+v)};
      if(!days[day].length)delete days[day];
      commit({...book(),days},'Entry removed');
    }
  });
  return {render:renderFood,validate,totals,goalAt};
})();
