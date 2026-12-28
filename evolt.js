// Local numeric OCR for the full-width Evolt 360 metric result sheet.
// Each character uses 5 x 8 greyscale stroke templates plus aspect ratio.
const EvoltReader=(()=>{
  const strokes={"0": ["839893a415aa101a9101991019a101a9838917871", "8068835b36a8601b8500b8600a8801c3b7a802640", "8034007cab1d30b6b0079b0079b0078c31b66bba0", "829a60a82c6c106ac006ac006ac20898a6c406830", "839950b43b490067800678006790066b10958a991", "689997b111b70008700077000770008b222b69995"], "1": ["555b8866888557770067700677006770067700677", "4118cc998cc330cc001cc001cc001cc000cc00099", "3aa88866888448884488844888448884499922555", "444b99aaaaa224aa006aa006aa006aa006aa00488", "377aaa66aaa11aaa11aaa11aaa11aaa11aaa00888", "617dd588bb7209980099700aa7009970099700997"], "2": ["65bab6c414c9000b0005b02a702a700bb444a9899", "804640895a682048000940009400960086008c674", "604530ab9c8c202d6002c008a009a008a100ebaaa", "808b916b2988604a1009600a10080008e66568886", "83bab49606941068004b200880038103c2118c997", "649994c433b6000a0066800668069906a000ea888"], "3": ["83a992a518830187009b2009b221177961794a9a2", "6035209c9b7c102d3001d017b73001cc101dab8c8", "716740985b470086017b2016a281077896b404520", "76aaa7d212c3000c018b9018b93011bb100c8b8aa", "636661b577a5000a03aa8028896000ab788a25551", "6a9aa78011c0166905cc605cc63022ab344b68993"], "4": ["8067701a1101a11066114a2669a8bbca8bbc00558", "60066103aa00844039007390079744c6777d00009", "c00a10007000070001162073b6246c8246c870092", "900a0000600040000a0602c1c18c8e8267e7001c1", "702c10088002c20088060c10c2c88ea465d8000c2", "80053001a10077001a0711a071793b6476c800083"], "5": ["7ab998a2000a2330da9b87201c2000ac202c7c9b8", "82bba459221670007ba801004b7505b5c5c505950", "8488828522075420987b3987b320068730785a8a1", "94c9a458000674108d9b44406a2103b7907a2b9c3", "6a888680000a78838344b8344b2000ab344b59883", "69ba99a3000a3330ca9b820009c300c6c9ba02530"], "6": ["729a82a727ab1014b6861d314ab203a8a7a704740", "6025307b9aad300bc0001e614cc100ad301b6b9b9", "658884b333b80112c8997c8997b000bb000b8aaa8", "82a8a677029865508b5978b5978601b5927a06981", "806b935c17b88006996409a02d8a03c3c4b803961", "94cab3b607ac2002c8a70da2b7c305ab60993cab2"], "7": ["6778875548c00087003a200b4004b000b6004c000", "98a9c9000b5003b000a5000c00006000310009000", "845443898c9000b4005a000c0000600031000a000", "6665555588a0088403aa003aa0085502a00086000", "6888892222b003390099400994039900944029000"], "8": ["84a8a68602a683684cab64cab6a402a9725a28983", "8015102b9c49806b8806a4b5a5b402bb705b3cac5", "829b60a94c5c30877a6c3b4097d106aaa6c506940", "65cbb6c504db000c9969ac000bc000ab969b26761", "626772a666bb000a8988aa666aa0008a877b25552"], "9": ["64aaa4c514dc000bc202d0231aa000bb958b17871", "90a9b65c04d7900d3c16f05a7d1100d5b02c1a9c6", "82886096296b10596a5b86a5b804458920675a8a2", "84aa60c62c4d0097c42c711087b10a68b8b205620", "626662b666ba000ab444d3877a6000ab788a15551", "68bac5c103ca000cc416e1000cb002cab8b703530"], "/": ["40007700188005660082222800555008820077000", "400118005570199202990084401a0006600081000", "40066700aa2067700a3301b00067000a000070000", "40000a0011a0099402bb0058800a3305800084000", "40028800466007331180044600882008800066000", "4001150088400aa1059901a000580009400090000"]};
  const templates=Object.entries(strokes).flatMap(([digit,rows])=>rows.map(row=>[digit,Array.from(row,c=>parseInt(c,16))]));
  function classify(ink,left,right,cy){
    let top=cy+8,end=cy-8;
    for(let y=cy-7;y<=cy+7;y++)for(let x=left;x<right;x++)if(ink(x,y)>82){
      top=Math.min(top,y);end=Math.max(end,y);
    }
    const w=right-left,h=end-top+1;
    if(h<5)return '';
    const feature=[Math.floor(w/h*12)];
    for(let j=0;j<8;j++)for(let z=0;z<5;z++)feature.push(ink(left+Math.floor((z+.5)*w/5),top+Math.floor((j+.5)*h/8))>>4);
    const scores={};
    for(const [digit,ref] of templates){
      const err=ref.reduce((s,v,i)=>s+(v-feature[i])**2,0);
      scores[digit]=Math.min(scores[digit]??Infinity,err);
    }
    const [a,b]=Object.keys(scores).sort((a,b)=>scores[a]-scores[b]);
    return scores[a]>670||scores[b]-scores[a]<18?'?':a;
  }
  function read(ink,x,y,mode,offset=0){
    const small=mode==='segment'||mode==='waist',end=x+(mode==='date'?69:40);
    let start=0,str='',last=0;
    for(let i=x+3;i<=end;i++){
      let dark=0;
      for(let j=y-7;j<=y+7;j++)dark=Math.max(dark,ink(i,j));
      if(dark>((small?111:116)+offset)&&i<end){
        if(!start)start=i;
      }else if(start){
        if((mode==='waist'||mode==='int'||mode==='weight'&&str.length>=3)&&last&&start-last>=3)break;
        const digit=classify(ink,start,i,y);
        if(digit==='/')break;
        str+=digit;last=i;start=0;
        if(mode==='date'&&str.length===8||mode==='pct'&&str.length===3)break;
      }
    }
    if(!/^\d+$/.test(str))return null;
    if(mode==='date')return str.length===8?str.slice(4)+'-'+str.slice(2,4)+'-'+str.slice(0,2):null;
    if(mode==='segment')return [3,4].includes(str.length)?+str/100:null;
    if(mode==='dec'||mode==='weight'||mode==='pct')return [2,3,4].includes(str.length)?+str/10:null;
    return +str;
  }
  function extractPass(image,dx,dy,offset=0){
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
    c.width=707;c.height=Math.round(image.naturalHeight*707/image.naturalWidth);
    if(c.height<600||c.height>4200)return {};
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,dx,dy,c.width,c.height);
    const bytes=ctx.getImageData(0,0,c.width,c.height).data;
    const ink=(x,y)=>{let p=4*(707*y+x);return 255-Math.round(.299*bytes[p]+.587*bytes[p+1]+.114*bytes[p+2])};
    // Find horizontal white input bands so status bar height and vertical scroll can vary.
    const bands=[];
    let start=-1;
    for(let y=0;y<c.height;y++){
      let n=0;
      for(let x=0;x<707;x+=2)if(ink(x,y)<65)n++;
      if(n>130){if(start<0)start=y}
      else if(start>=0){
        if(y-start>=20&&y-start<=31)bands.push(Math.floor((y+start-1)/2));
        start=-1;
      }
    }
    const ref=[274,317,411,458,506,554,602,745,802,859];
    const idx=bands.findIndex((v,i)=>ref.every((r,k)=>Math.abs(bands[i+k]-v-(r-ref[0]))<=3));
    if(idx<0)return {};
    const row=bands.slice(idx);
    const cells={
      date:[19,0,'date'],weight:[189,1,'weight'],lean:[19,2,'dec'],muscle:[19,3,'dec'],
      water:[19,6,'dec'],fat:[189,2,'dec'],percent:[189,6,'pct'],visceral:[359,2,'int'],
      waist:[417,8,'waist'],la:[22,7],laf:[158,7],ra:[417,7],raf:[551,7],
      torso:[22,8],torsof:[158,8],ll:[22,9],llf:[158,9],rl:[417,9],rlf:[551,9]
    };
    const fields={};
    for(const [key,[x,r,type='segment']] of Object.entries(cells))fields[key]=read(ink,x,row[r],type,offset);
    return fields;
  }
  function extract(image){
    const first=extractPass(image,0,0);
    if(image.naturalWidth===707&&Object.keys(first).length===19&&Object.values(first).every(v=>v!=null)&&Math.abs(first.weight-first.lean-first.fat)<.3&&Math.abs(first.percent-first.fat/first.weight*100)<.3)return first;
    const passes=[first,...[[-.3,0],[.3,0],[0,-.3],[0,.3],[-.3,-.3],[.3,.3],[-.3,.3],[.3,-.3],[0,0,-10],[0,0,-20],[0,0,10]].map(args=>extractPass(image,...args))];
    const fields={},uncertain=[];
    // Re-sample the original at subpixel offsets. Compression and resizing can
    // change a single digit; agreement across independent alignments is safer.
    for(const key of new Set(passes.flatMap(p=>Object.keys(p)))){
      const votes=new Map();
      for(const pass of passes){
        const value=pass[key];
        if(value!=null)votes.set(value,(votes.get(value)||0)+1);
      }
      const ranked=[...votes].sort((a,b)=>b[1]-a[1]||Number(b[0]===first[key])-Number(a[0]===first[key]));
      if(!ranked.length){fields[key]=null;continue}
      // A clearly leading repeat reading wins. Do not fill a field from an
      // isolated alternative that the original alignment did not recognise.
      const [value,count]=ranked[0];
      if(ranked.length>1&&ranked[1][1]>=2&&count<ranked[1][1]*3)uncertain.push(key);
      fields[key]=count>=2&&(ranked.length===1||count>ranked[1][1])?value:count===1&&ranked.length===1&&first[key]===value?value:null;
    }
    // Basic cross-check: choose an observed candidate rather than guessing a
    // missing digit when the other three total-body readings support it.
    const keys=['weight','lean','fat','percent'];
    const loss=v=>Math.abs(v.weight-v.lean-v.fat)+Math.abs(v.percent-v.fat/v.weight*100);
    if(keys.every(k=>Number.isFinite(fields[k])&&fields[k]>0)){
      const initial={...fields};
      if(loss(initial)>.6){
        const candidates=[];
        for(const key of keys)for(const value of new Set(passes.map(p=>p[key]))){
          if(!Number.isFinite(value)||value<=0||value===initial[key])continue;
          const proposed={...initial,[key]:value};
          if(loss(proposed)<.4)candidates.push({key,value,error:loss(proposed)});
        }
        candidates.sort((a,b)=>a.error-b.error);
        if(candidates.length===1||candidates.length>1&&candidates[1].error-candidates[0].error>.2){
          const {key,value}=candidates[0];fields[key]=value;
        }
      }
    }
    // Uncertain segmented readings should be left blank rather than quietly
    // logging implausible totals. The original is available for manual review.
    const limbs=['la','ra','ll','rl'];
    if(fields.lean){
      for(const k of ['la','ra'])if(fields[k]>fields.lean*.25)fields[k]=null;
      if(fields.torso!=null&&limbs.some(k=>fields[k]!=null&&fields[k]>fields.torso))fields.torso=null;
    }
    if(uncertain.length)fields.uncertain=uncertain;
    return fields;
  }
  return {extract};
})();
