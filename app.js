const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY='sakhi_logs',logs=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}};
const SL=[['mood','Mood'],['energy','Energy'],['stress','Stress'],['sleep','Sleep hrs'],['pain','Pain'],['water','Water cups']];
const SYM=['Cramps','Bloating','Headache','Fatigue','Acne','Back pain','Nausea','Anxiety','Low mood','Cravings'];
const md=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/^#{1,3} (.*)$/gm,'<h3>$1</h3>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^[-*] (.*)$/gm,'<li>$1</li>').replace(/<\/li>\n/g,'</li>').replace(/(<li>.*?<\/li>)+/g,m=>'<ul>'+m+'</ul>').replace(/\n/g,'<br>');
async function ai(messages,system,max){
  const r=await fetch('/api/claude',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,system,max_tokens:max})});
  const d=await r.json();if(!r.ok)throw new Error(d.error?.message||d.error||'Request failed');
  return d.content.map(c=>c.text||'').join('');
}
const SYS="You are Sakhi, a warm, plain-spoken women's health companion for users in India. Give clear, short, practical information. You are not a doctor: never diagnose, suggest seeing a clinician for anything serious, and mention emergency number 112 for urgent danger.";
/* tabs */
$$('nav button').forEach(b=>b.onclick=()=>{$$('nav button,.tab').forEach(x=>x.classList.remove('on'));b.classList.add('on');$('#'+b.dataset.tab).classList.add('on');draw()});
/* tracker UI */
$('#sliders').innerHTML=SL.map(([k,l])=>`<label>${l}<input type="range" id="${k}" min="0" max="${k=='sleep'?12:k=='water'?12:10}" value="5"><output>5</output></label>`).join('');
$$('#sliders input').forEach(i=>i.oninput=()=>i.nextElementSibling.textContent=i.value);
$('#chips').innerHTML=SYM.map(s=>`<span>${s}</span>`).join('');
$$('#chips span').forEach(c=>c.onclick=()=>c.classList.toggle('on'));
$('#saveLog').onclick=()=>{
  const e={date:new Date().toISOString().slice(0,10),phase:$('#phase').value,note:$('#note').value,symptoms:$$('#chips .on').map(c=>c.textContent)};
  SL.forEach(([k])=>e[k]=+$('#'+k).value);
  const l=logs().filter(x=>x.date!==e.date);l.push(e);localStorage.setItem(KEY,JSON.stringify(l));
  $('#heard').textContent='Saved ✓';$('#note').value='';draw();
};
$('#breathe').onclick=()=>$('#bubble').hidden=!$('#bubble').hidden;
/* voice */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
function listen(cb,btn){
  if(!SR)return alert('Voice input works in Chrome or Edge.');
  const r=new SR();r.lang='en-IN';r.onstart=()=>btn.textContent='● Listening…';r.onend=()=>btn.textContent=btn.dataset.l;
  r.onresult=e=>cb(e.results[0][0].transcript);r.start();
}
$('#micLog').dataset.l='🎤 Speak your log';$('#micChat').dataset.l='🎤';
$('#micLog').onclick=e=>listen(t=>{
  $('#heard').textContent='Heard: "'+t+'"';const s=t.toLowerCase();
  SL.forEach(([k])=>{const m=s.match(new RegExp(k+'[^0-9]{0,12}(\\d+)'));if(m){const i=$('#'+k);i.value=m[1];i.oninput()}});
  $$('#chips span').forEach(c=>{if(s.includes(c.textContent.toLowerCase()))c.classList.add('on')});
},e.target);
const say=t=>{if('speechSynthesis' in window){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t.replace(/[*#_]/g,'')))}};
/* dashboard */
let charts={};
function mk(id,cfg){charts[id]?.destroy();charts[id]=new Chart($('#'+id),cfg)}
const P=['#e91e75','#ff7eb3','#f8a5c2','#b0124f','#fdc7da'];
function draw(){
  const l=logs().slice(-14);if(!window.Chart)return;
  const h=new Date().getHours();$('#greet').textContent=(h<12?'Good morning':h<18?'Good afternoon':'Good evening');
  if(l.length){
    const t=l[l.length-1],sc=Math.round((t.mood+t.energy+(10-t.stress)+(10-t.pain)+Math.min(t.sleep/8*10,10))/5*10);
    $('#score').textContent=sc;
    const avg=k=>l.reduce((a,x)=>a+x[k],0)/l.length;
    $('#insight').textContent=`Your 14-day average sleep is ${avg('sleep').toFixed(1)} hrs and stress is ${avg('stress').toFixed(1)}/10. `+(avg('stress')>6?'Stress is running high: try the breathing exercise.':'You are doing steadily. Keep it up!');
  }
  const lab=l.map(x=>x.date.slice(5));
  mk('c1',{type:'line',data:{labels:lab,datasets:['mood','energy','stress'].map((k,i)=>({label:k,data:l.map(x=>x[k]),borderColor:P[i],backgroundColor:P[i],tension:.4}))}});
  const cnt={};l.forEach(x=>x.symptoms.forEach(s=>cnt[s]=(cnt[s]||0)+1));
  mk('c2',{type:'bar',data:{labels:Object.keys(cnt),datasets:[{label:'days',data:Object.values(cnt),backgroundColor:P[0],borderRadius:8}]}});
  const ph={};logs().forEach(x=>{(ph[x.phase]??=[]).push(x.mood)});
  mk('c3',{type:'bar',data:{labels:Object.keys(ph),datasets:[{label:'avg mood',data:Object.values(ph).map(a=>a.reduce((s,v)=>s+v,0)/a.length),backgroundColor:P[1],borderRadius:8}]},options:{scales:{y:{max:10}}}});
  mk('c4',{type:'line',data:{labels:lab,datasets:[{label:'sleep hrs',data:l.map(x=>x.sleep),borderColor:P[0],fill:true,backgroundColor:'#e91e7530',tension:.4},{label:'water cups',data:l.map(x=>x.water),borderColor:P[2],tension:.4}]}});
  mk('c5',{type:'doughnut',data:{labels:['Period (1-5)','Follicular (6-13)','Ovulation (14-16)','Luteal (17-28)'],datasets:[{data:[5,8,3,12],backgroundColor:P}]}});
}
const TOPICS={'Periods':'A cycle averages 21–35 days. Cramps are common, but pain that stops daily life is worth a doctor visit.','PCOS':'Irregular periods, acne and excess hair growth can be signs. A doctor confirms it with history, blood tests and ultrasound. Lifestyle changes help many people.','Anaemia':'Tiredness, dizziness and pale skin can signal low iron. A simple blood test (haemoglobin) checks it.','Thyroid':'Weight change, hair fall and irregular periods can be linked to thyroid. TSH blood test checks it.','Mental health':'Feeling low or anxious for 2+ weeks is not weakness. Talking to someone early helps. Tele-MANAS: 14416.'};
$('#topics').innerHTML='<h3>Quick guides</h3>'+Object.entries(TOPICS).map(([k,v])=>`<details><summary>${k}</summary><p>${v}</p></details>`).join('');
/* report */
let rep='';
$('#analyze').onclick=async()=>{
  const f=$('#file').files[0];if(!f)return $('#out').textContent='Choose a PDF or image first.';
  $('#out').textContent='Reading your report…';
  const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(',')[1]);fr.readAsDataURL(f)});
  const isPdf=f.type==='application/pdf',blk=isPdf?{type:'document',source:{type:'base64',media_type:f.type,data:b64}}:{type:'image',source:{type:'base64',media_type:f.type,data:b64}};
  try{
    rep=await ai([{role:'user',content:[blk,{type:'text',text:'Create a consolidated report in simple language with these headings: Summary, Key values (value, normal range, status), Out-of-range findings explained, Lifestyle notes, Questions to ask my doctor. Do not diagnose.'}]}],SYS,1800);
    $('#out').innerHTML=md(rep);$('#print').hidden=$('#readOut').hidden=false;
  }catch(e){$('#out').textContent='Could not analyse: '+e.message}
};
$('#print').onclick=()=>print();$('#readOut').onclick=()=>say(rep);
/* chat */
const hist=[];
async function send(){
  const q=$('#q').value.trim();if(!q)return;$('#q').value='';
  $('#msgs').insertAdjacentHTML('beforeend',`<div class="me"></div>`);$('#msgs').lastChild.textContent=q;
  hist.push({role:'user',content:q});
  const b=document.createElement('div');b.className='bot';b.textContent='…';$('#msgs').append(b);
  try{const a=await ai(hist.slice(-10),SYS+' Context from user logs: '+JSON.stringify(logs().slice(-5)),700);hist.push({role:'assistant',content:a});b.innerHTML=md(a);if($('#speakOn').checked)say(a)}
  catch(e){b.textContent='Sorry, something went wrong: '+e.message}
  $('#msgs').scrollTop=1e6;
}
$('#send').onclick=send;$('#q').onkeydown=e=>e.key==='Enter'&&send();
$('#micChat').onclick=e=>listen(t=>{$('#q').value=t;send()},e.target);
if(document.readyState!=='loading')draw();addEventListener('load',draw);
