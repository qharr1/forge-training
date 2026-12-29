// Local image handling and validated meal-estimate interchange. Photos are never
// kept in the training backup. An optional privately configured server does analysis.
const MealPhoto=(()=>{
  const maxItems=24;
  const configKey='forge_training_photo_connection_v1';
  const nutrients=['kcal','protein','carbs','fat','fibre','sugar','sodium'];
  const instruction=`Identify each visible food and drink in the attached meal photo. Estimate the edible quantity in grams or millilitres, and the total calories (kcal), protein, carbs, fat, fibre and sugar in grams, and sodium in milligrams for THAT ESTIMATED QUANTITY, not per 100g. Use typical Australian nutrition reference/label values; distinguish cooked from raw. If there is a scale or package label, use it; otherwise be explicit that portion size is estimated. Don't double-count ingredients of a mixed dish. Only include hidden oil, dressing or sauce when reasonably supported, label assumptions, and never imply exact measurements. If uncertain about an optional nutrient, set null, not 0. Return no entries if this is not a food photo. Do not give dietary advice. Respond with ONLY a JSON object with this exact shape: {"items":[{"name":"food description","quantity":150,"unit":"g","kcal":null,"protein":null,"carbs":null,"fat":null,"fibre":null,"sugar":null,"sodium":null,"confidence":"low","note":"portion assumption"}],"note":"overall uncertainty or missing details"}. For each recognized food, provide a reasonable numeric kcal estimate or omit the item if you genuinely cannot estimate. unit must be "g", "mL", or "serving"; confidence must be "low", "medium", or "high". Use numbers, not strings or ranges. Use actual estimated values, not the illustrative nulls or quantities above.`;
  const number=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?v:null;
  function parse(raw){
    if(typeof raw==='string'){
      let text=raw.trim();
      if(text.length>50000)throw Error('The estimate is too large. Ask for one meal only.');
      text=text.replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');
      try{raw=JSON.parse(text)}catch{throw Error('Paste the complete JSON response from ChatGPT, without extra text.')}
    }
    if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length>maxItems)throw Error('Invalid meal response. Expected a JSON object with up to '+maxItems+' food items.');
    const items=raw.items.map((item,i)=>{
      if(!item||typeof item!=='object')throw Error('Check food '+(i+1)+'.');
      const name=typeof item.name==='string'?item.name.trim().slice(0,180):'';
      const qty=number(item.quantity,10000),unit=item.unit;
      const energy=number(item.kcal,25000);
      if(!name||!qty||!['g','mL','serving'].includes(unit)||energy===null)throw Error('Food '+(i+1)+' needs a name, positive quantity, valid unit and calories.');
      const values={};
      for(const key of nutrients){
        const value=item[key];
        if(value!=null&&number(value,key==='sodium'?100000:25000)===null)throw Error('Check '+key+' for '+name+'.');
        values[key]=value==null?null:value;
      }
      return {name,qty,unit,values,confidence:['low','medium','high'].includes(item.confidence)?item.confidence:'low',note:typeof item.note==='string'?item.note.slice(0,500):''};
    });
    return {items,note:typeof raw.note==='string'?raw.note.slice(0,1200):''};
  }
  function fromImage(file){
    return new Promise(async(resolve,reject)=>{
      if(!file||!file.type.startsWith('image/')||file.size>35*1024*1024){reject(Error('Choose a photo up to 35 MB.'));return}
      let url;
      try{
        url=URL.createObjectURL(file);
        const img=new Image();img.src=url;await img.decode();
        if(!img.naturalWidth||!img.naturalHeight)throw Error();
        const scale=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
        let data=canvas.toDataURL('image/jpeg',.82);
        if(data.length>1500000)data=canvas.toDataURL('image/jpeg',.65);
        if(data.length>1500000)throw Error();
        const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.77));if(!blob)throw Error();
        resolve({data,file:new File([blob],'meal-photo.jpg',{type:'image/jpeg'})});
      }catch{reject(Error('This image could not be prepared. Try a JPEG or a fresh camera photo.'))}
      finally{if(url)URL.revokeObjectURL(url)}
    });
  }
  function getConfig(){
    try{const c=JSON.parse(localStorage.getItem(configKey)||'null');return c&&validConfig(c)?c:null}catch{return null}
  }
  function validConfig(c){
    try{
      const u=new URL(c.endpoint);
      return u.protocol==='https:'&&u.hostname!=='api.openai.com'&&!u.username&&!u.password&&!u.search&&!u.hash&&typeof c.token==='string'&&c.token.length>=24&&c.token.length<=256&&!/^sk-/i.test(c.token)&&!/\s/.test(c.token);
    }catch{return false}
  }
  function setConfig(c){
    if(c===null){localStorage.removeItem(configKey);return}
    if(!validConfig(c))throw Error('Enter an HTTPS analysis URL and a private access token (at least 24 characters, no spaces).');
    localStorage.setItem(configKey,JSON.stringify(c));
  }
  async function analyze(photo,hint,signal){
    const c=getConfig();if(!c)throw Error('Automatic analysis is not connected. Use ChatGPT import or configure your private server.');
    const res=await fetch(c.endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','Authorization':'Bearer '+c.token},body:JSON.stringify({image:photo.data,hint:String(hint||'').slice(0,800)}),signal});
    if(!res.ok){
      if(res.status===401||res.status===403)throw Error('Check your analysis endpoint and private access token.');
      if(res.status===429)throw Error('The AI service is busy or rate limited. Please try later.');
      throw Error('Photo analysis service unavailable ('+res.status+'). Try again or use ChatGPT import.');
    }
    return parse(await res.json());
  }
  function randomToken(){
    return Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
  }
  return {instruction,parse,fromImage,getConfig,setConfig,analyze,randomToken};
})();
