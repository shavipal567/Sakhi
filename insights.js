/* Insights: cycle forecast, phase patterns, warning flags, doctor summary, sample data */
const DAY=864e5,D=s=>new Date(s+'T12:00:00'),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,PHN=['Menstrual','Follicular','Ovulation','Luteal'];
const ph=(d,L)=>d<=5?PHN[0]:d<L-16?PHN[1]:d<=L-12?PHN[2]:PHN[3],periods=()=>J('sakhi_periods',[]).sort(),fd=d=>d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
const MET=[['Energy','energy',1,5],['Mood','mood',1,5],['Pain','pain',0,10],['Stress','stress',0,5]];
function analyze(){
 const P=periods(),st=P.map(D),gaps=st.slice(1).map((d,i)=>Math.round((d-st[i])/DAY)),len=gaps.length?Math.round(av(gaps)):null,last=st.at(-1),L=logs(),by={};
 const day=last?Math.floor((Date.now()-last)/DAY)+1:null,next=last&&len?new Date(+last+len*DAY):null;
 MET.forEach(([n])=>by[n]={});
 L.forEach(l=>{const s=[...P].reverse().find(x=>x<=l.date);if(!s)return;const d=Math.round((D(l.date)-D(s))/DAY)+1;if(d>45)return;const p=ph(d,len||28);MET.forEach(([n,k])=>(by[n][p]??=[]).push(l[k]))});
 const notes=[];MET.forEach(([n,k,good])=>{const e=Object.entries(by[n]).filter(([,v])=>v.length>=3).map(([p,v])=>[p,av(v)]).sort((a,b)=>a[1]-b[1]);if(e.length<2)return;const lo=e[0],hi=e.at(-1);if(hi[1]-lo[1]<1)return;const[a,b]=good?[lo,hi]:[hi,lo];notes.push(`Your ${n.toLowerCase()} tends to be ${good?'lowest':'highest'} in the ${a[0].toLowerCase()} phase (average ${a[1].toFixed(1)} vs ${b[1].toFixed(1)} in the ${b[0].toLowerCase()} phase).`)});
 const f=[],r30=L.slice(-30),r14=L.slice(-14),mind=J('sakhi_mind',[]).at(-1);
 if(len&&(len<21||len>35))f.push(['Cycle length',`Your average cycle is ${len} days. Cycles under 21 or over 35 days are worth mentioning to a doctor.`]);
 if(gaps.length>=3&&Math.max(...gaps)-Math.min(...gaps)>9)f.push(['Irregular cycles',`Your cycles ranged from ${Math.min(...gaps)} to ${Math.max(...gaps)} days.`]);
 if(last&&Date.now()-last>90*DAY)f.push(['Missed periods','Your last logged period was over 90 days ago. If pregnancy is possible, take a test; otherwise check in with a doctor.']);
 if(r30.filter(l=>l.flow==='Heavy').length>=4)f.push(['Heavy bleeding','You logged heavy flow on 4+ days recently. It is treatable and can lower iron, so ask about a blood test.']);
 if(r30.filter(l=>l.pain>=7).length>=3)f.push(['Significant pain','Pain of 7/10 or more on 3+ days. Pain that disrupts daily life is a valid reason to seek care.']);
 if(r14.length>=7&&r14.filter(l=>l.mood<=2).length>=7)f.push(['Low mood','Your mood has been low on most recent days. Talking to someone helps. Tele-MANAS (free): 14416.']);
 if(mind&&(mind.d>=3||mind.a>=3))f.push(['Mind check-in','Your last check-in suggests it is worth talking to a doctor or counsellor.']);
 return{P,gaps,len,last,day,next,by,notes,f}
}
const help=()=>'<div class="card wide"><span class="eyebrow">WHEN TO GET HELP NOW</span><h3>Do not wait for a pattern</h3><p>Seek urgent care for sudden severe pain, bleeding that soaks a pad every hour, fainting, or pain or bleeding in pregnancy.</p><div class="nums"><span><b>112</b>Emergency</span><span><b>181</b>Women helpline</span><span><b>14416</b>Tele-MANAS</span><span><b>1098</b>CHILDLINE</span></div></div>';
function drawInsights(){
 const a=analyze(),el=$('#insBody');
 if(!periods().length&&!logs().length){el.innerHTML='<div class="card"><h3>Your insights appear as you log</h3><p class="muted">Add daily logs and period dates, or load sample data to see how it works.</p></div><div class="insg">'+help()+'</div>';return}
 const bars=MET.map(([n,,,mx])=>ORDER_HAS(a.by[n])?`<div><b>${n}</b>${PHN.map(p=>a.by[n][p]?`<div class="r"><span>${p}</span><div class="t"><i style="width:${av(a.by[n][p])/mx*100}%"></i></div><em>${av(a.by[n][p]).toFixed(1)}</em></div>`:'').join('')}</div>`:'').join('');
 el.innerHTML=`<div class="insg"><div class="card"><span class="eyebrow">CYCLE FORECAST</span><h3>${a.next?'Next period around '+fd(a.next):'Log 2+ period dates for a forecast'}</h3><div class="istats"><div><b>${a.len?a.len+' days':'–'}</b><small>average cycle</small></div><div><b>${a.day?'Day '+a.day:'–'}</b><small>${a.day?ph(a.day,a.len||28).toLowerCase()+' phase (est.)':'current day'}</small></div><div><b>${a.gaps.length>1?Math.min(...a.gaps)+'–'+Math.max(...a.gaps):'–'}</b><small>range of cycles</small></div></div><p class="muted">Estimated from your history. Not contraception advice.</p></div>
 <div class="card"><span class="eyebrow">WORTH DISCUSSING WITH A DOCTOR</span><h3>${a.f.length?'Patterns to mention':'No concerning patterns found'}</h3>${a.f.map(x=>`<div class="flag"><b>${x[0]}</b><p>${x[1]}</p></div>`).join('')||'<p class="muted">Simple rules found nothing unusual. Keep logging.</p>'}<p class="muted">Rule-based prompts, not a diagnosis.</p></div>
 <div class="card wide"><span class="eyebrow">YOUR BODY ACROSS YOUR CYCLE</span><h3>${a.notes[0]?'What your logs suggest':'Phase patterns need a few more logs'}</h3>${a.notes.map(n=>`<p>✦ ${n}</p>`).join('')}<div class="bars">${bars}</div></div>${help()}</div>`}
const ORDER_HAS=o=>PHN.some(p=>o[p]?.length>=3);
function demo(){
 if((logs().length||periods().length)&&!confirm('Replace your current data with sample data?'))return;
 let sd=7;const r=()=>(sd=sd*16807%2147483647)/2147483647,at=n=>iso(new Date(Date.now()-n*DAY)),cl=(v,a,b)=>Math.min(b,Math.max(a,Math.round(v))),j=()=>r()*2-1,pk=(a,p)=>a.filter(()=>r()<p),st=[9];
 [30,28,31,29].forEach(l=>st.unshift(st[0]+l));const L=[];
 for(let n=st[0];n>=0;n--){const s=st.slice().reverse().find(x=>x>=n),p=ph(s-n+1,29),m=p==='Menstrual',lu=p==='Luteal';
  L.push({date:at(n),mood:cl((lu?2.5:m?3:4)+j(),1,5),energy:cl((m?2:lu?3:4.3)+j()*.6,1,5),stress:cl((lu?4:2)+j()*.6,1,5),pain:cl((m?6:1)+j(),0,10),sleep:+(7+r()*1.5-(m?1:0)).toFixed(1),water:5+Math.round(r()*4),flow:m?(r()<.5?'Heavy':'Medium'):'None',symptoms:m?pk(['Cramps','Back pain','Fatigue','Headache'],.6):lu?pk(['Bloating','Breast tenderness','Acne','Fatigue'],.5):pk(['Headache'],.1),note:''})}
 put('sakhi_logs',L);put('sakhi_periods',st.map(at));put('sakhi_cycle',{lp:at(st.at(-1)),cl:29});location.reload()}
function summary(){
 const a=analyze(),t={};logs().slice(-90).forEach(l=>l.symptoms.forEach(x=>t[x]=(t[x]||0)+1));
 const top=Object.entries(t).sort((x,y)=>y[1]-x[1]).slice(0,6),li=x=>x.map(i=>`<li>${esc(i)}</li>`).join(''),w=open('','_blank');if(!w)return alert('Please allow pop-ups to open the summary.');
 w.document.write(`<title>Sakhi health summary</title><style>body{font:14px/1.6 sans-serif;max-width:720px;margin:30px auto;color:#222}h1{color:#c2185b}h2{font-size:15px;border-bottom:1px solid #ddd;margin-top:22px}small{color:#777}</style><h1>Health summary</h1><small>Generated ${new Date().toLocaleDateString()} by Sakhi from self-tracked data. Not a medical record or diagnosis.</small>
 <h2>Cycle</h2><p>Average cycle: ${a.len?a.len+' days':'not enough data'}${a.gaps.length>1?' (range '+Math.min(...a.gaps)+'–'+Math.max(...a.gaps)+')':''}. Last period: ${a.last?a.last.toLocaleDateString():'not recorded'}.</p>
 <h2>Most frequent symptoms (last 90 days)</h2><ul>${li(top.map(x=>x[0]+' ('+x[1]+' days)'))||'<li>None logged</li>'}</ul><h2>Patterns noticed</h2><ul>${li(a.notes)||'<li>Not enough data yet</li>'}</ul>
 <h2>Points to discuss</h2><ul>${li(a.f.map(f=>f[0]+': '+f[1]))||'<li>–</li>'}</ul><h2>Questions to ask</h2><ul><li>What could explain these patterns?</li><li>Which tests, if any, would help?</li><li>What can I change, and when should I return?</li></ul>`);
 w.document.close();w.print()}
$('#insSummary').onclick=summary;$('#insDemo').onclick=demo;
$('#pstart').onclick=()=>{const t=iso(new Date());put('sakhi_periods',[...new Set([...periods(),t])].sort());$('#lp').value=t;drawCycle();toast('Period start logged')};
$('#pundo').onclick=()=>{const p=periods();p.pop();put('sakhi_periods',p);$('#lp').value=p.at(-1)||'';drawCycle();toast('Last period removed')};
$('#lp').addEventListener('change',()=>{const v=$('#lp').value;if(v)put('sakhi_periods',[...new Set([...periods(),v])].sort())});
