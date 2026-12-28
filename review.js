// All dates are calendar dates on the user's device. Logs have no time of day.
const ScanReview=(()=>{
  const regions=[
    ['Arms',[['la','Left arm'],['ra','Right arm']],['Biceps','Triceps']],
    ['Torso',[['torso','Torso']],['Chest','Back','Shoulders','Core']],
    ['Legs',[['ll','Left leg'],['rl','Right leg']],['Quads','Hamstrings','Glutes','Calves']]
  ];
  const main=[
    ['weight','Weight',500],['percent','Body fat',100,'%'],['lean','Lean mass',500],
    ['muscle','Skeletal muscle',300],['fat','Fat mass',500],['water','Body water',500],
    ['waist','Waist',400,'cm'],['visceral','Visceral level',100,'']
  ];
  const parts=regions.flatMap(([,parts])=>parts);
  const fields=[...main,...parts.flatMap(([k,label])=>[[k,label+' lean',400],[k+'f',label+' fat',400]])];
  const scans=()=>data.scans||{};
  const dates=()=>Object.keys(scans()).sort();
  const dateOK=d=>validDate(d)&&d>='2000-01-01'&&addDays(d,0)===d;
  const valid=(v,max)=>Number.isFinite(v)&&v>0&&v<=max;
  const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
  const signed=n=>(n>0?'+':'')+fmt(n);
  const diff=(a,b,k,unit=' kg')=>a[k]!=null&&b[k]!=null?signed(b[k]-a[k])+unit:'—';
  const mean=ns=>ns.reduce((a,b)=>a+b,0)/ns.length;
  const num=n=>n==null?'—':fmt(n);
  function validate(book){
    if(book===undefined)return;
    const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
    if(!obj(book))throw Error('Invalid scan history');
    for(const [d,v] of Object.entries(book)){
      if(!dateOK(d)||!obj(v)||!valid(v.weight,500)||Object.keys(v).some(k=>!fields.some(([key])=>key===k)))throw Error('Invalid scan record');
      for(const [k,label,max] of fields)if(k in v&&!valid(v[k],max))throw Error('Check '+label);
    }
  }
  function summary(){
    const all=dates(),last=all.at(-1);
    return `<section class="panel scanIntro"><div class="eyebrow">Evolt 360 · Fortnightly</div>
      <h2>Scan review</h2><small>${last?'Latest '+dateFmt(last)+' · Next due '+dateFmt(addDays(last,14)):'Compare two scans with the workouts, food and weigh-ins logged between them.'}</small>
      <button class="finish primary" data-scan="open">${last?'View review & add scan':'Open scan review'}</button></section>`;
  }
  // Assess actual direct work against the current routine, using recorded phase where available.
  function training(a,b){
    const groups={},flags=new Set(),sessions=[],missing=[],targets={};
    let count=0,unknown=0,unfinished=0;
    for(let d=a;d<b;d=addDays(d,1)){
      const s=session(d);
      if(d>=data.start)for(const e of planned(dayOf(d))){
        const g=e.muscle;groups[g]??=[];
        targets[g]=(targets[g]||0)+targetSets(e,s?.phase||phase(d));
      }
      if(!s)continue;
      for(const x of s.ex)if(x.pain)flags.add(exercise(s.day,x.id).name);
      if(!s.finished){unfinished++;continue}
      sessions.push(d);
      for(const x of s.ex){
        const e=exercise(s.day,x.id),work=logged(x,e);
        if(!work.length)continue;
        count+=work.length;
        unknown+=work.filter(t=>t.rir==null||t.rir==='').length;
        (groups[e.muscle]??=[]).push({e,d,work});
      }
    }
    const stats={};
    for(const g of Object.keys(groups)){
      const rows=groups[g],sets=rows.reduce((n,v)=>n+v.work.length,0);
      stats[g]={sets,goal:targets[g]||0,days:new Set(rows.map(r=>r.d)).size,rows};
      if(!sets&&targets[g])missing.push(g);
    }
    return {stats,count,sessions,missing,unknown,flags:[...flags],unfinished};
  }
  function diary(a,b){
    const loggedDays=Object.keys(data.nutrition?.days||{}).filter(d=>d>=a&&d<b&&data.nutrition.days[d].length).sort();
    const items=loggedDays.map(d=>({...Nutrition.totals(data.nutrition.days[d]),goal:Nutrition.goalAt(d)}));
    const metrics=['kcal','protein'].map(k=>{
      const known=items.filter(v=>!v.missing[k]),targets=known.filter(v=>v.goal?.[k]>0);
      return {n:known.length,avg:known.length?Math.round(mean(known.map(v=>v.sums[k]))):null,
        targets:targets.length,goal:targets.length?Math.round(mean(targets.map(v=>v.goal[k]))):null,
        met:targets.filter(v=>v.sums[k]>=v.goal[k]).length};
    });
    const weights=Object.entries(data.body).filter(([d,v])=>d>=a&&d<b&&+v.weight>0).sort(([x],[y])=>x.localeCompare(y)).map(([,v])=>+v.weight);
    return {metrics,weights};
  }
  function liftTrend(rows){
    if(rows.length<2)return '';
    const first=rows[0],last=rows.at(-1),bw=first.e.unit==='bw';
    const top=r=>topSet(r.work,r.e);
    const f=top(first),l=top(last);
    const describe=t=>(bw?'BW':fmt(t.w)+' kg')+' × '+t.r+' · '+(t.rir==null||t.rir===''?'RIR unknown':t.rir+' RIR');
    const change=bw||+l.w===+f.w?signed(l.r-f.r)+' reps':signed(l.w-f.w)+' kg';
    return `<small>Top set · ${change}<br>${shortDate(first.d)} · ${describe(f)}<br>${shortDate(last.d)} · ${describe(l)}</small>`;
  }
  function muscle(g,v,n){
    const {sets,goal,days:times,rows}=v;
    const names=[...new Set(rows.map(r=>r.e.id))];
    const label=goal?sets+' / '+goal:sets+' sets';
    const bar=goal?`<div class="progress"><i style="width:${Math.min(100,sets/goal*100)}%"></i></div>`:'';
    return `<details class="scGroup"><summary><div class="row between"><b>${g}</b><b>${label}</b></div>${bar}
    <small>${times?times+' training day'+(times===1?'':'s')+' · '+fmt(sets*7/n)+' sets/week · View lifts':'No direct work logged'}</small></summary>
    ${names.map(id=>{
      const entries=rows.filter(r=>r.e.id===id);
      return `<div class="scLift"><b>${esc(entries[0].e.name)}</b><small>${entries.map(r=>shortDate(r.d)+' · '+r.work.length+' sets').join(' / ')}</small>${liftTrend(entries)}</div>`;
    }).join('')||'<small>Check for missing sessions or a change in your routine.</small>'}</details>`;
  }
  function regional(x,y,t,n){
    return regions.map(([title,segments,muscles])=>{
      const list=muscles.filter(g=>t.stats[g]);
      return `<section class="panel"><div class="row between"><h2>${title}</h2><b>${list.reduce((s,g)=>s+t.stats[g].sets,0)} direct sets</b></div>
      <div class="scTable"><small>Region</small><small>Lean change</small><small>Fat change</small>
      ${segments.map(([k,label])=>`<span>${label}</span><span>${diff(x,y,k)}</span><span>${diff(x,y,k+'f')}</span>`).join('')}</div>
      ${list.map(g=>muscle(g,t.stats[g],n)).join('')||'<small>No direct sets logged or scheduled.</small>'}</section>`;
    }).join('');
  }
  // Compare best reps at one identical weight and recorded effort per exercise.
  function performance(t){
    const up=[],down=[];
    for(const group of Object.values(t.stats)){
      const ids=new Set(group.rows.map(r=>r.e.id));
      for(const id of ids){
        const entries=group.rows.filter(r=>r.e.id===id);
        const e=entries[0].e;
        if(entries.length<2||e.unit==='bw'||t.flags.includes(e.name))continue;
        const best=r=>{
          const byLoad=new Map();
          for(const v of r.work){
            if(v.rir===''||v.rir==null||+v.rir>=5)continue;
            const key=fmt(v.w)+' kg · '+v.rir+' RIR';
            byLoad.set(key,Math.max(byLoad.get(key)||0,+v.r));
          }
          return byLoad;
        };
        const a=best(entries[0]),b=best(entries.at(-1));
        const key=[...a.keys()].filter(k=>b.has(k)).sort((x,y)=>parseFloat(y)-parseFloat(x))[0];
        if(key&&a.get(key)!==b.get(key)){
          (a.get(key)<b.get(key)?up:down).push(e.name+' ('+key+', '+a.get(key)+' → '+b.get(key)+' reps)');
        }
      }
    }
    return {up,down};
  }
  function advice(x,y,t,food,n){
    const good=[],watch=[],next=[];
    const {metrics:[kcal,protein]}=food;
    const groups=Object.keys(t.stats),met=groups.filter(g=>t.stats[g].goal&&t.stats[g].sets>=t.stats[g].goal);
    const low=groups.filter(g=>t.stats[g].goal&&t.stats[g].sets<t.stats[g].goal)
       .sort((a,b)=>t.stats[a].sets/t.stats[a].goal-t.stats[b].sets/t.stats[b].goal);
    const {up,down}=performance(t);
    if(up.length)good.push('More reps at the same load and effort on '+up.slice(0,2).join(' and ')+'.');
    if(down.length)watch.push('Fewer reps at matched load and effort on '+down.slice(0,2).join(' and ')+'. Check recovery and technique before increasing.');
    if(food.weights.length>=2){
      const scale=food.weights.at(-1)-food.weights[0],scan=y.weight-x.weight;
      if(scale*scan<0)watch.push('Scale entries and scan weight moved in opposite directions. Compare weigh-ins taken under similar conditions.');
    }
    if(y.waist&&x.waist&&y.waist<x.waist)good.push('Waist reading down '+fmt(x.waist-y.waist)+' cm. Recheck under similar conditions.');
    if(y.percent&&x.percent&&y.percent<x.percent)good.push('Estimated body fat down '+fmt(x.percent-y.percent)+' percentage points.');
    if(y.waist&&x.waist&&y.waist>x.waist)watch.push('Waist reading up '+fmt(y.waist-x.waist)+' cm. Check the trend before adjusting intake.');
    if(y.percent&&x.percent&&y.percent>x.percent)watch.push('Estimated body fat up '+fmt(y.percent-x.percent)+' percentage points. Check against waist and weigh-ins.');
    if(t.count&&met.length)good.push('Reached the routine set count for '+met.join(', ')+'.');
    if(!t.count)watch.push('No finished workouts with working sets in this window. Training coverage is unknown.');
    else if(low.length)watch.push('Below the routine count for '+low.map(g=>g+' ('+t.stats[g].sets+'/'+t.stats[g].goal+')').join(', ')+'.');
    if(protein.targets){
      (protein.met===protein.targets?good:watch).push('Protein goal reached on '+protein.met+' of '+protein.targets+' comparable logged days.');
    }
    if(t.flags.length)next.push('Pain flagged for '+t.flags.join(', ')+'. Avoid increasing painful movements. Review symptoms before progressing.');
    if(!t.count||t.unfinished)next.push('Check for missing or unfinished sessions before changing your routine.');
    if(t.count&&low.length&&!t.flags.length){
      const g=low[0],e=Array.from({length:7},(_,i)=>planned(i)).flat().find(e=>e.muscle===g);
      next.push('Check your '+g.toLowerCase()+' log first. If you missed a planned exercise and feel recovered, resume '+e.name+' ('+e.min+'–'+e.max+' reps) on its usual day. Skip catch-up sets.');
    }
    if(t.count&&!low.length&&!t.flags.length&&!down.length)next.push('Compare reps and RIR at the same load before progressing. Keep the routine steady if performance is holding.');
    if(kcal.n<n||protein.n<n)next.push('Fill gaps in the food diary before changing calorie or protein targets.');
    else if(protein.met<protein.targets)next.push('Check portions and missing entries on days below your protein target.');
    if(!next.length)next.push('Keep logging until the next scan to check the trend.');
    const line=(head,items)=>`<h3>${head}</h3>${items.map(v=>`<p>${esc(v)}</p>`).join('')}`;
    return `<section class="panel scanIntro"><div class="eyebrow">Your review</div>
      ${line('Going well',good.length?good:['No clear positive trend yet.'])}
      ${line('Watch',watch.length?watch:['No clear gaps in the comparable records.'])}
      ${line('Next fortnight',next)}
      <small>${x.water&&y.water?'Body water '+diff(x,y,'water')+'. ':''}${n<28?'Short interval. ':''}Hydration can shift lean and fat estimates. Check several scans under similar conditions. A change in one region cannot establish growth in an individual muscle or prove which exercise caused it.</small></section>`;
  }
  function compare(a,b){
    const x=scans()[a],y=scans()[b],n=days(a,b),t=training(a,b),food=diary(a,b);
    const {metrics:[k,p],weights}=food;
    const average=(v,unit)=>v.n?'<b>'+v.avg+' '+unit+'/day</b> · '+v.n+'/'+n+' days'+(v.targets?' · mean goal '+v.goal+' on '+v.targets+' days':''):'No usable entries';
    return `<section class="panel"><div class="eyebrow">${n} days · ${t.sessions.length} finished workouts</div>
      <div class="scMetrics">${[['weight','Weight',' kg'],['muscle','Muscle',' kg'],['percent','Body fat',' pp']].map(([key,label,u])=>`<div><small>${label}</small><b>${diff(x,y,key,u)}</b></div>`).join('')}</div>
      <small>Morning scans assumed. Includes logs from ${dateFmt(a)} through ${dateFmt(addDays(b,-1))}. The next interval starts on ${dateFmt(b)}. pp = percentage points.</small>
      <details><summary>All readings and changes</summary><div class="scTable scFour">
      <small>Measure</small><small>Start</small><small>End</small><small>Change</small>
      ${fields.map(([key,label,,unit='kg'])=>`<span>${label} ${unit}</span><span>${num(x[key])}</span><span>${num(y[key])}</span><span>${diff(x,y,key,'')}</span>`).join('')}</div></details>
      </section>${advice(x,y,t,food,n)}
      <section class="panel"><h2>Training by area</h2><b>${t.count} working sets · ${t.unfinished} unfinished sessions excluded</b>
      <small>Checked, valid working sets from finished sessions only. Warm-ups excluded. ${t.unknown} sets without RIR. These still count as work, but are excluded from matched-effort advice. Each exercise counts once under its primary muscle. No left or right split is inferred.</small>
      <small>Bars compare logged sets with your current routine over these dates, adjusted for phase. Routine edits can change this reference. Tap a muscle for exercises and dates.</small>
      ${t.sessions.length?`<details><summary>Workout dates</summary><small>${t.sessions.map(dateFmt).join(' · ')}</small></details>`:''}</section>
      ${regional(x,y,t,n)}
      <section class="panel"><h2>Nutrition & weigh-ins</h2>
      <p>Energy<br>${average(k,'kcal')}</p><p>Protein<br>${average(p,'g')}</p>
      <small>Logged averages exclude blank days and days missing that nutrient. Partial days may still be included. Goals reflect each day's settings.</small>
      <p>Scale weight<br>${weights.length?`<b>${fmt(mean(weights))} kg mean</b> · ${weights.length} entries${weights.length>1?'<br>'+fmt(weights[0])+' → '+fmt(weights.at(-1))+' kg':''}`:'No separate weigh-ins logged'}</p></section>`;
  }
  let start='',end='';
  const options=(list,current)=>list.map(d=>`<option value="${d}" ${d===current?'selected':''}>${dateFmt(d)}</option>`).join('');
  function renderPage(reset=true){
    const all=dates(),latest=all.at(-1);
    if(reset||!all.includes(end))end=latest;
    if(reset||!all.includes(start)||start>=end)start=all.filter(d=>d<end).at(-1);
    $('#app').innerHTML=`<div id="scPage"><button data-scan="back">‹ Progress</button>
      <section class="panel scanIntro"><div class="eyebrow">Evolt 360</div><h1>Scan review</h1>
      <small>${latest?'Next scan due '+dateFmt(addDays(latest,14))+' · 14 days after your latest scan':'Add a baseline and a follow-up to see a review.'}</small>
      <button class="finish primary" data-scan="new">+ Add scan</button>
      <small>Import a metric result screenshot or enter values. Only confirmed numbers and dates are saved on this device.</small></section>
      ${all.length>1?`<div class="grid2"><label>From<select id="scFrom">${options(all.filter(d=>d<end),start)}</select></label><label>To<select id="scTo">${options(all.slice(1),end)}</select></label></div>
      ${compare(start,end)}`:latest?'<div class="panel"><h2>Baseline saved</h2><small>Add your second scan to compare the dates and training.</small></div>':''}
      ${latest?`<section class="panel"><h2>Scan history</h2>${all.reverse().map(d=>`<div class="row between historyitem"><div><b>${dateFmt(d)}</b><small>${scans()[d].weight} kg${scans()[d].percent?' · '+scans()[d].percent+'% fat':''}</small></div><button data-scan="edit" data-day="${d}">View / edit</button></div>`).join('')}</section>`:''}
      </div>`;
    if(reset)window.scrollTo(0,0);
  }
  const modal=document.createElement('dialog');
  modal.id='scSheet';
  modal.setAttribute('aria-labelledby','scTitle');
  document.body.append(modal);
  let previous='',url='',sequence=0;
  function release(){
    sequence++;if(url)URL.revokeObjectURL(url);url='';
  }
  modal.addEventListener('close',()=>{release();modal.innerHTML=''});
  function editor(d=''){
    previous=d;
    const current=scans()[d]||{};
    modal.innerHTML=`<div class="row between scTop"><h2 id="scTitle">${d?'Edit scan':'Add scan'}</h2><button data-scan="cancel">Cancel</button></div>
      ${d?'':`<label class="label">Choose an Evolt 360 result screenshot<input type="file" id="scPhoto" accept="image/png,image/jpeg,image/webp"></label>
      <small id="scStatus" role="status">Use a full-width metric sheet with the date and both legs visible. Or enter readings manually.</small>
      <details id="scPreview" hidden><summary>Check original screenshot</summary><img alt="Selected Evolt result sheet"></details>`}
      <form id="scForm"><label class="label">Scan date<input type="date" id="scDate" min="2000-01-01" max="${today()}" required value="${d}"></label>
      <p id="scCheckValues" role="status" hidden></p>
      <div class="scInputs">${fields.map(([k,label,max,unit='kg'],i)=>`${i===8?'<h3>Segmental readings</h3>':''}<label>${label}${unit?' ('+unit+')':''}${k==='weight'?' *':''}<input type="number" inputmode="decimal" step="0.01" min="0.01" max="${max}" id="sc-${k}" value="${current[k]??''}" placeholder="${k==='weight'?'Required':'Optional'}" ${k==='weight'?'required':''}></label>`).join('')}</div>
      <label class="row scCheck"><input type="checkbox" id="scChecked" required> I checked the date, units and readings.</label>
      <p role="alert" id="scError"></p><button class="primary finish" id="scSave">Save scan</button>
      ${d?'<button type="button" class="finish" data-scan="delete">Delete scan</button>':''}</form>`;
    modal.showModal();modal.scrollTop=0;
  }
  function scanIssues(v){
    const issues=[];
    if(!valid(v.weight,500))return issues;
    const hasMass=valid(v.fat,500)&&valid(v.lean,500);
    if(hasMass&&Math.abs(v.fat+v.lean-v.weight)>0.6){
      issues.push({key:'weight',msg:'Weight '+fmt(v.weight)+' kg differs from lean + fat ('+fmt(v.lean+v.fat)+' kg). Check the three readings. Weight minus lean gives '+fmt(Math.round((v.weight-v.lean)*10)/10)+' kg fat.'});
    }
    if(v.percent&&v.fat&&Math.abs(v.percent-v.fat/v.weight*100)>0.6){
      issues.push({key:'percent',msg:'Body fat '+fmt(v.percent)+'% differs from fat mass ÷ weight ('+fmt(v.fat/v.weight*100)+'%). Check body fat %, fat mass and weight.'});
    }
    for(const [k,label] of fields)if(!['weight','percent','waist','visceral'].includes(k)&&v[k]>v.weight)issues.push({key:k,msg:label+' ('+fmt(v[k])+' kg) exceeds weight ('+fmt(v.weight)+' kg).'});
    return issues;
  }
  function inputReadings(){
    const result={};
    for(const [k] of fields){const value=$('#sc-'+k).value;if(value!=='')result[k]=Number(value)}
    return result;
  }
  function showIssues(v){
    const issues=scanIssues(v),box=$('#scCheckValues');
    box.hidden=!issues.length;
    box.textContent=issues.length?'Check these readings against the original: '+issues.map(i=>i.msg).join(' '):'';
    return issues;
  }
  async function loadPhoto(file){
    if(!file)return;
    release();
    const token=sequence;
    const status=$('#scStatus'),preview=$('#scPreview'),image=preview.querySelector('img');
    $('#scForm').reset();$('#scError').textContent='';$('#scCheckValues').hidden=true;$('#scSave').disabled=true;
    preview.hidden=true;status.textContent='Reading on this device…';
    try{
      url=URL.createObjectURL(file);image.src=url;await image.decode();
      if(token!==sequence)return;
      preview.hidden=false;
      const v=EvoltReader.extract(image);
      const hasDate=dateOK(v.date)&&v.date<=today();
      if(hasDate)$('#scDate').value=v.date;
      let n=0;
      for(const [k,,max] of fields)if(valid(v[k],max)){
        $('#sc-'+k).value=v[k];n++;
      }
      let note='';
      if(valid(v.lean,500)&&valid(v.fat,500)&&!valid(v.weight,500)&&valid(v.percent,100)&&Math.abs(v.percent-v.fat/(v.lean+v.fat)*100)<.6){
        const suggestion=Math.round((v.lean+v.fat)*10)/10;
        if(valid(suggestion,500)){
          $('#sc-weight').value=suggestion;
          note=' Weight suggested from lean + fat: '+fmt(suggestion)+' kg (OCR read '+(v.weight??'nothing')+'). Confirm against the screenshot.';
        }
      }
      showIssues(inputReadings());
      const uncertain=fields.filter(([k])=>v.uncertain?.includes(k)).map(([,label])=>label);
      if(uncertain.length)note+=' Double-check: '+uncertain.join(', ')+'.';
      status.textContent=n||hasDate?`Read ${n} of ${fields.length} measurements. ${hasDate?'':'Enter the date. '}Check every number against the original. Correct errors or fill blanks before saving.${note}`:'Layout not recognised. Choose another image or enter the numbers below.';
    }catch{if(token===sequence)status.textContent='Could not read this image. Try a full screenshot or enter readings below.'}
    finally{if(token===sequence)$('#scSave').disabled=false}
  }
  function storeBook(next){
    const old=data.scans;
    data.scans=next;save();
    if(!storageOK){data.scans=old;$('#scError').textContent='Storage unavailable. Your scan changes were not saved.';return}
    modal.close();renderPage();toast('Scan history updated');
  }
  modal.addEventListener('input',ev=>{
    if(ev.target.id!=='scChecked'){$('#scChecked').checked=false;if(ev.target.id.startsWith('sc-')){ $('#scError').textContent='';showIssues(inputReadings()); }}
  });
  modal.addEventListener('submit',ev=>{
    ev.preventDefault();
    const d=$('#scDate').value,v=inputReadings(),next={...scans()},error=$('#scError');
    if($('#scSave').disabled||!$('#scChecked').checked)return error.textContent='Confirm the date and readings first.';
    if(!dateOK(d)||d>today())return error.textContent='Check the scan date.';
    if(d!==previous&&next[d])return error.textContent='A scan already exists for this date. Edit it from Scan history.';
    if(previous)delete next[previous];
    next[d]=v;
    try{validate(next)}catch(e){error.textContent=e.message;return}
    const issues=showIssues(v);
    if(issues.length){
      error.textContent=issues.map(i=>i.msg).join(' ');
      const field=$('#sc-'+issues[0].key);
      field?.scrollIntoView({block:'center'});field?.focus({preventScroll:true});
      return;
    }
    storeBook(next);
  });
  document.addEventListener('change',ev=>{
    if(ev.target.id==='scPhoto')loadPhoto(ev.target.files[0]);
    if(ev.target.id==='scFrom'){start=ev.target.value;renderPage(false)}
    if(ev.target.id==='scTo'){end=ev.target.value;start=dates().filter(d=>d<end).at(-1);renderPage(false)}
  });
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('button[data-scan]');
    if(!b)return;
    switch(b.dataset.scan){
      case 'open':renderPage();break;
      case 'back':renderProgress();window.scrollTo(0,0);break;
      case 'new':editor();break;
      case 'edit':editor(b.dataset.day);break;
      case 'cancel':modal.close();break;
      case 'delete':if(previous&&confirm('Remove this scan? Training and food logs will stay.')){
        const next={...scans()};delete next[previous];storeBook(next);
      }break;
    }
  });
  return {summary,validate};
})();
