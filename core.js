const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const J=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const logs=()=>J('sakhi_logs',[]),iso=d=>d.toLocaleDateString('en-CA');
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2400)}
const TABS=[['dash','🏠','Dashboard'],['track','📝','Log today'],['body','🫀','Body map'],['cycle','🌙','Cycle'],['insights','✨','Insights'],['mind','🧠','Mind'],['report','📄','Reports'],['chat','💬','Ask Sakhi'],['care','📞','Find care']];
$('#nav').innerHTML=TABS.map(([i,e,n])=>`<button data-tab="${i}"><span>${e}</span>${n}</button>`).join('');
function go(t){$$('#nav button,.tab').forEach(x=>x.classList.remove('on'));$(`#nav [data-tab="${t}"]`).classList.add('on');$('#'+t).classList.add('on');scrollTo(0,0);draw()}
$$('#nav button').forEach(b=>b.onclick=()=>go(b.dataset.tab));$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$(`#nav [data-tab="dash"]`).classList.add('on');
function draw(){if($('#dash.on'))drawDash();if($('#body.on'))bodyDraw();if($('#cycle.on'))drawCycle();if($('#insights.on'))drawInsights()}
/* voice */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function listen(cb,btn){if(!SR)return alert('Voice input works in Chrome or Edge.');const r=new SR();r.lang='en-IN';r.onstart=()=>btn.textContent='● Listening…';r.onend=()=>btn.textContent=btn.dataset.l;r.onresult=e=>cb(e.results[0][0].transcript);r.start()}
const say=t=>{if('speechSynthesis' in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t.replace(/[*#_]/g,'')))}};
$('#micLog').dataset.l='🎤 Speak your log';$('#micChat').dataset.l='🎤';
/* tracker */
const F=[['mood','Mood','face',['😞','😕','😐','🙂','😄'],['Very low','Low','Okay','Good','Great']],['energy','Energy','face',['🪫','😴','😐','🔋','⚡'],['Drained','Tired','Okay','Good','Full']],['stress','Stress','face',['😌','🙂','😐','😟','😫'],['Calm','Slight','Medium','High','Very high']],['pain','Pain (0 = none, 10 = worst)','num',[...Array(11).keys()]],['sleep','Sleep (hours)','step',[0,14,.5]],['water','Water (cups)','step',[0,20,1]],['flow','Period flow','pick',['None','Spotting','Light','Medium','Heavy']]];
const SYM=['Cramps','Bloating','Headache','Fatigue','Acne','Back pain','Nausea','Anxiety','Low mood','Breast tenderness','Cravings','Hot flashes'];
const S={mood:3,energy:3,stress:3,pain:0,sleep:7,water:6,flow:'None'};
$('#fields').innerHTML=F.map(([k,l,t,o,lab])=>`<div class="fld" id="f-${k}" data-k="${k}"><label>${l}</label>`+(t=='face'?`<div class="rate">${o.map((e,i)=>`<button data-v="${i+1}"><span>${e}</span><small>${lab[i]}</small></button>`).join('')}</div>`:t=='step'?`<div class="step"><button data-d="-1">−</button><input type="number" min="${o[0]}" max="${o[1]}" step="${o[2]}"><button data-d="1">+</button></div>`:`<div class="rate">${o.map(v=>`<button data-v="${v}">${v}</button>`).join('')}</div>`)+'</div>').join('');
function setV(k,v){S[k]=v;const f=$('#f-'+k),i=f.querySelector('input');if(i)i.value=v;f.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v==String(v)))}
$('#fields').onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.closest('.fld').dataset.k;if(b.dataset.v!==undefined){const n=+b.dataset.v;setV(k,k=='flow'?b.dataset.v:n)}else{const[mn,mx,st]=F.find(x=>x[0]==k)[3];setV(k,Math.min(mx,Math.max(mn,+(+S[k]+b.dataset.d*st).toFixed(1))))}};
$('#fields').oninput=e=>{if(e.target.matches('input'))S[e.target.closest('.fld').dataset.k]=+e.target.value};
$('#chips').innerHTML=SYM.map(s=>`<span>${s}</span>`).join('');$('#chips').onclick=e=>e.target.matches('span')&&e.target.classList.toggle('on');
const t0=logs().find(x=>x.date===iso(new Date()));Object.keys(S).forEach(k=>setV(k,t0?.[k]??S[k]));
if(t0){$$('#chips span').forEach(c=>c.classList.toggle('on',t0.symptoms.includes(c.textContent)));$('#note').value=t0.note||''}
$('#saveLog').onclick=()=>{const e={...S,date:iso(new Date()),symptoms:$$('#chips .on').map(c=>c.textContent),note:$('#note').value};put('sakhi_logs',[...logs().filter(x=>x.date!==e.date),e]);toast('Saved ✓');go('dash')};
const VK={mood:'mood',energy:'energy',stress:'stress',pain:'pain',sleep:'sleep|slept',water:'water'};
$('#micLog').onclick=e=>listen(t=>{const s=t.toLowerCase();$('#heard').textContent='Heard: "'+t+'"';
 Object.entries(VK).forEach(([k,p])=>{const m=s.match(new RegExp('(?:'+p+')[^0-9]{0,12}(\\d+(?:\\.\\d)?)'));if(m){let v=+m[1];if(['mood','energy','stress'].includes(k))v=Math.min(5,Math.max(1,v));if(k=='pain')v=Math.min(10,v);setV(k,v)}});
 $$('#chips span').forEach(c=>{if(s.includes(c.textContent.toLowerCase()))c.classList.add('on')})},e.target);
/* dashboard */
Chart.defaults.font.family='Nunito';Chart.defaults.color='#8d5a70';
const CH={},mk=(id,c)=>{CH[id]?.destroy();CH[id]=new Chart($('#'+id),c)},PK=['#e91e75','#ff80ab','#b388eb','#ffb300'];
function streak(L){const d=new Set(L.map(x=>x.date));let n=0,c=new Date();if(!d.has(iso(c)))c.setDate(c.getDate()-1);while(d.has(iso(c))){n++;c.setDate(c.getDate()-1)}return n}
function drawDash(){
 const L=logs(),l=L.slice(-14),t=L[L.length-1],h=new Date().getHours(),A=k=>l.length?l.reduce((a,x)=>a+x[k],0)/l.length:0;
 $('#greet').textContent=(h<12?'Good morning':h<18?'Good afternoon':'Good evening')+' 🌸';
 const sc=t?Math.round((t.mood/5+t.energy/5+(6-t.stress)/5+(10-t.pain)/10+Math.min(t.sleep/8,1))/5*100):'–';
 $('#score').textContent=sc;$('#ring').style.setProperty('--p',sc==='–'?0:sc);
 $('#insight').textContent=t?`Your latest wellness score is ${sc} out of 100. Keep logging to see what affects it.`:'Log how you feel today to see your trends and insights here.';
 const cnt={};l.forEach(x=>x.symptoms.forEach(s=>cnt[s]=(cnt[s]||0)+1));const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
 $('#stats').innerHTML=[['🔥',streak(L),'day streak'],['😴',A('sleep').toFixed(1),'avg sleep (hrs)'],['💧',A('water').toFixed(1),'avg water (cups)'],['🩺',top[0]?.[0]||'–','top symptom']].map(([e,v,n])=>`<div class="stat"><span>${e}</span><b>${v}</b><small>${n}</small></div>`).join('');
 const ins=[];if(l.length>=3){if(A('sleep')<6.5)ins.push(`😴 You average ${A('sleep').toFixed(1)} hours of sleep. Aim for 7–9.`);if(A('stress')>3.5)ins.push('😟 Stress has been high. Try the breathing tool on the Mind page.');if(A('water')<6)ins.push('💧 Water intake is low. Keep a bottle nearby.');if(A('mood')>=4)ins.push('🌟 Your mood has been good lately.');if(top[0])ins.push(`🩺 Most frequent symptom: ${top[0][0]}. Check the Body map to see what it relates to.`)}
 $('#ins').innerHTML=(ins.length?ins:['Log for 3 days to unlock personal insights.']).map(i=>`<li>${i}</li>`).join('');
 const lab=l.map(x=>x.date.slice(5)),ds=(k,i)=>({label:k,data:l.map(x=>x[k]),borderColor:PK[i],backgroundColor:PK[i],tension:.4});
 mk('c1',{type:'line',data:{labels:lab,datasets:['mood','energy','stress'].map(ds)},options:{scales:{y:{min:0,max:5}}}});
 mk('c4',{data:{labels:lab,datasets:[{type:'bar',label:'sleep hrs',data:l.map(x=>x.sleep),backgroundColor:'#ffb3cf',borderRadius:8},{type:'line',label:'water cups',data:l.map(x=>x.water),borderColor:PK[2],tension:.4}]}});
 mk('c2',{type:'bar',data:{labels:top.map(x=>x[0]),datasets:[{label:'days',data:top.map(x=>x[1]),backgroundColor:PK[0],borderRadius:8}]},options:{indexAxis:'y'}});
}
/* mind */
const QS=['Little interest or pleasure in doing things','Feeling down, low or hopeless','Feeling nervous, anxious or on edge','Not being able to stop or control worrying'],QO=['Not at all','Several days','More than half the days','Nearly every day'],Q=[-1,-1,-1,-1];
$('#qs').innerHTML=QS.map((q,i)=>`<div class="fld" data-i="${i}"><label>${q}</label><div class="rate">${QO.map((o,j)=>`<button data-v="${j}"><small>${o}</small></button>`).join('')}</div></div>`).join('');
$('#qs').onclick=e=>{const b=e.target.closest('button');if(!b)return;const f=b.closest('.fld');Q[f.dataset.i]=+b.dataset.v;f.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))};
$('#qsave').onclick=()=>{if(Q.includes(-1))return toast('Please answer all 4 questions');const d=Q[0]+Q[1],a=Q[2]+Q[3];put('sakhi_mind',[...J('sakhi_mind',[]),{date:iso(new Date()),d,a}]);
 $('#qres').innerHTML=`<b>Low mood ${d}/6 · Anxiety ${a}/6</b><br>`+((d>=3||a>=3)?'A score of 3 or more suggests it is worth talking to a doctor or counsellor. Tele-MANAS (free): <b>14416</b>. If you feel unsafe, call <b>112</b>.':'Your scores are in a comfortable range. Keep up sleep, movement and talking to people you trust.')+'<br><small class="muted">A screening check, not a diagnosis.</small>'};
