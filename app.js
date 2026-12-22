'use strict';
const $ = selector => document.querySelector(selector);
const sources = new Map(ATLAS.sources.map(s => [s[0],s]));
const companies = new Map(ATLAS.companies.map(c => [c.id,c]));
function sourceLink(id,label='Read the primary source ↗') {
  const s=sources.get(id);
  return `<a href="${s[2]}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}
function milestoneSources(ids) {
  const list=[].concat(ids);
  return list.map((id,i)=>sourceLink(id,list.length>1?`Source ${i+1} ↗`:'Source ↗')).join(' · ');
}
let selected='nvidia';
function showCompany(id) {
  const c=companies.get(id);selected=id;
  document.querySelectorAll('[data-company]').forEach(b=>{if(b.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',String(b.dataset.company===id))});
  $('#company-detail').innerHTML=`<p class="eyebrow">${c.role}</p><h3>${c.name}</h3><div class="tags">${c.tags.map(t=>`<span class="tag">${t}</span>`).join('')}</div><p>${c.summary}</p><h4>How it connects</h4><p>${c.connection}</p><div class="detail-note"><h4>Keep the distinction</h4><p>${c.distinction}</p></div><p class="small">${c.sources.map(s=>sourceLink(s,sources.get(s)[1])).join(' · ')}</p>`;
  renderDependencies();
}
const roles=['Compute & software','Model development','Platform & infrastructure','Applications & distribution'];
$('#company-nodes').innerHTML=roles.map(role=>`<div class="role-group"><div class="role-label">${role}</div><div class="role-buttons">${ATLAS.companies.filter(c=>c.role===role).map(c=>`<button data-company="${c.id}" aria-pressed="false">${c.name}</button>`).join('')}</div></div>`).join('');
for (const name of ['compare-a','compare-b']) $('#'+name).innerHTML=ATLAS.companies.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
$('#compare-a').value='nvidia';$('#compare-b').value='anthropic';
function renderTimelines() {
  const year=Number($('#year').value);$('#year-output').textContent=year;
  $('#timelines').innerHTML=['compare-a','compare-b'].map(key=>{
    const c=companies.get($('#'+key).value),events=c.events.filter(e=>e[0]<=year);
    return `<div class="timeline-lane"><h4>${c.name}</h4><div class="time-rail" aria-hidden="true">${events.map(e=>`<span class="time-dot" style="left:${(e[0]-1993)/33*100}%"></span>`).join('')}<span class="time-start">1993</span><span class="time-end">2026</span></div>${events.length?`<div class="milestones">${events.map(e=>`<article class="milestone"><time>${e[0]}</time><h5>${e[1]}</h5><p>${e[2]}</p>${milestoneSources(e[3])}</article>`).join('')}</div>`:`<p class="empty">No selected milestone for ${c.name} by ${year}. Move the year control forward to reveal its path.</p>`}</div>`;
  }).join('');
  renderDependencies();
}
function selectCompany(id) {
  const previous=$('#compare-a').value;
  if($('#compare-b').value===id)$('#compare-b').value=previous;
  $('#compare-a').value=id;showCompany(id);renderTimelines();
}
$('#company-nodes').addEventListener('click',event=>{
  const b=event.target.closest('[data-company]');if(b)selectCompany(b.dataset.company);
});
for(const key of ['compare-a','compare-b']) $('#'+key).addEventListener('change',()=>{
  const other=key==='compare-a'?'compare-b':'compare-a';
  if($('#'+other).value===$('#'+key).value) $('#'+other).value=ATLAS.companies.find(c=>c.id!==$('#'+key).value).id;
  showCompany($('#'+key).value);renderTimelines();
});
/* Machine map: who stands on whose chips, by year. */
const DEP=ATLAS.dependencies,depNodes=new Map(DEP.nodes.map(n=>[n.id,n]));
$('#dep-stack').insertAdjacentHTML('beforeend',DEP.layers.map(([layer,name])=>`<div class="dep-layer"><p class="dep-layer-name">${name}</p><div class="dep-nodes">${DEP.nodes.filter(n=>n.layer===layer).map(n=>n.company?`<button type="button" class="dep-node" data-node="${n.id}" data-company="${n.company}" aria-pressed="false"></button>`:`<span class="dep-node" data-node="${n.id}"></span>`).join('')}</div></div>`).join(''));
function depLabel(n,year) {
  if(!n.labels)return n.label;
  const fit=n.labels.filter(l=>year>=l.from);return (fit.length?fit[fit.length-1]:n.labels[0]).text;
}
const shortLabel=(n,year)=>depLabel(n,year).replace(/ · .*$/,'');
const list=items=>items.length>2?items.slice(0,-1).join(', ')+', and '+items[items.length-1]:items.join(' and ');
function visibleLinks(year) { return DEP.links.filter(l=>l.start<=year&&l.companies.includes(selected)); }
function renderDependencies() {
  const year=Number($('#year').value),links=visibleLinks(year),c=companies.get(selected);
  const touch=id=>links.filter(l=>l.from===id||l.to===id);
  document.querySelectorAll('.dep-node').forEach(el=>{
    const n=depNodes.get(el.dataset.node),future=year<n.born,t=touch(n.id);
    let state='is-dim';
    if(future)state='is-future';else if(t.some(l=>l.kind==='primary')||(selected==='x'&&n.id==='x-platform'))state='is-hot';else if(t.length)state='is-also';
    el.className='dep-node '+state;
    el.innerHTML=`${depLabel(n,year)}${future?'<small>Not yet</small>':''}`;
    if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(n.company===selected));
  });
  const names=ids=>[...new Set(ids)].map(id=>shortLabel(depNodes.get(id),year));
  const endpoints=(kinds,layer)=>names(links.filter(l=>kinds.includes(l.kind)).flatMap(l=>[l.from,l.to]).filter(id=>depNodes.get(id).layer===layer));
  let text;
  if(selected==='x'){
    text=year<2006?`In ${year}, the platform does not exist yet in this record.`:year<2023?`In ${year}, Twitter is a social platform. It is not on a silicon path, and Grok does not exist yet; it arrives in 2023.`:`In ${year}, X is a distribution platform where Grok is offered. It is not on a silicon path. Select xAI to follow Grok’s machines.`;
  } else if(!links.length){
    const own=DEP.nodes.filter(n=>n.company===selected).map(n=>n.born);
    text=`In ${year}, ${c.name} has no sourced machine path in this record.${own.length&&year<Math.min(...own)?` Its first box appears in ${Math.min(...own)}.`:''}`;
  } else {
    const products=endpoints(['primary'],'product'),labs=endpoints(['primary'],'lab'),clouds=endpoints(['primary'],'cloud'),chips=endpoints(['primary'],'chip'),alsoClouds=endpoints(['also'],'cloud'),alsoChips=endpoints(['also'],'chip'),announced=[...endpoints(['announced'],'cloud'),...endpoints(['announced'],'chip')];
    const parts=[];
    if(products.length)parts.push(`${list(products)} is the product`);
    if(labs.length)parts.push(`${list(labs)} builds the model`);
    if(clouds.length)parts.push(`the machines sit in ${list(clouds)}`);
    if(chips.length)parts.push(`the chip${chips.length>1?'s are':' is'} ${list(chips)}`);
    text=`In ${year}, ${parts.join('; ')}.`;
    if(alsoChips.length)text+=` ${list(alsoClouds)} also offer${alsoClouds.length>1?'':'s'} ${list(alsoChips)}.`;
    if(announced.length)text+=` Announced but not yet in use in this drawing: ${list(announced)}.`;
    if(c.role==='Model development'&&!products.length)text+=' No public chat product yet in this record.';
  }
  $('#dep-text').textContent=text;
  const used=[...new Set(links.map(l=>l.source))];
  $('#dep-sources').innerHTML=used.length?'Dated by: '+used.map(id=>sourceLink(id,sources.get(id)[1])).join(' · '):'';
  requestAnimationFrame(drawWires);
}
function drawWires() {
  const stack=$('#dep-stack'),svg=$('#dep-wires'),box=stack.getBoundingClientRect();
  if(!box.width)return;
  svg.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
  const year=Number($('#year').value),rank={primary:3,also:2,announced:1},best=new Map();
  for(const l of visibleLinks(year)){const k=l.from+'>'+l.to;if(!best.has(k)||rank[l.kind]>rank[best.get(k).kind])best.set(k,l)}
  svg.innerHTML=[...best.values()].map(l=>{
    const a=stack.querySelector(`[data-node="${l.from}"]`).getBoundingClientRect(),b=stack.querySelector(`[data-node="${l.to}"]`).getBoundingClientRect();
    const x1=a.left+a.width/2-box.left,y1=a.bottom-box.top,x2=b.left+b.width/2-box.left,y2=b.top-box.top,mid=(y1+y2)/2;
    return `<path class="wire ${l.kind}" d="M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}"/>`;
  }).join('');
}
$('#dep-stack').addEventListener('click',event=>{const b=event.target.closest('button[data-company]');if(b)selectCompany(b.dataset.company)});
window.addEventListener('resize',()=>requestAnimationFrame(drawWires));
$('#year').addEventListener('input',renderTimelines);showCompany('nvidia');renderTimelines();
/* Inside the chip */
const chipList=Object.entries(ATLAS.chips);
$('#chip-controls').innerHTML=chipList.map(([id,c])=>`<button data-chip="${id}" aria-pressed="false">${c.name}</button>`).join('');
function chipSVG(id,c) {
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const blocks=c.schematic.map(b=>{
    const lines=b.label.split('\n'),lh=11;
    let out=`<rect class="blk ${b.kind}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4"/>`;
    if(b.cells){
      const top=b.y+6+lines.length*lh+4,[cols,rows]=b.cells,gap=4,cw=(b.w-12-(cols-1)*gap)/cols,ch=(b.y+b.h-6-top-(rows-1)*gap)/rows;
      out+=lines.map((line,i)=>`<text class="lbl" x="${b.x+8}" y="${b.y+6+lh*(i+1)-2}">${esc(line)}</text>`).join('');
      for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){const delay=b.wave?(r+col)*.15:(r*cols+col)*.035;out+=`<rect class="cellr" x="${(b.x+6+col*(cw+gap)).toFixed(1)}" y="${(top+r*(ch+gap)).toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" rx="2" style="animation-delay:${delay}s"/>`}
    } else {
      const start=b.y+b.h/2-(lines.length-1)*lh/2+3.5;
      out+=lines.map((line,i)=>`<text class="lbl${i?' muted':''}" x="${b.x+b.w/2}" y="${start+i*lh}" text-anchor="middle">${esc(line)}</text>`).join('');
    }
    return out;
  }).join('');
  const described=c.schematic.map(b=>b.label.replace(/\n/g,', ')).join('; ');
  return `<svg viewBox="0 0 320 240" role="img" aria-labelledby="chip-svg-title" aria-describedby="chip-legend"><title id="chip-svg-title">${esc(c.name)} teaching schematic. Regions: ${esc(described)}.</title>${blocks}</svg>`;
}
const compareRows=[['Also a graphics chip?','graphics'],['Who designs it; buy or rent?','designer'],['Software path','software'],['Which lab in this atlas stands on it','labs']];
$('#chip-compare').innerHTML=`<p class="eyebrow">One comparison</p><table><caption class="small">Block counts in the drawings are roles, not core counts or speed. A school laptop NPU is a different, much smaller machine than any data-center chip here. A Cloud TPU is not the Tensor chip in a Pixel phone.</caption><thead><tr><th scope="col">Question</th>${chipList.map(([id,c])=>`<th scope="col" data-col="${id}">${c.name}</th>`).join('')}</tr></thead><tbody>${compareRows.map(([q,k])=>`<tr><th scope="row">${q}</th>${chipList.map(([id,c])=>`<td data-col="${id}">${c.compare[k]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function showChip(id) {
  const c=ATLAS.chips[id];
  document.querySelectorAll('[data-chip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chip===id)));
  $('#chip-caption').textContent=c.caption;$('#chip-legend').textContent=c.legend;
  $('#chip-drawing').className='chip-drawing '+id;$('#chip-drawing').innerHTML=chipSVG(id,c);
  $('#chip-detail').innerHTML=`<p class="eyebrow">${c.name}</p><h3>${c.title}</h3><p>${c.summary}</p><h4>What it offers</h4><p>${c.strength}</p><h4>What to check</h4><p>${c.constraint}</p><h4>Where the memory sits</h4><p>${c.memory} <a href="#prompt">Try the memory lab ↓</a></p><div class="detail-note"><h4>Connect it to a real system</h4><p>${c.example}</p></div><p class="small">${c.sources?c.sources.map(s=>sourceLink(s,sources.get(s)[1])).join(' · '):sourceLink(c.source)}</p>`;
  document.querySelectorAll('#chip-compare [data-col]').forEach(cell=>cell.classList.toggle('is-col',cell.dataset.col===id));
}
$('#chip-controls').addEventListener('click',event=>{const b=event.target.closest('[data-chip]');if(b)showChip(b.dataset.chip)});showChip('gpu');
let locationMode='local',step=0;
const paths={
  local:[
    ['Your app','Begin with the interface','A locally configured application receives input on your device. This diagram assumes model execution stays local and optional network tools are disabled. Local processing alone does not establish a complete privacy policy.'],
    ['Tokenizer','Turn text into tokens','The tokenizer converts text into model-specific units and IDs. Tokens may represent words, word pieces, punctuation, or other patterns; they are not simply one token per word.'],
    ['Weights + compute','Process the context','The runtime loads a compatible model, then uses a supported compute backend. Prefill processes input tokens and builds intermediate state such as a KV cache.'],
    ['Token loop','Generate incrementally','The model computes possible next tokens. A decoding method chooses a token, and the system repeats with the growing context. Ordinary inference does not update the model weights.'],
    ['Your screen','Return an output','Generated tokens become displayed text. Fluent language is not evidence that the answer is true. Evaluate the output against the task and appropriate sources.']
  ],
  cloud:[
    ['Your app','Begin with the interface','The interface may run on your device while the model runs elsewhere. The company providing the interface need not be the company that trained the model.'],
    ['Network request','Cross the device boundary','The application sends a request to a remote service. Data handling, retention, and access depend on the provider, account, settings, and contract. This schematic does not assert a specific vendor policy.'],
    ['Remote compute','Process on a server','The service tokenizes input and runs the model on remote infrastructure. GPUs or other accelerators may be involved; the exact hardware is not established by the app’s brand.'],
    ['Token loop','Generate on the server','The model produces tokens incrementally, often streamed back to the app. Server-side processing and the network both affect the experience; this animation is not a latency benchmark.'],
    ['Your screen','Return an output','The application displays the result. Browsing, retrieval, and tool use are additional systems that may add other data paths. A fluent answer still needs evaluation.']
  ]
};
function renderPrompt() {
  $('#local').setAttribute('aria-pressed',String(locationMode==='local'));$('#cloud').setAttribute('aria-pressed',String(locationMode==='cloud'));
  $('#boundary').textContent=locationMode==='local'?'DEVICE BOUNDARY / MODEL EXECUTION STAYS ON DEVICE IN THIS EXAMPLE':'DEVICE → NETWORK → REMOTE SERVICE → DEVICE';
  $('#pipeline').innerHTML=paths[locationMode].map((s,i)=>`<button data-step="${i}" aria-pressed="${step===i}" aria-label="Step ${i+1}: ${s[0]}"><span class="step-index">0${i+1}</span><span class="step-name">${s[0]}</span></button>`).join('');
  const s=paths[locationMode][step];$('#step-detail').innerHTML=`<p class="eyebrow">${locationMode==='local'?'Local':'Cloud'} inference / Step ${step+1} of 5</p><h3>${s[1]}</h3><p>${s[2]}</p><p class="small">Technical reading: ${sourceLink('generation','Text generation')} · ${sourceLink('cache','KV caching')} · ${sourceLink('inference','Prefill and decoding')}</p>`;
  $('#next-step').textContent=step===4?'Restart path ↺':'Next step →';
}
$('#local').addEventListener('click',()=>{locationMode='local';step=0;renderPrompt()});$('#cloud').addEventListener('click',()=>{locationMode='cloud';step=0;renderPrompt()});
$('#next-step').addEventListener('click',()=>{step=(step+1)%5;renderPrompt()});
$('#pipeline').addEventListener('click',event=>{const b=event.target.closest('[data-step]');if(b){step=Number(b.dataset.step);renderPrompt();$('#pipeline').querySelector(`[data-step="${step}"]`).focus()}});renderPrompt();
function memoryBudget() {
  const params=Number($('#parameters').value),bits=Number($('#precision').value),capacity=Number($('#memory').value),reserve=Number($('#reserve').value),runtime=Number($('#runtime').value);
  const weights=params*bits/8*1.1,used=weights+reserve+runtime,free=Math.max(0,capacity-used),over=used>capacity;
  $('#reserve-output').textContent=reserve+' GB';$('#runtime-output').textContent=runtime+' GB';
  $('#fit-badge').textContent=over?'Over budget':'Within budget';$('#fit-badge').className=over?'over':'';
  $('#memory-total').textContent=`${used.toFixed(1)} GB assumed / ${capacity} GB pool`;
  const parts=[['weights','Weights + 10% allowance',weights],['runtime','Runtime + context',runtime],['reserve','OS + other apps',reserve],['free','Unallocated',free]];
  const denominator=Math.max(capacity,used);
  $('#memory-bar').innerHTML=parts.map(([cls,name,value])=>`<span class="memory-segment ${cls}" style="width:${value/denominator*100}%" title="${name}: ${value.toFixed(1)} GB"></span>`).join('');
  $('#memory-bar').setAttribute('aria-label',parts.map(([,name,value])=>`${name}: ${value.toFixed(1)} GB`).join('; '));
  $('#memory-key').innerHTML=parts.map(([cls,name,value])=>`<span class="key-item"><i class="swatch ${cls}" aria-hidden="true"></i>${name}: ${value.toFixed(1)} GB</span>`).join('');
  $('#memory-verdict').textContent=over?`This configuration exceeds the pool by ${(used-capacity).toFixed(1)} GB under these assumptions. Try fewer parameters, lower weight precision, or a larger memory pool. Bar segments are scaled to total demand when over budget.`:`There is ${free.toFixed(1)} GB of headroom under these assumptions. This is a memory-budget result, not a compatibility, speed, or answer-quality guarantee.`;
}
for(const id of ['parameters','precision','memory','reserve','runtime']) $('#'+id).addEventListener('input',memoryBudget);
$('#reset-lab').addEventListener('click',()=>{for(const [id,value] of Object.entries({parameters:8,precision:4,memory:32,reserve:6,runtime:4}))$('#'+id).value=value;memoryBudget()});memoryBudget();
/* Read the scoreboard: a lab's own benchmark figure beside an independent run of the same test. */
const SB=ATLAS.scoreboard;
const signed=n=>(n>0?'+':n<0?'−':'±')+Math.abs(n).toFixed(1);
$('#score-controls').innerHTML=SB.rows.map(r=>`<button data-score="${r.id}" aria-pressed="false">${r.name}</button>`).join('');
function scorePlot(selectedId) {
  const W=640,rowH=34,top=30,left=150,right=24,H=top+SB.rows.length*rowH+6,min=40,max=80;
  const x=v=>(left+(v-min)/(max-min)*(W-left-right)).toFixed(1);
  let out=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="score-svg-title" aria-describedby="score-caption"><title id="score-svg-title">Terminal-Bench 4.1. Each model’s lab figure beside an independent run. The table below lists every value.</title>`;
  out+=[40,50,60,70,80].map(t=>`<line class="sb-grid" x1="${x(t)}" x2="${x(t)}" y1="${top-8}" y2="${H-4}"/><text class="sb-tick" x="${x(t)}" y="${top-14}" text-anchor="middle">${t}%</text>`).join('');
  SB.rows.forEach((r,i)=>{
    const y=top+i*rowH+rowH/2;
    out+=`<g class="sb-row">${r.id===selectedId?`<rect class="sb-band" x="4" y="${y-rowH/2+2}" width="${W-8}" height="${rowH-4}" rx="6"/>`:''}<text class="sb-name" x="${left-14}" y="${y+4}" text-anchor="end">${r.name}</text>`;
    if(r.indep)out+=`<line class="sb-gap" x1="${x(r.claim.v)}" x2="${x(r.indep.v)}" y1="${y}" y2="${y}"/>`;
    out+=`<circle class="sb-claim" cx="${x(r.claim.v)}" cy="${y}" r="7"/>${r.indep?`<circle class="sb-indep" cx="${x(r.indep.v)}" cy="${y}" r="6"/>`:`<text class="sb-tick" x="${(Number(x(r.claim.v))+14).toFixed(1)}" y="${y+4}">no independent run</text>`}</g>`;
  });
  return out+'</svg>';
}
function showScore(id) {
  const r=SB.rows.find(row=>row.id===id);
  document.querySelectorAll('[data-score]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.score===id)));
  $('#score-plot').innerHTML=scorePlot(id);
  const used=[...new Set([r.claim.source].concat(r.indep?[r.indep.source]:[],r.also||[]))];
  $('#score-detail').innerHTML=`<p class="eyebrow">${r.lab}</p><h3>${r.name}</h3><div class="score-pair"><div><span class="score-num claim">${r.claim.v}%</span><h4>Lab’s own figure</h4><p class="small">${r.claim.who}. ${r.claim.setting}</p></div><div><span class="score-num indep">${r.indep?r.indep.v+'%':'None'}</span><h4>Independent run</h4><p class="small">${r.indep?`${r.indep.who}. ${r.indep.setting}`:'None published by December 22, 2026.'}</p></div></div>${r.indep?`<p class="score-gap">Independent run minus lab figure: <strong>${signed(r.indep.v-r.claim.v)} points</strong></p>`:''}<div class="detail-note"><h4>Read it carefully</h4><p>${r.note}</p></div><p class="small">${used.map(s=>sourceLink(s,sources.get(s)[1])).join(' · ')}</p>`;
}
$('#score-controls').addEventListener('click',event=>{const b=event.target.closest('[data-score]');if(b)showScore(b.dataset.score)});showScore('opus-56');
$('#score-table').innerHTML=`<p class="eyebrow">Every value in the drawing</p><table><caption class="small">Terminal-Bench 4.1, percent of tasks passed. Settings differ between rows and between columns; the detail panel above names them for each model. Checked December 22, 2026.</caption><thead><tr><th scope="col">Model</th><th scope="col">Lab’s own figure</th><th scope="col">Independent run</th><th scope="col">Difference</th></tr></thead><tbody>${SB.rows.map(r=>`<tr><th scope="row">${r.name}</th><td>${r.claim.v}% · ${r.claim.who} · ${sourceLink(r.claim.source,'Source ↗')}</td><td>${r.indep?`${r.indep.v}% · ${r.indep.who} · ${sourceLink(r.indep.source,'Source ↗')}`:'None published'}</td><td>${r.indep?signed(r.indep.v-r.claim.v):'—'}</td></tr>`).join('')}</tbody></table>`;
$('#agent-bars').innerHTML=SB.agents.map(a=>{const total=a.mix[0]+a.mix[1]+a.mix[2],kinds=['lab pages','independent evaluators','second-hand reports'];return `<div class="agent-row"><div class="agent-name"><strong>${a.name}</strong><span class="small">${a.figures.toLocaleString('en-US')} figures · ${total} sources · last run ${a.compiled}</span></div><div class="agent-bar" role="img" aria-label="${a.name}: ${a.mix.map((n,i)=>`${n} ${kinds[i]}`).join(', ')}">${['lab','ind','sec'].map((k,i)=>a.mix[i]?`<span class="seg ${k}" style="width:${a.mix[i]/total*100}%"></span>`:'').join('')}</div><p class="small agent-read">${a.read}</p></div>`}).join('');
$('#agent-note').innerHTML=`${SB.agentNote} ${sourceLink('benchmark-atlas','Frontier Benchmark Atlas hub ↗')} · <a href="archive/2026-10-14/#scoreboard">October scoreboard (archived)</a>`;
const explanations={score:{right:'Yes. Effort level, harness, trial count, and benchmark version all move a score, and these two runs differ in more than one of them. GPT-6.3 Astra’s independent run came in above OpenAI’s own figure, so a gap does not always point toward exaggeration. Compare like with like before drawing a conclusion.',wrong:'Try again. Check how each number was produced before judging either one. Select Claude Opus 5.6 above to see what each run used, then compare GPT-6.3 Astra, where the independent run is higher.'},company:{right:'Yes. Google DeepMind was formed in April 2023 by combining DeepMind and Google Brain. It belongs within Google’s wider ecosystem.',wrong:'Try again. Google DeepMind is an AI research organization within Google. Open its company node and compare the 2023 milestones.'},chip:{right:'Yes. Hardware is useful when the model, supported operations, runtime, and memory align. A headline TOPS figure does not resolve those questions.',wrong:'Try again. Having an NPU does not automatically make every LLM compatible. Inspect the NPU schematic’s “What to check” explanation.'},memory:{right:'Yes. Quantization reduces weight storage, but effects on quality depend on the model, quantization method, and task. Test the behavior you need.',wrong:'Try again. A smaller representation can change behavior. The memory lab shows storage tradeoffs; it does not certify answer quality.'}};
const completed=new Set();
function renderProgress(){$('#progress').textContent=`${completed.size} of ${Object.keys(explanations).length} distinctions explored. Progress lasts for this page session.`}
document.querySelectorAll('[data-question]').forEach(group=>group.addEventListener('click',event=>{
  const b=event.target.closest('[data-answer]');if(!b)return;
  const id=group.dataset.question,right=b.dataset.answer==='right';
  group.querySelectorAll('button').forEach(button=>{button.classList.remove('selected-right','selected-wrong');button.setAttribute('aria-pressed','false')});
  b.classList.add(right?'selected-right':'selected-wrong');b.setAttribute('aria-pressed','true');$('#'+id+'-feedback').textContent=explanations[id][right?'right':'wrong'];
  if(right)completed.add(id);renderProgress();
}));
$('#reset-questions').addEventListener('click',()=>{completed.clear();document.querySelectorAll('[data-answer]').forEach(b=>{b.classList.remove('selected-right','selected-wrong');b.setAttribute('aria-pressed','false')});for(const id of Object.keys(explanations))$('#'+id+'-feedback').textContent='Choose an answer to test the distinction.';renderProgress()});
$('#source-list').className='source-list';$('#source-list').innerHTML=ATLAS.sources.map(s=>`<div class="source-item">${sourceLink(s[0],s[1]+' ↗')}<p>${s[3]}</p></div>`).join('');
let motionOn=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function setMotion(){document.body.classList.toggle('motion-off',!motionOn);$('#motion').setAttribute('aria-pressed',String(motionOn));$('#motion').textContent='Motion: '+(motionOn?'on':'off')}
$('#motion').addEventListener('click',()=>{motionOn=!motionOn;setMotion()});setMotion();$('#print').addEventListener('click',()=>window.print());
