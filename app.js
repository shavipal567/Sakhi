(() => {
"use strict";
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const STORE = "sakhi2_v1";
const blank = {logs:[],mental:[],periods:[],reports:[],settings:{name:"",language:"en-IN",apiUrl:"/api/assistant"}};
let state = load(), charts = {}, currentMonth = new Date(), selectedDate = new Date().toISOString().slice(0,10), reportText="", reportName="", selectedRatings={}, selectedSymptoms=new Set(), selectedMentalTags=new Set(), selectedSystem="reproductive", selectedOrgan="", breathTimer=null, recognition=null;
function load(){
  try{
    const stored=JSON.parse(localStorage.getItem(STORE)||"{}");
    const merged={...blank,...stored,settings:{...blank.settings,...(stored.settings||{})}};
    if(merged.settings.apiUrl==="http://localhost:3000/api/assistant") merged.settings.apiUrl="/api/assistant";
    return merged;
  }catch{return structuredClone(blank)}
}
function save(){localStorage.setItem(STORE,JSON.stringify(state))}
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function dateLabel(d){return new Date(d+"T12:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})}
function nav(view){$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));$$(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+view));$("#pageTitle").textContent=({dashboard:"Your overview",physical:"Physical health",mental:"Mental wellness",cycle:"Cycle calendar",anatomy:"Anatomy explorer",reports:"Medical report studio",analytics:"Your health analytics",assistant:"Ask Sakhi",library:"Women's health library",settings:"Settings & privacy"})[view]||"Sakhi";$("#sidebar").classList.remove("open");renderAll();window.scrollTo({top:0,behavior:"smooth"})}
$("#navigation").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)nav(b.dataset.view)});
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b)nav(b.dataset.go)});
$("#menuToggle").onclick=()=>{const open=$("#sidebar").classList.toggle("open");$("#menuToggle").setAttribute("aria-expanded",String(open));};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#sidebar").classList.contains("open")){$("#sidebar").classList.remove("open");$("#menuToggle").setAttribute("aria-expanded","false");}});
$("#todayLabel").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"}).toUpperCase();
$("#snapshotDate").textContent=new Date().toLocaleDateString(undefined,{day:"numeric",month:"long"});
$("#greeting").textContent=`${state.settings.name?`Hello, ${state.settings.name}`:"Hello, welcome back."}`;
const ratingDefs=[
 {key:"pain",label:"Pain / discomfort",max:10,unit:"/10",opts:["None","Mild","Moderate","Severe"]},
 {key:"energy",label:"Energy",max:10,unit:"/10",opts:["Very low","Low","Okay","Good","High"]},
 {key:"fatigue",label:"Fatigue",max:10,unit:"/10",opts:["None","Mild","Moderate","High"]},
 {key:"bloating",label:"Bloating",max:10,unit:"/10",opts:["None","Mild","Moderate","High"]},
 {key:"headache",label:"Headache",max:10,unit:"/10",opts:["None","Mild","Moderate","Severe"]},
 {key:"bleedingPain",label:"Period cramps",max:10,unit:"/10",opts:["None","Mild","Moderate","Severe"]}
];
const mentalDefs=[
 {key:"mood",label:"Overall mood",opts:["Very low","Low","Neutral","Good","Very good"]},
 {key:"stress",label:"Stress level",opts:["Very calm","Low","Moderate","High","Overwhelming"]},
 {key:"anxiety",label:"Anxiety / worry",opts:["None","Mild","Moderate","High","Very high"]},
 {key:"motivation",label:"Motivation",opts:["Very low","Low","Neutral","Good","High"]}
];
function ratingCard(d,container){const n=d.max||4;return `<div class="rating-control"><label>${d.label}</label><div class="rating-options">${d.opts.map((o,i)=>`<button type="button" data-rating="${d.key}" data-value="${i+1}" title="${o}">${o}</button>`).join("")}</div><div class="rating-manual"><span>Or enter ${d.max?`0–${d.max}`:"1–5"}:</span><input type="number" min="0" max="${d.max||5}" step="1" data-manual="${d.key}" placeholder="—"><span>${d.unit||"/5"}</span></div></div>`}
$("#physicalRatings").innerHTML=ratingDefs.map(d=>ratingCard(d)).join("");
$("#mentalRatings").innerHTML=mentalDefs.map(d=>ratingCard(d)).join("");
document.addEventListener("click",e=>{const b=e.target.closest("[data-rating]");if(!b)return;const k=b.dataset.rating;selectedRatings[k]=+b.dataset.value;$$(`[data-rating="${k}"]`).forEach(x=>x.classList.toggle("selected",x===b));const inp=$(`[data-manual="${k}"]`);if(inp)inp.value="";});
document.addEventListener("input",e=>{if(e.target.matches("[data-manual]")){const k=e.target.dataset.manual;selectedRatings[k]=e.target.value===""?null:+e.target.value;$$(`[data-rating="${k}"]`).forEach(x=>x.classList.remove("selected"));}});
function chips(el,items,set){$(el).innerHTML=items.map(x=>`<button type="button" class="chip ${set.has(x)?"selected":""}" data-chip="${esc(x)}">${esc(x)}</button>`).join("");$(el).onclick=e=>{const b=e.target.closest("[data-chip]");if(!b)return;const v=b.dataset.chip;set.has(v)?set.delete(v):set.add(v);b.classList.toggle("selected")}}
const physicalSym=["Cramps","Bloating","Headache","Back pain","Breast tenderness","Acne","Nausea","Fatigue","Dizziness","Constipation","Diarrhoea","Pelvic discomfort","Hot flushes","Unusual discharge","Sleep changes"];
const mentalTags=["Feeling anxious","Feeling low","Irritable","Overwhelmed","Lonely","Calm","Hopeful","Motivated","Difficulty concentrating","Work / study pressure","Relationship stress"];
chips("#physicalSymptoms",physicalSym,selectedSymptoms);chips("#mentalTags",mentalTags,selectedMentalTags);
$("#addPhysicalSymptom").onclick=()=>{const v=$("#customPhysicalSymptom").value.trim();if(!v)return;selectedSymptoms.add(v);const all=[...new Set([...physicalSym,...selectedSymptoms])];chips("#physicalSymptoms",all,selectedSymptoms);$("#customPhysicalSymptom").value=""};
$("#physicalForm").onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),ratings={...selectedRatings};ratingDefs.forEach(d=>{const i=$(`[data-manual="${d.key}"]`);if(i&&i.value!=="")ratings[d.key]=+i.value});const record={date:new Date().toISOString().slice(0,10),ratings,symptoms:[...selectedSymptoms],sleep:num(fd.get("sleep")),water:num(fd.get("water")),activity:fd.get("activity"),appetite:fd.get("appetite"),flow:fd.get("flow"),discharge:fd.get("discharge"),notes:fd.get("notes")};state.logs=state.logs.filter(x=>x.date!==record.date);state.logs.push(record);state.logs.sort((a,b)=>a.date.localeCompare(b.date));save();$("#physicalSaved").textContent="Saved on this device ✓";e.target.reset();selectedRatings={};selectedSymptoms.clear();chips("#physicalSymptoms",physicalSym,selectedSymptoms);$$("[data-rating]").forEach(x=>x.classList.remove("selected"));renderAll();toast("Physical check-in saved")};
function num(v){return v===""||v==null?null:Number(v)}
$("#mentalForm").onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),ratings={...selectedRatings};mentalDefs.forEach(d=>{const i=$(`[data-manual="${d.key}"]`);if(i&&i.value!=="")ratings[d.key]=+i.value});const r={date:new Date().toISOString().slice(0,10),ratings,tags:[...selectedMentalTags],journal:fd.get("journal"),support:fd.get("support")};state.mental=state.mental.filter(x=>x.date!==r.date);state.mental.push(r);state.mental.sort((a,b)=>a.date.localeCompare(b.date));save();e.target.reset();selectedRatings={};selectedMentalTags.clear();chips("#mentalTags",mentalTags,selectedMentalTags);$$("[data-rating]").forEach(x=>x.classList.remove("selected"));$("#mentalSaved").textContent="Saved privately in this browser ✓";renderAll();toast("Mental check-in saved")};
function drawChart(id,type,labels,datasets,opts={}){const el=$("#"+id);if(!el||!window.Chart)return;if(charts[id])charts[id].destroy();charts[id]=new Chart(el,{type,data:{labels,datasets:datasets.map((d,i)=>({borderColor:["#9b5475","#d88cac","#7e9f8d","#d6a17b"][i%4],backgroundColor:type==="bar"?["#dca8bf","#c9d9cf","#e8c8d6"][i%3]:"#dca8bf22",borderWidth:2,tension:.35,fill:type==="line"&&i===0,borderRadius:6,...d}))},options:{responsive:true,maintainAspectRatio:true,plugins:{legend:{labels:{boxWidth:9,font:{size:10},usePointStyle:true}}},scales:type==="doughnut"?{}:{x:{grid:{display:false},ticks:{font:{size:9}}},y:{beginAtZero:true,grid:{color:"#f2eaee"},ticks:{font:{size:9}}}},...opts}})}
function renderDashboard(){const logs=state.logs.slice(-14),last=state.logs.at(-1);const show=(id,val,cap,bar,max=10)=>{const n=$("#"+id);if(n)n.textContent=val??"—";if(cap)$(cap).textContent=val==null?"Add today's check-in":"Latest saved entry";if(bar)$(bar).style.width=val==null?"0%":`${Math.min(100,Math.max(0,val/max*100))}%`};show("dashMood",last?.ratings?.mood??"—","#moodCaption","#moodBar",5);show("dashEnergy",last?.ratings?.energy??"—","#energyCaption","#energyBar",10);show("dashSleep",last?.sleep!=null?`${last.sleep}h`:"—",null,"#sleepBar",10);const p=state.periods.slice().sort((a,b)=>a.start.localeCompare(b.start)).at(-1);let day="—";if(p){day=`Day ${Math.floor((Date.now()-new Date(p.start+"T12:00:00"))/86400000)+1}`;$("#cycleCaption").textContent="Since last logged period"}$("#dashCycle").textContent=day;const avg=logs.map(x=>x.ratings?.mood).filter(x=>x!=null);$("#moodCaption").textContent=avg.length?`${avg.length} recent mood rating(s)`:"Add today's check-in";drawChart("overviewChart","line",logs.map(x=>x.date.slice(5)),[{label:"Mood (1–5)",data:logs.map(x=>x.ratings?.mood??null)},{label:"Energy (1–10)",data:logs.map(x=>x.ratings?.energy??null)},{label:"Stress (1–5)",data:state.mental.slice(-14).map(x=>x.ratings?.stress??null)}]);const counts={};logs.forEach(x=>x.symptoms.forEach(s=>counts[s]=(counts[s]||0)+1));drawChart("symptomChart","bar",Object.keys(counts),[{label:"Logged days",data:Object.values(counts)}],{indexAxis:"y",plugins:{legend:{display:false}}})}
function renderPhysicalHistory(){$("#physicalHistory").innerHTML=state.logs.slice().reverse().slice(0,8).map(x=>`<div class="history-item"><span><b>${dateLabel(x.date)}</b><br>${esc(x.symptoms.join(", ")||"No symptoms selected")}</span><span>${x.sleep??"—"}h sleep · ${x.water??"—"} glasses</span></div>`).join("")||'<p class="muted">No physical logs yet. Your saved entries will appear here.</p>'}
function renderMental(){const m=state.mental.slice(-14);drawChart("mentalChart","line",m.map(x=>x.date.slice(5)),[{label:"Mood (1–5)",data:m.map(x=>x.ratings?.mood??null)},{label:"Stress (1–5)",data:m.map(x=>x.ratings?.stress??null)}])}
$("#breathStart").onclick=()=>{if(breathTimer){clearInterval(breathTimer);breathTimer=null;$("#breathCircle").classList.remove("breathing");$("#breathText").textContent="Ready?";$("#breathStart").textContent="Start breathing";$("#breathHint").textContent="A gentle 1-minute reset";return}let n=0;const steps=["Breathe in gently","Breathe out slowly"];$("#breathStart").textContent="Stop";$("#breathCircle").classList.add("breathing");breathTimer=setInterval(()=>{n++;$("#breathText").textContent=steps[n%2];$("#breathHint").textContent=`${Math.max(0,60-n*4)} seconds · go at your own pace`;if(n>=15){clearInterval(breathTimer);breathTimer=null;$("#breathCircle").classList.remove("breathing");$("#breathText").textContent="Well done";$("#breathStart").textContent="Start again";$("#breathHint").textContent="Take a moment before returning."}},4000)};
$("#periodForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),p={start:f.get("start"),end:f.get("end"),flow:f.get("flow")};if(p.end&&p.end<p.start)return toast("End date must be after start date");state.periods=state.periods.filter(x=>x.start!==p.start);state.periods.push(p);state.periods.sort((a,b)=>a.start.localeCompare(b.start));save();e.target.reset();renderCalendar();toast("Period dates saved")};
function renderCalendar(){const y=currentMonth.getFullYear(),m=currentMonth.getMonth();$("#calendarMonth").textContent=currentMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});const first=(new Date(y,m,1).getDay()+6)%7,total=new Date(y,m+1,0).getDate();let html="";for(let i=0;i<first;i++)html+='<span></span>';for(let d=1;d<=total;d++){const ds=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`,isPeriod=state.periods.some(p=>ds>=p.start&&(!p.end||ds<=p.end)),today=ds===new Date().toISOString().slice(0,10);html+=`<button class="day ${isPeriod?"period":""} ${selectedDate===ds?"selected":""} ${today?"today":""}" data-date="${ds}">${d}</button>`}$("#calendarDays").innerHTML=html;$("#calendarDays").onclick=e=>{const b=e.target.closest("[data-date]");if(!b)return;selectedDate=b.dataset.date;renderCalendar()};const starts=state.periods.map(p=>new Date(p.start+"T12:00:00"));const diffs=starts.slice(1).map((d,i)=>Math.round((d-starts[i])/86400000));$("#avgCycle").textContent=diffs.length?`${Math.round(diffs.reduce((a,b)=>a+b,0)/diffs.length)} days`:"Not enough data";$("#lastPeriod").textContent=state.periods.length?dateLabel(state.periods.at(-1).start):"Not recorded";$("#periodHistory").innerHTML=state.periods.slice().reverse().map(p=>`<div class="history-item"><b>${dateLabel(p.start)}</b><span>${p.end?`Until ${dateLabel(p.end)}`:"End date not added"} · ${esc(p.flow)}</span></div>`).join("")||'<p class="muted">No periods recorded yet.</p>'}
$("#prevMonth").onclick=()=>{currentMonth.setMonth(currentMonth.getMonth()-1);renderCalendar()};$("#nextMonth").onclick=()=>{currentMonth.setMonth(currentMonth.getMonth()+1);renderCalendar()};
const anatomy={
reproductive:{title:"Female reproductive system",organs:[
["Ovaries","The ovaries are paired organs that contain follicles and release eggs during ovulation. They also produce hormones, including oestrogen and progesterone.","Related topics: ovarian cysts, ovulation, ovarian function."],
["Fallopian tubes","These tubes connect the region near each ovary to the uterus. Fertilisation commonly occurs in a fallopian tube.","Related topics: ectopic pregnancy, tubal health."],
["Uterus","The uterus is a muscular organ. Its lining changes during the menstrual cycle and can support pregnancy.","Related topics: fibroids, adenomyosis, endometriosis."],
["Endometrium","The endometrium is the inner lining of the uterus. It thickens and sheds in response to hormonal changes.","Related topics: menstruation, endometrial conditions."],
["Cervix","The cervix is the lower, narrow part of the uterus that opens into the vagina.","Related topics: cervical screening, HPV, cervical health."],
["Vagina","The vagina is an elastic muscular canal connecting the cervix to the outside of the body.","Related topics: vaginal health, infections, pelvic examination."]]},
external:{title:"Vulva & external anatomy",organs:[
["Mons pubis","A soft, fatty area over the pubic bone. Pubic hair commonly grows here after puberty.","Normal appearance and hair growth vary widely."],
["Clitoral glans","The visible tip of the clitoris is highly sensitive tissue. Much of the clitoris is internal.","The clitoris is part of the vulvar anatomy."],
["Labia majora","The outer folds of skin around the vulvar structures. Their size, shape and colour naturally vary.","Asymmetry is common."],
["Labia minora","The inner folds of tissue that border the vestibule. They may extend beyond the outer labia.","There is a wide range of normal variation."],
["Urethral opening","The opening through which urine leaves the bladder. It is separate from the vaginal opening.","Urinary symptoms may need clinical assessment."],
["Vaginal opening","The entrance to the vagina, located below the urethral opening.","The hymenal tissue varies and cannot reliably establish sexual history."]]},
breast:{title:"Breast anatomy",organs:[
["Lobules","Small glandular units that can produce milk during lactation.","Hormones influence breast tissue."],
["Lactiferous ducts","Ducts carry milk from lobules toward the nipple.","Duct changes or discharge should be assessed when concerning."],
["Nipple","The projecting structure through which milk ducts open.","Shape, size and sensitivity vary."],
["Areola","The pigmented area surrounding the nipple. Small glands may be visible on it.","Colour and size vary naturally."],
["Adipose tissue","Fatty tissue contributes to breast size and shape and surrounds glandular structures.","Breast composition differs between people."],
["Pectoral muscle","The chest muscle beneath the breast. Breast tissue lies over the chest wall.","Not part of the breast gland itself."]]},
pelvic:{title:"Pelvic floor & pelvic organs",organs:[
["Pelvic floor muscles","A group of muscles and connective tissues that support pelvic organs and help with bladder, bowel and sexual function.","Related topics: pelvic floor therapy, weakness and overactivity."],
["Bladder","A muscular organ that stores urine before it leaves through the urethra.","Urgency, pain or leakage can have multiple causes."],
["Urethra","The tube that carries urine from the bladder to the outside.","It is separate from the vagina."],
["Rectum","The final part of the large intestine, which stores stool before a bowel movement.","Bowel symptoms can interact with pelvic floor function."],
["Uterus","The uterus sits within the pelvis, between the bladder and rectum.","Its position varies."],
["Levator ani","A major group of pelvic floor muscles that help support pelvic organs.","Pelvic floor symptoms can involve muscles that are weak or overly tense."]]},
endocrine:{title:"Endocrine system & hormones",organs:[
["Hypothalamus","A brain region that helps regulate body temperature, appetite and hormone signalling, including reproductive hormone pathways.","It communicates with the pituitary gland."],
["Pituitary gland","A small gland beneath the brain that releases hormones controlling several other endocrine glands.","It helps regulate reproductive and thyroid pathways."],
["Thyroid gland","A gland in the neck that produces hormones involved in metabolism, temperature and energy regulation.","Related topics: hypothyroidism and hyperthyroidism."],
["Adrenal glands","Small glands above the kidneys that produce hormones including cortisol and aldosterone.","They contribute to stress response and fluid balance."],
["Ovaries","The ovaries produce oestrogen and progesterone and participate in reproductive hormone cycles.","Hormone levels change throughout life."],
["Pancreas","The pancreas produces insulin and other hormones that help regulate blood glucose.","Related topics: diabetes and glucose regulation."]]}
};
function renderAnatomy(){
  if(!$("#organList")) return;
  const d=anatomy[selectedSystem];
  $("#anatomyTitle").textContent=d.title;
  $("#organList").innerHTML=d.organs.map(o=>`<button type="button" data-organ-list="${esc(o[0])}" class="${selectedOrgan===o[0]?"active":""}"><span>${esc(o[0])}</span><span aria-hidden="true">→</span></button>`).join("");
  const choose=name=>{
    selectedOrgan=name;
    const o=d.organs.find(x=>x[0]===name);
    if(!o)return;
    $("#organName").textContent=o[0];
    $("#organDescription").textContent=o[1];
    $("#organDetails").innerHTML=`<div class="tag">${esc(d.title)}</div><p class="small-copy">${esc(o[2])}</p>`;
    $$("[data-organ-list]").forEach(b=>b.classList.toggle("active",b.dataset.organList===name));
  };
  $("#organList").onclick=e=>{const b=e.target.closest("[data-organ-list]");if(b)choose(b.dataset.organList)};
  if(!d.organs.some(x=>x[0]===selectedOrgan))selectedOrgan=d.organs[0][0];
  choose(selectedOrgan);
}
if($("#anatomyTabs")) $("#anatomyTabs").onclick=e=>{const b=e.target.closest("[data-system]");if(!b)return;selectedSystem=b.dataset.system;$$("[data-system]").forEach(x=>x.classList.toggle("active",x===b));selectedOrgan="";renderAnatomy()};
const library=[
["Menstrual cycle","◷","The menstrual cycle is counted from the first day of one period to the first day of the next. Cycle length and bleeding patterns vary. The commonly quoted 28-day cycle is an average example, not a rule.","Seek clinical advice for persistent changes, very heavy bleeding, severe pain or concerns about missed periods."],
["PCOS","✿","Polycystic ovary syndrome is a hormonal and metabolic condition. Features can include irregular ovulation, androgen-related symptoms and polycystic ovarian appearance; not everyone has every feature.","Diagnosis requires clinical assessment. An ultrasound alone does not establish PCOS."],
["Endometriosis","♡","Endometriosis is a condition in which tissue similar to the uterine lining is found outside the uterus. It can be associated with pelvic pain and fertility difficulties.","Severe period pain or pain affecting daily life deserves assessment; pain should not be dismissed."],
["Breast awareness","◉","Breasts naturally vary in size, shape and texture. Becoming familiar with your usual appearance can help you notice a new or persistent change.","A new lump, skin or nipple change, bloody discharge or persistent focal pain should be assessed."],
["Thyroid health","⌁","The thyroid makes hormones that help regulate metabolism. Both underactive and overactive thyroid function can affect energy, temperature tolerance and menstrual patterns.","Symptoms overlap with many conditions. A clinician may recommend blood tests such as TSH."],
["Mental wellbeing","☼","Stress, anxiety and low mood can affect sleep, concentration and daily functioning. Support can include trusted people, counselling and medical care.","If you feel unsafe or at risk of harming yourself, seek immediate local emergency or crisis support."],
["Pelvic floor","⌂","The pelvic floor is a group of muscles and connective tissues supporting pelvic organs and contributing to bladder, bowel and sexual function.","Pelvic floor problems can involve weakness or excessive tension; a pelvic health professional can guide care."],
["Cervical screening","▤","Cervical screening looks for HPV infection or cell changes that may increase cervical cancer risk. Screening recommendations depend on age and local guidelines.","Ask a qualified clinician about the screening schedule applicable where you live."]
];
function renderLibrary(){$("#libraryCards").innerHTML=library.map(x=>`<article class="library-card"><div class="lib-icon">${x[1]}</div><h3>${x[0]}</h3><p>${x[2]}</p><details><summary>When to seek advice</summary><p>${x[3]}</p></details></article>`).join("")}
function renderPatternInsights(){
  const host=$("#patternInsights"); if(!host)return;
  const logs=state.logs.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
  const mental=state.mental.slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-30);
  const cards=[];
  const symptomCounts={};
  logs.forEach(x=>(x.symptoms||[]).forEach(s=>symptomCounts[s]=(symptomCounts[s]||0)+1));
  const ranked=Object.entries(symptomCounts).sort((a,b)=>b[1]-a[1]);
  const daysWithSymptoms=logs.filter(x=>(x.symptoms||[]).length).length;
  if(logs.length>=3){
    cards.push(`<article class="pattern-card"><span class="pattern-kicker">CHECK-IN SNAPSHOT</span><strong>${logs.length} physical check-ins</strong><p>You logged symptoms on ${daysWithSymptoms} of these days. ${ranked.length?`You recorded ${Object.keys(symptomCounts).length} different symptom type(s).`:"No symptoms were selected in this period."}</p></article>`);
    if(ranked.length){
      const [name,count]=ranked[0];
      cards.push(`<article class="pattern-card"><span class="pattern-kicker">MOST LOGGED</span><strong>${esc(name)}</strong><p>Recorded on ${count} of your ${logs.length} recent physical check-ins. This reflects what you chose to log, not severity or a diagnosis.</p></article>`);
    }
  }
  const sleepRows=logs.filter(x=>Number.isFinite(Number(x.sleep))&&x.sleep!==null&&x.sleep!=="");
  const sleepValues=sleepRows.map(x=>Number(x.sleep)).sort((a,b)=>a-b);
  if(sleepRows.length>=3){
    const mid=sleepValues[Math.floor(sleepValues.length/2)];
    const avg=sleepValues.reduce((a,b)=>a+b,0)/sleepValues.length;
    cards.push(`<article class="pattern-card"><span class="pattern-kicker">SLEEP OVERVIEW</span><strong>${avg.toFixed(1)} hours average</strong><p>Across ${sleepRows.length} check-ins with sleep recorded. Your median logged sleep was ${mid.toFixed(1)} hours.</p></article>`);
  }
  const paired=logs.filter(x=>Number.isFinite(Number(x.sleep))&&x.sleep!==null&&x.sleep!==""&&(x.symptoms||[]).length>=0);
  if(paired.length>=6){
    const sorted=paired.map(x=>Number(x.sleep)).sort((a,b)=>a-b);
    const median=sorted[Math.floor(sorted.length/2)];
    const lower=paired.filter(x=>Number(x.sleep)<median);
    const higher=paired.filter(x=>Number(x.sleep)>=median);
    const rate=arr=>arr.length?arr.filter(x=>(x.symptoms||[]).length>0).length/arr.length:null;
    const lowRate=rate(lower),highRate=rate(higher);
    if(lower.length>=2&&higher.length>=2&&lowRate!==null&&highRate!==null&&Math.abs(lowRate-highRate)>=.25){
      const direction=lowRate>highRate?"more often":"less often";
      cards.push(`<article class="pattern-card pattern-observation"><span class="pattern-kicker">POSSIBLE CO-PATTERN</span><strong>Sleep and symptom logs</strong><p>In these entries, days below your median sleep (${median.toFixed(1)} hours) had symptoms recorded ${Math.round(lowRate*100)}% of the time, compared with ${Math.round(highRate*100)}% on other days. Symptoms were ${direction} logged on lower-sleep days. This is a small personal-data observation, not evidence of cause and effect.</p></article>`);
    }
  }
  if(mental.length>=3){
    const mood=mental.map(x=>x.ratings?.mood).filter(v=>Number.isFinite(Number(v))).map(Number);
    const stress=mental.map(x=>x.ratings?.stress).filter(v=>Number.isFinite(Number(v))).map(Number);
    const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
    if(mood.length>=3||stress.length>=3){
      const bits=[];
      if(mood.length>=3)bits.push(`average mood rating ${mean(mood).toFixed(1)}/5 across ${mood.length} entries`);
      if(stress.length>=3)bits.push(`average stress rating ${mean(stress).toFixed(1)}/5 across ${stress.length} entries`);
      cards.push(`<article class="pattern-card"><span class="pattern-kicker">MENTAL WELLNESS SNAPSHOT</span><strong>Your recent check-ins</strong><p>${bits.join("; ")}. Ratings are personal reflections and are not clinical assessments.</p></article>`);
    }
  }
  if(!cards.length){
    host.innerHTML='<div class="pattern-empty"><strong>Start with a few check-ins</strong><p>Log at least 3 physical or mental check-ins to see a personal summary. Possible co-patterns are shown only when there are enough matching entries.</p></div>';
    return;
  }
  host.innerHTML=cards.join("")+'<p class="pattern-disclaimer">These summaries describe only the entries saved in this browser. Missing or inconsistent logs can change the picture. They do not diagnose, predict illness, or establish that one factor causes another. Discuss persistent or worrying symptoms with a qualified healthcare professional.</p>';
}
function renderAnalytics(){const logs=state.logs.slice(-30),mental=state.mental.slice(-30),sym={};logs.forEach(x=>(x.symptoms||[]).forEach(s=>sym[s]=(sym[s]||0)+1));drawChart("analyticsMood","line",logs.map(x=>x.date.slice(5)),[{label:"Mood",data:logs.map(x=>x.ratings?.mood??null)},{label:"Energy",data:logs.map(x=>x.ratings?.energy??null)}]);drawChart("analyticsSleep","line",logs.map(x=>x.date.slice(5)),[{label:"Sleep hours",data:logs.map(x=>x.sleep)},{label:"Water glasses",data:logs.map(x=>x.water)}]);drawChart("analyticsSymptoms","bar",Object.keys(sym),[{label:"Times logged",data:Object.values(sym)}],{indexAxis:"y"});const ps=state.periods.map(x=>new Date(x.start+"T12:00:00")),diff=ps.slice(1).map((x,i)=>Math.round((x-ps[i])/86400000));drawChart("analyticsCycle","bar",diff.map((_,i)=>`Cycle ${i+1}`),[{label:"Days between starts",data:diff}]);renderPatternInsights()}
async function extractFile(file){if(file.type==="application/pdf"){if(!window.pdfjsLib)throw Error("PDF reader library did not load. Check your internet connection and try again.");pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let txt="";for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),content=await page.getTextContent();txt+=`\n[Page ${i}]\n`+content.items.map(x=>x.str).join(" ")}if(txt.trim().length>30)return txt;throw Error("This PDF appears to be scanned. Please upload a clear JPG/PNG page image for OCR.")}if(!window.Tesseract)throw Error("Image text reader did not load. Check your internet connection.");const result=await Tesseract.recognize(file,"eng");return result.data.text}
$("#reportFile").onchange=()=>{const f=$("#reportFile").files[0];if(!f)return;if(f.size>15*1024*1024){toast("Please choose a file under 15 MB");return}reportName=f.name;$("#fileMeta").textContent=`Selected: ${f.name} · ${(f.size/1024/1024).toFixed(2)} MB`;$("#extractReport").disabled=false};
$("#dropZone").ondragover=e=>{e.preventDefault();$("#dropZone").classList.add("dragging")};$("#dropZone").ondragleave=()=>$("#dropZone").classList.remove("dragging");$("#dropZone").ondrop=e=>{e.preventDefault();$("#dropZone").classList.remove("dragging");const f=e.dataTransfer.files[0];if(f){const dt=new DataTransfer();dt.items.add(f);$("#reportFile").files=dt.files;$("#reportFile").dispatchEvent(new Event("change"))}};
$("#extractReport").onclick=async()=>{const f=$("#reportFile").files[0];if(!f)return;$("#extractReport").disabled=true;$("#reportOutput").textContent="Reading document… This can take a little time for scanned images.";try{reportText=await extractFile(f);if(!reportText.trim())throw Error("No readable text was found.");$("#reportOutput").textContent=reportText;$("#explainReport").disabled=false;$("#downloadReport").disabled=false;$("#printReport").disabled=false;state.reports.unshift({name:reportName,date:new Date().toISOString(),text:reportText.slice(0,30000),summary:"Extracted; not yet AI explained"});state.reports=state.reports.slice(0,10);save();toast("Text extracted. Review it carefully.")}catch(err){$("#reportOutput").textContent=err.message;toast("Could not read the file")}finally{$("#extractReport").disabled=false}};
async function apiRequest(payload){const url=(state.settings.apiUrl||"").trim();if(!url)throw Error("Add your backend URL in Settings first.");const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||`Backend returned ${res.status}`);return data}
$("#explainReport").onclick=async()=>{if(!reportText)return;$("#explainReport").disabled=true;$("#reportOutput").textContent="Asking the configured AI service to explain the extracted text…";try{const d=await apiRequest({mode:"report",text:reportText.slice(0,24000),filename:reportName});const answer=d.answer||d.text||"No explanation returned.";$("#reportOutput").textContent=`EXTRACTED DOCUMENT: ${reportName}\n\nAI-ASSISTED EXPLANATION\n\n${answer}\n\nSAFETY NOTE\nThis is an informational explanation, not a diagnosis. Verify extracted values against the original report and discuss them with a qualified clinician.`;const r=state.reports.find(x=>x.name===reportName);if(r)r.summary=answer.slice(0,1500);save();toast("Explanation received")}catch(err){$("#reportOutput").textContent=`AI service unavailable: ${err.message}\n\nYour extracted text is still available above in your browser session. You can configure the backend in Settings.`}finally{$("#explainReport").disabled=false}};
function download(name,text,type="text/plain"){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
$("#downloadReport").onclick=()=>download("sakhi-report-summary.txt",$("#reportOutput").textContent);
$("#printReport").onclick=()=>{const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print this report");w.document.write(`<pre style="white-space:pre-wrap;font:14px Arial;line-height:1.6">${esc($("#reportOutput").textContent)}</pre>`);w.document.close();w.print()};
function addChat(text,who){const el=document.createElement("div");el.className=`chat-bubble ${who==="user"?"user-bubble":"bot-bubble"}`;el.textContent=text;$("#chatMessages").append(el);$("#chatMessages").scrollTop=$("#chatMessages").scrollHeight}
const offlineAnswers=[
[/cycle|period|menstruat/i,"A menstrual cycle is counted from the first day of one period to the first day of the next. Hormonal changes influence the uterine lining and ovulation. Cycle patterns vary, and a 28-day cycle is only an example."],
[/vulva|vagina/i,"The vulva refers to external genital structures. The vagina is the internal muscular canal that connects the cervix to the outside. They are different anatomical terms."],
[/pcos|pcod/i,"PCOS is a hormonal and metabolic condition. Diagnosis considers symptoms, medical history and sometimes blood tests or imaging. An ultrasound finding alone does not confirm PCOS."],
[/endometriosis/i,"Endometriosis is a condition where tissue similar to the uterine lining is found outside the uterus. It can cause pelvic pain, painful periods and sometimes fertility difficulties. A clinician can discuss assessment and treatment options."],
[/breast/i,"Breast tissue includes lobules, ducts, connective tissue and fat. Breast appearance and texture vary. A new lump or persistent change should be assessed by a clinician."],
[/stress|anxiety|mood|mental/i,"Stress and mood changes can affect sleep, energy and concentration. Consider a small supportive step and reaching out to someone you trust. If distress persists or feels overwhelming, a mental health professional can help."]
];
async function sendChat(q){q=q.trim();if(!q)return;addChat(q,"user");$("#chatQuestion").value="";try{const d=await apiRequest({mode:"chat",message:q,history:[]});const a=d.answer||d.text||"I couldn't get a response.";addChat(a,"bot");if($("#speakReplies").checked)speak(a)}catch{const hit=offlineAnswers.find(([r])=>r.test(q));addChat(hit?hit[1]:"I can offer basic educational information while offline. For a personal health concern, please speak with a qualified clinician. Configure the AI backend in Settings for conversational responses.", "bot")}}
$("#chatForm").onsubmit=e=>{e.preventDefault();sendChat($("#chatQuestion").value)};$("#clearChat").onclick=()=>{$("#chatMessages").innerHTML="";addChat("Chat cleared. What would you like to explore?","bot")};$(".suggested-prompts").onclick=e=>{const b=e.target.closest("button");if(b)sendChat(b.textContent)};
const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
function listen(onText){if(!SpeechRec){toast("Speech input is not supported in this browser. Try a recent Chrome or Edge version.");return}recognition=new SpeechRec();recognition.lang=state.settings.language||"en-IN";recognition.interimResults=false;recognition.onresult=e=>onText(e.results[0][0].transcript);recognition.onerror=()=>toast("Voice input was unavailable. Check microphone permissions.");recognition.start();toast("Listening… speak now")}
$("#chatMic").onclick=()=>listen(t=>{$("#chatQuestion").value=t;sendChat(t)});
function speak(text){if(!("speechSynthesis"in window))return toast("Read-aloud is not supported in this browser.");speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=state.settings.language||"en-IN";speechSynthesis.speak(u)}
$("#voiceTest").onclick=()=>speak("Hello. This is a voice test from Sakhi. You can use read aloud where your browser supports speech.");
$("#exportData").onclick=$("#exportDataSettings").onclick=()=>download("sakhi-personal-data.json",JSON.stringify(state,null,2),"application/json");
$("#deleteData").onclick=()=>{if(confirm("Delete all Sakhi logs, period dates, reports and settings stored in this browser? This cannot be undone.")){localStorage.removeItem(STORE);state=structuredClone(blank);save();renderAll();toast("Local Sakhi data deleted")}};
$("#saveSettings").onclick=()=>{state.settings.name=$("#userName").value.trim();state.settings.language=$("#voiceLanguage").value;save();$("#greeting").textContent=state.settings.name?`Hello, ${state.settings.name}`:"Hello, welcome back.";toast("Preferences saved")};
$("#apiUrl").value=state.settings.apiUrl||"";$("#userName").value=state.settings.name||"";$("#voiceLanguage").value=state.settings.language||"en-IN";
$("#apiUrl").onchange=()=>{state.settings.apiUrl=$("#apiUrl").value.trim();save()};
$("#testApi").onclick=async()=>{state.settings.apiUrl=$("#apiUrl").value.trim();save();$("#apiStatus").textContent="Testing…";try{const d=await apiRequest({mode:"health"});$("#apiStatus").textContent=d.status||"Connected ✓"}catch(e){$("#apiStatus").textContent=e.message}};
$("#reducedMotion").checked=!!state.settings.reduceMotion;
function applyReducedMotion(enabled){document.documentElement.classList.toggle("reduce-motion",enabled);document.documentElement.style.scrollBehavior=enabled?"auto":"smooth"}
applyReducedMotion(!!state.settings.reduceMotion);
$("#reducedMotion").onchange=e=>{state.settings.reduceMotion=e.target.checked;save();applyReducedMotion(e.target.checked)};
function renderAll(){if($("#view-dashboard").classList.contains("active"))renderDashboard();if($("#view-physical").classList.contains("active"))renderPhysicalHistory();if($("#view-mental").classList.contains("active"))renderMental();if($("#view-cycle").classList.contains("active"))renderCalendar();if($("#view-anatomy").classList.contains("active"))renderAnatomy();if($("#view-analytics").classList.contains("active"))renderAnalytics();if($("#view-library").classList.contains("active"))renderLibrary()}
renderDashboard();renderCalendar();renderAnatomy();renderLibrary();
})();