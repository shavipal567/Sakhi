/* report: runs fully in the browser (pdf.js + Tesseract OCR) */
const LAB=[
['Haemoglobin','(?<!glycated |glycosylated )h(a?)emoglobin|\\bhb\\b(?!a)',12,15.5,'g/dL','Low may point to anaemia, often from low iron.'],
['HbA1c','hba1c|a1c',4,5.6,'%','Above 5.6 can mean raised blood sugar over 3 months.'],
['Fasting glucose','fasting (blood )?(glucose|sugar)|\\bfbs\\b',70,99,'mg/dL','High values need a doctor review for blood sugar.'],
['TSH','\\btsh\\b|thyroid stimulating',0.4,4.0,'mIU/L','Out of range can link to thyroid issues that affect periods and weight.'],
['Vitamin D','vitamin d|25.?oh',30,100,'ng/mL','Low is very common and usually treated with supplements your doctor advises.'],
['Vitamin B12','b12|cobalamin',200,900,'pg/mL','Low can cause tiredness and tingling.'],
['Ferritin','ferritin',15,150,'ng/mL','Low means low iron stores, even if haemoglobin looks normal.'],
['Total cholesterol','total cholesterol|cholesterol, total',0,199,'mg/dL','High raises heart risk over time.'],
['LDL','\\bldl\\b',0,99,'mg/dL','High is the "bad" cholesterol.'],
['HDL','\\bhdl\\b',50,200,'mg/dL','Low is less protective for the heart.'],
['Triglycerides','triglycerides',0,149,'mg/dL','High is linked to diet, PCOS and blood sugar.'],
['Creatinine','creatinine',0.5,1.1,'mg/dL','Out of range may need a kidney check.']];
const esc=t=>t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
let rep='';
async function extract(f){
  if(f.type==='application/pdf'){
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;let t='';
    for(let i=1;i<=pdf.numPages;i++){const p=await(await pdf.getPage(i)).getTextContent();t+=p.items.map(x=>x.str).join(' ')+'\n'}
    if(t.trim().length>20)return t;
    throw new Error('This PDF looks scanned. Upload a clear photo (JPG/PNG) of the report instead.');
  }
  return (await Tesseract.recognize(f,'eng')).data.text;
}
$('#analyze').onclick=async()=>{
  const f=$('#file').files[0];if(!f)return $('#out').textContent='Choose a PDF or image first.';
  $('#out').textContent='Reading your report… (images can take up to a minute)';
  try{
    const text=await extract(f),rows=[],bad=[];
    LAB.forEach(([n,p,lo,hi,u,why])=>{
      const m=text.match(new RegExp('(?:'+p+')[^0-9\\n]{0,30}([0-9]+\\.?[0-9]*)','i'));if(!m)return;
      const v=parseFloat(m[m.length-1]),st=v<lo?'Low':v>hi?'High':'Normal';
      rows.push(`<tr><td>${n}</td><td>${v} ${u}</td><td>${lo}–${hi}</td><td><div class="g"><i style="left:${Math.max(2,Math.min(98,25+(v-lo)/(hi-lo)*50))}%"></i></div></td><td class="${st}">${st}</td></tr>`);
      if(st!=='Normal')flag(n),bad.push(`<li><b>${n} is ${st.toLowerCase()}.</b> ${why}</li>`);
    });
    if(!rows.length){$('#out').innerHTML='<p>I could not find common test values. Try a clearer, straight photo.</p>';}
    else $('#out').innerHTML=`<h3>Summary</h3><p>Found ${rows.length} values: ${rows.length-bad.length} normal, ${bad.length} to discuss with your doctor.</p>
    <table><tr><th>Test</th><th>Your value</th><th>Typical range</th><th>Gauge</th><th>Status</th></tr>${rows.join('')}</table>
    ${bad.length?'<h3>What stands out</h3><ul>'+bad.join('')+'</ul>':''}
    <h3>Questions to ask your doctor</h3><ul><li>Which of these results matter most for me?</li><li>Do I need a repeat test or more tests?</li><li>Could my symptoms be linked to these values?</li><li>What diet or lifestyle changes should I make?</li></ul>
    <p class="muted">Ranges are general adult female guides. Labs differ, so follow the range printed on your report.</p>`;
    rep=$('#out').innerText;toast('Report ready. Affected organs now glow on the Body map.');$('#print').hidden=$('#readOut').hidden=false;
  }catch(e){$('#out').textContent=e.message}
};
$('#print').onclick=()=>print();$('#readOut').onclick=()=>say(rep);
/* chat: built-in knowledge assistant (no server needed) */
const KB=[
[/hello|hi\b|hey/,'Hi! I can help with periods, PCOS, cramps, sleep, stress, iron, thyroid and more. What would you like to know?'],
[/cramp|period pain|dysmenorr/,'Mild cramps are common. Heat, light walking, hydration and rest help. See a doctor if pain stops daily life, gets worse over time, or comes with very heavy bleeding.'],
[/irregular|missed|late period|delay/,'Cycles vary, and stress, weight changes, PCOS and thyroid can all shift them. If you miss 3 periods in a row or cycles are often shorter than 21 or longer than 35 days, see a gynaecologist. If pregnancy is possible, take a test.'],
[/heavy|bleeding|clot/,'Soaking a pad or tampon every hour, large clots, or bleeding over 7 days needs a doctor visit. It can cause anaemia.'],
[/pcos|pcod|cyst/,'PCOS often shows as irregular periods, acne and excess hair growth. A doctor confirms it with history, blood tests and ultrasound. Regular exercise, balanced meals and good sleep help many people.'],
[/anaemi|anemi|iron|haemoglobin|hemoglobin/,'Tiredness, dizziness and pale skin can signal low iron. Iron-rich foods (lentils, spinach, jaggery, meat) with vitamin C help. Get a haemoglobin and ferritin test before taking supplements.'],
[/thyroid|tsh/,'Thyroid problems can cause weight change, hair fall, tiredness and irregular periods. A TSH blood test checks it.'],
[/sleep|insomnia/,'Aim for 7–9 hours. Keep fixed sleep and wake times, avoid screens and caffeine late in the day, and keep the room dark and cool.'],
[/stress|anxi|panic|worr/,'Try slow breathing (the exercise on the Track tab), a short walk, and talking to someone you trust. If worry lasts 2+ weeks, talk to a counsellor. Tele-MANAS is free: 14416.'],
[/sad|depress|low mood|hopeless|cry/,'I am sorry you feel this way. Low mood is common and treatable. Please talk to someone you trust or call Tele-MANAS at 14416. If you ever feel unsafe, call 112.'],
[/pregnan|ovulat|fertil/,'Ovulation usually happens about 14 days before your next period. Folic acid before and during early pregnancy is recommended. Talk to a gynaecologist for personal guidance.'],
[/menopaus|hot flash/,'Menopause usually happens between 45 and 55. Hot flashes, sleep problems and mood changes are common. Doctors can suggest treatments that help.'],
[/water|hydrat/,'About 8–10 cups a day is a good target. More if it is hot or you exercise.'],
[/emergency|suicid|self.?harm|abuse/,'Please reach out now: call 112 for emergencies, 181 for the women helpline, or 14416 for mental health support. You deserve help and support.']];
function reply(q){
  const s=q.toLowerCase();
  if(/how am i|my (week|trend|log)|summary/.test(s)){
    const l=logs().slice(-7);if(!l.length)return 'You have no logs yet. Add one on the Track tab and I can summarise your week.';
    const a=k=>(l.reduce((x,y)=>x+y[k],0)/l.length).toFixed(1);
    return `Over your last ${l.length} logs: mood ${a('mood')}/5, energy ${a('energy')}/5, stress ${a('stress')}/5, sleep ${a('sleep')} hrs, water ${a('water')} cups.`;
  }
  const h=KB.find(([r])=>r.test(s));
  return h?h[1]:'I may not know that one yet. Try asking about periods, cramps, PCOS, anaemia, thyroid, sleep, stress, pregnancy or menopause, or say "how am I doing". For personal medical concerns, please see a doctor.';
}
function send(){
  const q=$('#q').value.trim();if(!q)return;$('#q').value='';
  const m=document.createElement('div');m.className='me';m.textContent=q;$('#msgs').append(m);
  const a=reply(q),b=document.createElement('div');b.className='bot';b.textContent=a;$('#msgs').append(b);
  if($('#speakOn').checked)say(a);$('#msgs').scrollTop=1e6;
}
$('#send').onclick=send;$('#q').onkeydown=e=>e.key==='Enter'&&send();
$('#micChat').onclick=e=>listen(t=>{$('#q').value=t;send()},e.target);
draw();
