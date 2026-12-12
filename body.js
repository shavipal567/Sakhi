const ORG={
brain:{e:'🧠',n:'Brain & mood',r:'Controls mood, sleep and pain signals. Hormone changes through the month shape how you feel.',i:'Migraines, anxiety, low mood, PMS or PMDD, poor sleep.',w:'Sudden severe headache, low mood for 2+ weeks, or thoughts of self-harm.',t:'Doctor review; thyroid, vitamin B12 and D tests.'},
thyroid:{e:'🦋',n:'Thyroid',r:'A butterfly-shaped gland in the neck that sets your metabolism and affects periods.',i:'Underactive or overactive thyroid.',w:'Unexplained weight change, hair fall, feeling very cold or hot, swelling in the neck.',t:'TSH, T3, T4.'},
heart:{e:'❤️',n:'Heart & blood',r:'Pumps blood. Haemoglobin in blood carries oxygen to every organ.',i:'Anaemia, high blood pressure, high cholesterol.',w:'Chest pain, breathlessness, fainting, racing heartbeat.',t:'Haemoglobin, ferritin, lipid profile, blood pressure.'},
breast:{e:'🎀',n:'Breasts',r:'Change with hormones and may feel tender before periods.',i:'Cyclical tenderness, cysts, lumps.',w:'A new lump, nipple discharge, skin dimpling or one-sided pain that persists.',t:'Clinical breast exam; ultrasound or mammogram as advised.'},
uterus:{e:'🌸',n:'Uterus',r:'Builds a lining each cycle and sheds it as your period.',i:'Painful or heavy periods, fibroids, endometriosis.',w:'Soaking a pad every hour, severe pain, clots, bleeding after menopause.',t:'Pelvic ultrasound, Pap smear.'},
ovary:{e:'🥚',n:'Ovaries',r:'Release an egg each cycle and make oestrogen and progesterone.',i:'PCOS, ovarian cysts, irregular ovulation.',w:'Cycles under 21 or over 35 days, sudden one-sided pain, new acne with excess hair growth.',t:'Pelvic ultrasound, hormone and blood sugar tests.'},
bladder:{e:'💧',n:'Bladder & urinary tract',r:'Stores urine. Infections are common in women.',i:'Urinary tract infections (UTIs).',w:'Burning when passing urine, blood in urine, fever, back pain.',t:'Urine test, creatinine.'}};
const SYMORG={Cramps:'uterus',Bloating:'ovary',Acne:'ovary',Headache:'brain',Anxiety:'brain','Low mood':'brain',Fatigue:'thyroid','Hot flashes':'thyroid','Breast tenderness':'breast'};
const ORGMAP={Haemoglobin:'heart',Ferritin:'heart','Vitamin B12':'heart','Total cholesterol':'heart',LDL:'heart',HDL:'heart',TSH:'thyroid','Fasting glucose':'ovary',HbA1c:'ovary',Triglycerides:'ovary',Creatinine:'bladder'};
const flag=n=>{const o=ORGMAP[n];if(!o)return;const f=J('sakhi_flags',{});f[o]=n+' out of range';put('sakhi_flags',f)};
const SV='<path d="M120 80c-36 0-52 14-58 40c-6 28-8 70-14 110l16 4 14-70 4 72-10 110h30l14-110h8l14 110h30l-10-110 4-72 14 70 16-4c0-40-6-82-14-110-6-26-22-40-58-40z" fill="#ffe4ee" stroke="#f3a6c2" stroke-width="2"/><circle cx="120" cy="48" r="30" fill="#ffe4ee" stroke="#f3a6c2" stroke-width="2"/>'+
'<ellipse class="org" data-o="brain" cx="120" cy="44" rx="18" ry="13" fill="#f9a8d4"/><path class="org" data-o="thyroid" d="M104 92c0-6 8-6 16 0 8-6 16-6 16 0 0 8-8 10-16 4-8 6-16 4-16-4z" fill="#fb7185"/>'+
'<circle class="org" data-o="breast" cx="97" cy="150" r="14" fill="#f472b6"/><circle class="org" data-o="breast" cx="143" cy="150" r="14" fill="#f472b6"/><path class="org" data-o="heart" d="M120 152c-14-10-16-20-8-24 5-2 8 1 8 4 0-3 3-6 8-4 8 4 6 14-8 24z" fill="#e11d48"/>'+
'<path d="M110 196Q100 186 94 194M130 196Q140 186 146 194" stroke="#c084fc" stroke-width="3" fill="none"/><circle class="org" data-o="ovary" cx="90" cy="196" r="8" fill="#c084fc"/><circle class="org" data-o="ovary" cx="150" cy="196" r="8" fill="#c084fc"/>'+
'<path class="org" data-o="uterus" d="M120 190c14 0 17 18 10 28-4 6-8 9-10 9s-6-3-10-9c-7-10-4-28 10-28z" fill="#db2777"/><ellipse class="org" data-o="bladder" cx="120" cy="238" rx="11" ry="8" fill="#fbbf24"/>';
function signals(){const m={};logs().slice(-7).forEach(x=>x.symptoms.forEach(s=>{const o=SYMORG[s];if(o)(m[o]??=new Set()).add(s)}));Object.entries(J('sakhi_flags',{})).forEach(([o,v])=>(m[o]??=new Set()).add(v));return m}
function showOrgan(k){const o=ORG[k],sg=signals()[k];$$('#bodysvg .org').forEach(x=>x.classList.toggle('sel',x.dataset.o===k));
 $('#organInfo').innerHTML=`<h3>${o.e} ${o.n}</h3><p>${o.r}</p><h4>Common issues</h4><p>${o.i}</p><h4>See a doctor if</h4><p>${o.w}</p><h4>Useful tests</h4><p>${o.t}</p>`+(sg?`<div class="sig">⚠️ Your recent signals: ${[...sg].join(', ')}</div>`:'')+'<button class="soft" data-go2="track">Log a symptom</button>';
 $('#organInfo [data-go2]').onclick=()=>go('track')}
function bodyDraw(){const sg=signals();if(!$('#bodysvg').innerHTML)$('#bodysvg').innerHTML=SV;
 $$('#bodysvg .org').forEach(o=>o.classList.toggle('glow',!!sg[o.dataset.o]));
 $('#orgbtns').innerHTML=Object.entries(ORG).map(([k,v])=>`<span data-o="${k}" class="${sg[k]?'on':''}">${v.e} ${v.n}</span>`).join('');
 if(!$('#organInfo').innerHTML)showOrgan('uterus')}
$('#body').onclick=e=>{const o=e.target.closest('[data-o]');if(o)showOrgan(o.dataset.o)};
/* cycle */
const PH=[['Period','#e91e75','Bleeding days. Energy may be lower; heat and rest help.'],['Follicular','#ff9ec4','Oestrogen rises, so energy and mood often lift.'],['Ovulation','#ffc94d','Egg release and your fertile window. Some feel a mild twinge.'],['Luteal','#b388eb','Progesterone rises. PMS, bloating and mood dips are common.']];
const cs=J('sakhi_cycle',{lp:'',cl:28});$('#lp').value=cs.lp;$('#cl').value=cs.cl;$('#lp').onchange=$('#cl').onchange=drawCycle;
function drawCycle(){const lp=$('#lp').value,cl=Math.min(40,Math.max(21,+$('#cl').value||28));put('sakhi_cycle',{lp,cl});
 const C=2*Math.PI*70,P=[5,cl-20,3,12];let o=0,s='';
 PH.forEach((p,i)=>{const L=P[i]/cl*C;s+=`<circle cx="100" cy="100" r="70" fill="none" stroke="${p[1]}" stroke-width="22" stroke-dasharray="${L} ${C-L}" stroke-dashoffset="${-o}" transform="rotate(-90 100 100)"/>`;o+=L});
 let d=0,idx=-1,info='Enter the first day of your last period to see your phase and next period.';
 if(lp){const el=Math.max(0,Math.floor((Date.now()-new Date(lp))/864e5));d=el%cl+1;let c=0;idx=P.findIndex(x=>d<=(c+=x));
  const nx=new Date(new Date(lp).getTime()+cl*864e5*(Math.floor(el/cl)+1)),dl=Math.ceil((nx-Date.now())/864e5);
  info=`<b>${PH[idx][0]} phase.</b> ${PH[idx][2]}<br>Next period around <b>${nx.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</b> (in ${dl} days).`;
  const a=(d-.5)/cl*2*Math.PI-Math.PI/2;s+=`<circle cx="${100+70*Math.cos(a)}" cy="${100+70*Math.sin(a)}" r="10" fill="#fff" stroke="#3b1226" stroke-width="3"/>`}
 s+=`<text x="100" y="98" text-anchor="middle" font-size="26" font-weight="800" fill="#3b1226">${lp?'Day '+d:'–'}</text><text x="100" y="118" text-anchor="middle" font-size="12" fill="#8d5a70">${lp?PH[idx][0]:'of cycle'}</text>`;
 $('#wheel').innerHTML=s;$('#cinfo').innerHTML=info;
 const g=(x,m,w)=>Math.exp(-((x-m)**2)/(2*w*w)),D=[...Array(28).keys()].map(i=>i+1),mi=lp?Math.round(d/cl*28)-1:-1,
 H=[['Oestrogen',x=>20+80*g(x,13,2.2)+40*g(x,21,3)],['Progesterone',x=>5+90*g(x,21,3.2)],['LH',x=>8+92*g(x,14,.9)],['FSH',x=>15+35*g(x,3,3)+45*g(x,14,1)]];
 mk('c6',{type:'line',data:{labels:D,datasets:[...H.map(([n,f],i)=>({label:n,data:D.map(f),borderColor:PK[i],tension:.4,pointRadius:0})),{label:'Today',data:D.map((_,i)=>i==mi?110:null),borderColor:'#3b1226',backgroundColor:'#3b1226',pointRadius:8,showLine:false}]},options:{scales:{y:{display:false},x:{title:{display:true,text:'Day of cycle'}}}}})}
