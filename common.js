/* Dữ liệu của trang unit nằm trong file unitN.html (window.UNIT); danh sách unit và link chung nằm trong config.js */
const PAGES={}, LINKS={}, ITEMS={}, WRITING={}, TRANS={}, KEYS={}, SAMPLES={}, WKEY={}, WPDF={};
(function(){const U=window.UNIT; if(!U) return; const n=U.n;
  LINKS[n]=U.links||{}; ITEMS[n]={practiceL:U.practiceL||[],practiceR:U.practiceR||[]};
  if(U.writing&&U.writing.length) WRITING[n]=U.writing; if(U.audio&&U.audio.length) TRANS[n]=U.audio; if(U.keys&&U.keys.length) KEYS[n]=U.keys; if(U.sample&&U.sample.length) SAMPLES[n]=U.sample; if(U.wkey&&U.wkey.length) WKEY[n]=U.wkey; if(U.wpdf&&U.wpdf.pages&&U.wpdf.pages.length) WPDF[n]=U.wpdf;})();
// Mỗi mục: t = tên nút, u = link. Có thể thêm/bớt nút trong từng nhóm.
const L = (t)=>({t,u:""});
const SECTIONS = [
  {k:"coursebook",t:"Coursebook",d:"Bài tập luyện skill làm trên lớp.",items:[L("Mở coursebook (PDF)")]},
  {k:"vocab",t:"Từ vựng & bài tập ở nhà",d:"Học trước khi đến lớp.",items:[L("Danh sách và bài tập từ vựng (PDF)"),L("Danh sách và bài tập từ vựng (làm online)")]},
  {k:"speaking",t:"Speaking",d:"Luyện nói Part 1, 2, 3 theo chủ đề của unit. Không cần mật khẩu.",items:[L("Luyện Speaking")]},
  {k:"practice",t:"Luyện thêm Reading & Listening",d:"Bài tập làm thêm ngoài giờ học.",groups:true,items:[]},
  {k:"audio",t:"Transcripts & Audio",d:"Dùng để đối chiếu sau khi làm bài Listening.",items:[],player:true},
  {k:"keys",t:"Đáp án",d:"Chỉ xem sau khi đã làm xong bài.",items:[],keys:true},
  {k:"writing",t:"Writing trong tuần",d:"Bài làm của các bạn và bài đã sửa.",items:[L("Bài làm"),L("Bài sửa")]}
];
// ====== HẾT PHẦN CHỈNH SỬA ======

const $ = id => document.getElementById(id);
/* ===== Khóa bằng mật khẩu: đáp án, transcript, đáp án Writing được mã hóa AES-GCM trong file unitN.html và thư mục enc/. Mật khẩu đúng mới giải mã được. ===== */
const LKI='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const lockBox=(what)=>`<div class="lockbox" data-lk><span class="lki">${LKI}</span><div class="lkt"><b>Cần mật khẩu để xem ${what}</b><small>Nhập mật khẩu do giáo viên cung cấp.</small></div><div class="lkf"><input type="password" class="lkp" placeholder="Mật khẩu" autocomplete="current-password" aria-label="Mật khẩu"><button type="button" class="btn" data-lk-go>Mở khóa</button></div><p class="lkerr" role="alert" hidden></p></div>`;
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64e=u=>btoa(String.fromCharCode(...u));
let LK=null, LKBUSY=false;
const hasSub=()=>!!(window.crypto&&crypto.subtle);
async function lkDecrypt(key,buf){ const u=new Uint8Array(buf); return crypto.subtle.decrypt({name:"AES-GCM",iv:u.slice(0,12)},key,u.slice(12)); }
async function lkVerify(key){ try{ await lkDecrypt(key,b64d(LOCK.chk)); return true; }catch(e){ return false; } }
async function lkFromPw(pw){
  const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:b64d(LOCK.salt),iterations:LOCK.iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},true,["decrypt"]);
}
function applyPayload(U,P){
  const n=U.n; U.enc=null;
  if(P.keys) KEYS[n]=P.keys;
  if(P.wkey) WKEY[n]=P.wkey;
  if(P.wpdf) WPDF[n]=P.wpdf;
  (U.audio||[]).forEach(a=>{ const t=(P.tr||{})[a.id]; if(t) Object.assign(a,t); });
}
async function lkUnlockUnit(){
  const U=window.UNIT; if(!U||!U.enc||!LK) return;
  const buf=await lkDecrypt(LK,b64d(U.enc));
  applyPayload(U,JSON.parse(new TextDecoder().decode(buf)));
}
async function lkImages(){
  const els=[...document.querySelectorAll("img[data-enc]")];
  await Promise.all(els.map(async im=>{
    try{
      const p=im.dataset.enc; const r=await fetch("enc/"+p+".enc"); if(!r.ok) throw 0;
      const buf=await lkDecrypt(LK,await r.arrayBuffer());
      const type=/\.png$/i.test(p)?"image/png":"image/jpeg";
      im.src=URL.createObjectURL(new Blob([buf],{type})); im.removeAttribute("data-enc"); im.classList.add("ld");
    }catch(e){ im.alt="Không tải được ảnh"; }
  }));
}
function lkSaveKey(){ try{ crypto.subtle.exportKey("raw",LK).then(k=>sessionStorage.setItem("ch_k",b64e(new Uint8Array(k)))); }catch(e){} }
async function lkRestore(){
  let k=null; try{ k=sessionStorage.getItem("ch_k"); }catch(e){}
  if(!k||!hasSub()) return false;
  try{
    const key=await crypto.subtle.importKey("raw",b64d(k),"AES-GCM",true,["decrypt"]);
    if(await lkVerify(key)){ LK=key; return true; }
  }catch(e){}
  try{ sessionStorage.removeItem("ch_k"); }catch(e){}
  return false;
}
function lkAfter(){
  show(CUR); lkImages();
  let f=$("footLk"); if(!f){ f=document.createElement("p"); f.className="foot"; f.id="footLk"; f.innerHTML='<button type="button" id="relock">Khóa lại đáp án</button>'; document.querySelector(".wrap").appendChild(f); }
  f.hidden=!LK;
}
async function lkSubmit(box){
  if(LKBUSY) return; const err=box.querySelector(".lkerr"), inp=box.querySelector(".lkp"), go=box.querySelector("[data-lk-go]");
  const pw=inp.value; err.hidden=true; if(!pw){ err.textContent="Bạn chưa nhập mật khẩu."; err.hidden=false; return; }
  if(!hasSub()){ err.textContent="Trình duyệt này không hỗ trợ giải mã. Hãy mở trang bằng https hoặc dùng Chrome/Safari bản mới."; err.hidden=false; return; }
  LKBUSY=true; go.disabled=true; go.textContent="Đang kiểm tra…";
  try{
    const key=await lkFromPw(pw);
    if(!(await lkVerify(key))){ err.textContent="Mật khẩu chưa đúng. Bạn thử lại nhé."; err.hidden=false; inp.select(); }
    else{ LK=key; lkSaveKey(); await lkUnlockUnit(); lkAfter(); return; }
  }catch(e){ err.textContent="Có lỗi khi giải mã. Bạn tải lại trang rồi thử lại."; err.hidden=false; }
  finally{ LKBUSY=false; if(go.isConnected){ go.disabled=false; go.textContent="Mở khóa"; } }
}
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-lk-go]"); if(g){ lkSubmit(g.closest("[data-lk]")); return; }
  if(e.target.id==="relock"){ try{ sessionStorage.removeItem("ch_k"); }catch(x){} location.reload(); }
});
document.addEventListener("keydown",e=>{ if(e.key==="Enter"&&e.target.classList&&e.target.classList.contains("lkp")){ e.preventDefault(); lkSubmit(e.target.closest("[data-lk]")); } });

const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const url = (n,k,i,d) => ((LINKS[n]||{})[k]||[])[i] || d || "";
const btn = (href,label) => href ? `<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : `<span class="btn off">${label} (sắp cập nhật)</span>`;

$("nav").innerHTML = `<button data-u="0"><b>Trang chủ</b><small>Tổng quan khóa học</small></button>` +
  UNITS.map(u=>`<button data-u="${u.n}"><b>Unit ${u.n}</b><small>${esc(u.name)}</small></button>`).join("");

function tags(u){
  const t=[];
  if(u.l) t.push(`<span class="tag"><b>Listening:</b> ${esc(u.l)}</span>`);
  if(u.r) t.push(`<span class="tag"><b>Reading:</b> ${esc(u.r)}</span>`);
  return t.length ? `<div class="tags">${t.join("")}</div>` : `<p class="sub">Dạng bài Listening và Reading sẽ được cập nhật.</p>`;
}
function renderHome(){
  $("main").innerHTML = `<div class="card"><h2>Chọn unit để vào học</h2><p class="sub">Mỗi unit có coursebook, từ vựng, bài luyện thêm, audio, đáp án và bài Writing.</p>
  <div class="units">${UNITS.map(u=>`<button data-u="${u.n}"><b>Unit ${u.n}</b><br><span class="desc">${esc(u.name)}</span></button>`).join("")}</div></div>`;
}
const WCRIT=[["tr","Task Response"],["cc","Coherence &amp; Cohesion"],["lr","Lexical Resource"],["gra","Grammatical Range &amp; Accuracy"]];
const wov=s=>Math.round((s.tr+s.cc+s.lr+s.gra)/4*2)/2;
const wcut=s=>s.replace(/^(\.{3}|…)\s*/,"").replace(/\s*(\.{3}|…)$/,"");
function wsections(c){
  const ps=c.essay.map(t=>({t,m:[]})),extra=[];
  c.errors.forEach(err=>{
    const o=wcut(err.orig),f=wcut(err.fix);let hit=false;
    if(o)for(const p of ps){const s=p.t.indexOf(o);if(s<0)continue;const x=s+o.length;if(p.m.some(m=>s<m.x&&x>m.s))continue;p.m.push({s,x,f,err});hit=true;break;}
    if(!hit)extra.push(err);
  });
  ps.forEach((p,i)=>{
    p.m.sort((a,b)=>a.s-b.s);let pos=0,o="",k="";
    p.m.forEach(m=>{o+=esc(p.t.slice(pos,m.s))+"<mark>"+esc(p.t.slice(m.s,m.x))+"</mark>";k+=esc(p.t.slice(pos,m.s))+esc(m.f);pos=m.x});
    p.orig=o+esc(p.t.slice(pos));p.fixed=k+esc(p.t.slice(pos));
    p.label=i===0?"Introduction":(i===ps.length-1&&/^(In conclusion|At the end|All in all|To conclude)/i.test(p.t))?"Conclusion":"Body Paragraph "+i;
  });
  return {ps,extra};
}
const wnote=e=>`<li><b>“${esc(e.orig)}”</b>: ${esc(e.note)}.<div class="desc" style="margin:3px 0 0">Sửa thành: <span style="color:var(--ink)">${esc(e.fix)}</span></div></li>`;
const wsent=t=>t.split(/(?<=[.!?])\s+(?=[A-Z‘“(])/).map(x=>x.trim()).filter(Boolean);
document.addEventListener("click",e=>{const b=e.target.closest(".pb");if(!b)return;const w=b.closest(".wbody"),on=b.getAttribute("aria-expanded")!=="true";w.querySelectorAll(".pb").forEach(x=>x.setAttribute("aria-expanded","false"));w.querySelectorAll(".pc").forEach(p=>p.hidden=true);if(on){b.setAttribute("aria-expanded","true");const p=w.querySelector('.pc[data-i="'+b.dataset.i+'"]');p.hidden=false;p.scrollIntoView({block:"nearest",behavior:"smooth"});}});
function wcand(c){
  const {ps,extra}=wsections(c),s=c.scores,wc=c.essay.join(" ").split(/\s+/).length;
  return `<details class="wc"><summary>${esc(c.name)} <span class="band">Band ${wov(s).toFixed(1)}</span><span class="cr">${wc} từ</span></summary><div class="wbody">
  <div class="wl">Nhận xét theo tiêu chí (bấm vào ô để đọc)</div><div class="crt">${WCRIT.map(([k,l])=>`<button type="button" class="cb" aria-expanded="false" data-k="${k}" title="${l}">${k.toUpperCase()} <b>${s[k]}</b></button>`).join("")}</div>${WCRIT.map(([k,l])=>`<div class="cp" data-k="${k}" hidden><div class="ch"><b>${l}</b><span class="band">Band ${s[k]}</span></div><p class="cd">${esc(c.feedback[k].descriptor)}</p><ul class="cl">${wsent(c.feedback[k].text).map(t=>`<li>${esc(t)}</li>`).join("")}</ul></div>`).join("")}
  <div class="wl">Bài làm của học sinh (bấm vào từng đoạn để xem lỗi và bản sửa)</div><div class="pg4">${ps.map((p,i)=>`<button type="button" class="pb" aria-expanded="false" data-i="${i}"><span class="pt">${p.label}${p.m.length?` · ${p.m.length} lỗi`:""}</span><span class="px">${p.orig}</span></button>`+`<div class="pc" data-i="${i}" hidden><h4>${p.label} – lỗi và bản sửa</h4>${p.m.length?`<ol class="wn">${p.m.map(m=>wnote(m.err)).join("")}</ol><div class="rw"><span>Đoạn đã sửa</span><p>${p.fixed}</p></div>`:`<p class="desc" style="margin:0">Đoạn này không có lỗi được đánh dấu.</p>`}</div>`).join("")}</div>
  ${extra.length?`<h4>Ghi chú khác</h4><ol class="wn">${extra.map(wnote).join("")}</ol>`:""}
  <details class="key"><summary>Toàn bài đã sửa</summary><div class="rw" style="margin-top:10px"><p>${ps.map(p=>p.fixed).join("<br><br>")}</p></div></details></div></details>`;
}
function writingHtml(u){
  return WRITING[u.n].map((q,i)=>`<div class="wq"><div class="qp"><small>Đề ${i+1} · ${esc(q.short)}</small>${esc(q.topic)} <b>${esc(q.ask)}</b></div>${q.candidates.map(wcand).join("")}</div>`).join("");
}
document.addEventListener("click",e=>{const b=e.target.closest(".cb");if(!b)return;const w=b.closest(".wbody"),on=b.getAttribute("aria-expanded")!=="true";w.querySelectorAll(".cb").forEach(x=>x.setAttribute("aria-expanded","false"));w.querySelectorAll(".cp").forEach(p=>p.hidden=true);if(on){b.setAttribute("aria-expanded","true");w.querySelector('.cp[data-k="'+b.dataset.k+'"]').hidden=false;}});

/* ===== Sample Writing: bài mẫu có phân tích. Trong chuỗi t, phần {trong ngoặc nhọn} là mẫu câu (template). ===== */
const SWK={para:"Paraphrase",ov:"Overview",det:"Chi tiết",bg:"Câu dẫn",thesis:"Thesis",outline:"Outline",topic:"Topic sentence",idea1:"Idea 1",exp1:"Explain",ex1:"Example",idea2:"Idea 2",exp2:"Explain",ex2:"Example",idea3:"Idea 3",exp3:"Explain",ex3:"Example",res:"Mini-conclusion",sum:"Summary"};
const swParts=t=>String(t).split(/(\{[^}]*\})/).filter(x=>x!=="").map(x=>x[0]==="{"?`<span class="sp-t">${esc(x.slice(1,-1))}</span>`:esc(x)).join("");
const swWc=t=>String(t).replace(/[{}]/g,"").trim().split(/\s+/).filter(Boolean).length;
const swHead=h=>{const [a,...r]=String(h).split(/\s+[—–]\s+/);return {main:a,sub:r.join(" — ")};};
const swShort=h=>swHead(h).main.replace(/^Body Paragraph/,"Body");
const swRow=s=>`<div class="sp-r sp-k-${esc(s.k)}${/^(exp|ex)\d$/.test(s.k)?" sp-s":""}${/^idea\d$/.test(s.k)?" sp-m":""}"><i class="sp-lb">${SWK[s.k]||""}</i><p>${swParts(s.t)}</p></div>`;
function swMap(p){
  let out="",i=0;const S=p.s;
  while(i<S.length){
    const m=/^(idea|exp|ex)(\d)$/.exec(S[i].k);
    if(m){const num=m[2];let g="";while(i<S.length){const q=/^(idea|exp|ex)(\d)$/.exec(S[i].k);if(!q||q[2]!==num)break;g+=swRow(S[i]);i++;}
      out+=`<div class="sp-g">${g}</div>`;}
    else{out+=swRow(S[i]);i++;}
  }
  return out;
}
function swHtml(w,idx){
  const tot=w.paras.reduce((a,p)=>a+p.s.reduce((b,s)=>b+swWc(s.t),0),0);
  const body=`<div class="sw" data-view="map">${w.fold?"":`<h4 class="sp-title">${esc(w.type)}</h4>`}
    <div class="sp-task${w.img?" has-img":""}"><div class="sp-q"><span class="sp-cap">Đề bài</span><p>${esc(w.question)}</p></div>${w.img?`<img class="swimg" src="${esc(w.img)}" alt="${esc(w.alt||w.type)}" loading="lazy">`:""}</div>
    ${w.note?`<p class="sp-note"><b>Cách đọc bài mẫu.</b> ${esc(w.note).replace(/(Phần )?[Gg]ạch chân đậm/,"Phần tô vàng")}</p>`:""}
    <div class="sp-bar"><div class="sp-seg"><button type="button" class="sp-v on" data-v="map" aria-pressed="true">Phân tích cấu trúc</button><button type="button" class="sp-v" data-v="flow" aria-pressed="false">Đọc liền mạch</button></div>
      <label class="sp-sw"><input type="checkbox" data-sw="tpl" checked><span class="sp-tg"></span>Tô sáng mẫu câu</label><label class="sp-sw sp-fnl"><input type="checkbox" data-sw="fn" checked><span class="sp-tg"></span>Hiện nhãn</label><span class="sp-wc">${tot} từ · ${w.paras.length} đoạn</span></div>
    <div class="sp-nav" role="navigation" aria-label="Nhảy đến đoạn">${w.paras.map((p,i)=>`<button type="button" data-go="${i}">${esc(swShort(p.h))}</button>`).join("")}</div>
    <div class="sp-view sp-map">${w.paras.map((p,i)=>{const h=swHead(p.h);return `<section class="sp-p" data-p="${i}"><header><span class="sp-n">${i+1}</span><div><b>${esc(h.main)}</b>${h.sub?`<small>${esc(h.sub)}</small>`:""}</div><span class="sp-pw">${p.s.reduce((a,s)=>a+swWc(s.t),0)} từ</span></header><div class="sp-pb">${swMap(p)}</div></section>`}).join("")}</div>
    <div class="sp-view sp-flow">${w.paras.map((p,i)=>{const h=swHead(p.h);return `<div class="sp-fh" data-p="${i}">${esc(h.main)}${h.sub?` · ${esc(h.sub)}`:""}</div><p class="sp-fp">${p.s.map(s=>swParts(s.t)).join(" ")}</p>`}).join("")}</div>
    ${w.tpl?`<details class="sp-tpl"${w.fold?"":" open"}><summary>${esc(w.tplTitle||"Mẫu câu dễ dùng")}<small>Bấm vào mẫu câu để chép</small></summary><div class="sp-cards">${w.tpl.map(r=>`<button type="button" class="sp-card" data-copy="${esc(r[0])}"><span class="sp-t">${esc(r[0])}</span><small>${esc(r[1])}</small><em>Đã chép</em></button>`).join("")}</div></details>`:""}</div>`;
  return w.fold?`<details class="swd"><summary><span class="sp-st">${esc(w.type)}</span>${w.tag?`<span class="swtag">${esc(w.tag)}</span>`:""}</summary>${body}</details>`:body;
}
function sampleCard(u){
  const S=SAMPLES[u.n];
  return `<div class="card" id="sample"><h3>Sample Writing</h3><p class="desc">Bài viết mẫu có phân tích cấu trúc và mẫu câu để học theo.${S&&S.some(w=>w.fold)?" Bấm vào từng bài để xem.":""}</p>${S?S.map(swHtml).join(""):`<p class="desc">Sắp cập nhật</p>`}</div>`;
}
document.addEventListener("change",e=>{const i=e.target.closest("input[data-sw]");if(i)i.closest(".sw").classList.toggle("no"+i.dataset.sw,!i.checked);});
document.addEventListener("click",e=>{
  const v=e.target.closest(".sp-v");
  if(v){const w=v.closest(".sw");w.dataset.view=v.dataset.v;w.querySelectorAll(".sp-v").forEach(x=>{const on=x===v;x.classList.toggle("on",on);x.setAttribute("aria-pressed",on)});return;}
  const g=e.target.closest(".sp-nav button");
  if(g){const w=g.closest(".sw");const t=[...w.querySelectorAll('[data-p="'+g.dataset.go+'"]')].find(x=>x.offsetParent);if(t)t.scrollIntoView({behavior:"smooth",block:"start"});return;}
  const c=e.target.closest(".sp-card");
  if(c){const txt=c.dataset.copy;try{navigator.clipboard.writeText(txt).catch(()=>{});}catch(x){}c.classList.add("ok");clearTimeout(c._t);c._t=setTimeout(()=>c.classList.remove("ok"),1200);}
});

/* ===== Đáp án Writing: trong chuỗi, phần {trong ngoặc nhọn} là đáp án (chữ đỏ) ===== */
const wkMark=t=>String(t).split(/(\{[^}]*\})/).filter(x=>x!=="").map(x=>x[0]==="{"?`<span class="ans">${esc(x.slice(1,-1))}</span>`:esc(x)).join("");
function wkTable(b){
  const cell=(c,tag)=>{const o=typeof c==="object"&&c!==null&&!Array.isArray(c)?c:{t:c};return `<${tag}${o.rs?` rowspan="${o.rs}"`:""}${o.cs?` colspan="${o.cs}"`:""}>${wkMark(o.t)}</${tag}>`;};
  return `<div class="wkt"><table>${b.head?`<thead><tr>${b.head.map(h=>cell(h,"th")).join("")}</tr></thead>`:""}<tbody>${b.rows.map(r=>`<tr>${r.map(c=>cell(c,"td")).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function wkBlock(b){
  if(b.k==="h") return `<h5 class="wkh">${esc(b.t)}</h5>`;
  if(b.k==="qa") return `<div class="wkqa">${b.rows.map(r=>`<div><span>${esc(r[0])}</span> <span class="ans">${esc(r[1])}</span></div>`).join("")}</div>`;
  if(b.k==="fill") return `<p class="wkfill">${wkMark(b.t)}</p>`;
  if(b.k==="list") return `<ul class="wkl">${b.items.map(i=>`<li>${wkMark(i)}</li>`).join("")}</ul>`;
  if(b.k==="tbl") return wkTable(b);
  if(b.k==="note") return `<p class="desc">${esc(b.t)}</p>`;
  if(b.k==="sample") return `<div class="wksm"><div class="wksl">${esc(b.label||"Sample answer")}</div>${b.paras.map(p=>Array.isArray(p)?`<p><b>${esc(p[0])}</b><br>${esc(p[1])}</p>`:`<p>${esc(p)}</p>`).join("")}</div>`;
  return "";
}
function wkCard(u){
  const P=WPDF[u.n];
  if(!P&&!WKEY[u.n]&&window.UNIT&&window.UNIT.lk_w) return `<div class="card" id="wlock"><h3>Đáp án Writing</h3><p class="desc">Đáp án và bài mẫu của phần Writing.</p>${lockBox("đáp án Writing")}</div>`;
  if(P) return `<div class="card" id="wpdf"><div class="vh"><h3 style="margin:0">${esc(P.t||"Writing")}</h3>${P.pdf?`<a class="btn" href="${esc(P.pdf)}" target="_blank" rel="noopener" style="text-decoration:none">Tải PDF</a>`:""}</div>${P.d?`<p class="desc" style="margin:8px 0 0">${esc(P.d)}</p>`:""}${P.pages.map((p,i)=>`<img class="pg encimg" alt="${esc(P.t||"Writing")} – trang ${i+1}" data-enc="${esc(p)}">`).join("")}</div>`;
  const W=WKEY[u.n]; if(!W) return "";
  return `<div class="card" id="wkey"><h3>Đáp án Writing</h3><p class="desc">Bấm vào từng bài để xem đáp án. Chữ màu đỏ là đáp án.</p>${W.map(t=>`<details class="wk"><summary>${esc(t.t)}</summary><div class="wkb">${t.prompt?`<div class="swq">${esc(t.prompt)}</div>`:""}${t.img?`<img class="wkimg encimg" data-enc="${esc(t.img)}" alt="${esc(t.alt||t.t)}">`:""}${(t.blocks||[]).map(wkBlock).join("")}</div></details>`).join("")}</div>`;
}
function renderUnit(n){
  const u = UNITS[n-1];
  $("main").innerHTML = `<div class="card"><h2>Unit ${u.n}: ${esc(u.name)}</h2>${tags(u)}</div>` +
    SECTIONS.map(s=>`<div class="card${s.mark?" mark":""}"><h3>${s.t}</h3><p class="desc">${s.d}</p>
      ${s.groups?groupsHtml(u):""}${s.k==="writing"&&WRITING[u.n]?writingHtml(u):""}${s.player?playersHtml(u):""}${s.keys?keysHtml(u):""}<div class="list">${(s.groups||(s.k==="writing"&&WRITING[u.n]))?"":((ITEMS[u.n]||{})[s.k]||s.items).map((it,i)=>{const h=url(u.n,s.k,i,it.u);return `<span class="item">${itemHtml(it,h)}</span>`}).join("")}</div></div>`).join("") + sampleCard(u) + wkCard(u);
}
let TEACHER=false, CUR=0;
function playersHtml(u){
  const T=TRANS[u.n]; if(!T) return `<p class="desc">Sắp cập nhật</p>`;
  return T.map(p=>`<div class="pl" data-id="${p.id}"><h4>${esc(p.title)}</h4>${p.drive?`<a class="btn" href="${esc(p.drive)}" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none">▶ Nghe audio trên Google Drive</a><audio hidden></audio>`:(p.audio?`<audio controls preload="metadata" src="${esc(p.audio)}" style="width:100%"></audio>`:`<p class="desc" style="margin:6px 0 0">Audio sẽ được cập nhật.</p><audio hidden></audio>`)}
  ${(p.ev&&p.lines)?`<button class="evb" data-ev>Hiện vị trí đáp án</button>`:""}${(p.lk&&!p.lines)?lockBox("Transcript và vị trí đáp án"):(p.lines&&p.lines.length)?`<div class="tr">${p.lines.map((l,i)=>`<p class="ln" data-i="${i}">${l[0]?`<b>${l[0]}</b>`:""}<span>${lt(l[1],p.ev,i)}</span></p>`).join("")}</div>`:`<p class="desc" style="margin:8px 0 0">Transcript sẽ được cập nhật.</p>`}
  ${TEACHER&&p.lines&&p.lines.length?`<div class="tt"><b>Chế độ canh thời gian</b><br>Nghe audio và bấm phím M (hoặc nút Đánh dấu) đúng lúc mỗi câu bắt đầu. Dòng viền nét đứt là dòng sẽ được đánh dấu tiếp theo.
  <div class="top" style="margin-top:10px"><button class="btn" data-a="mark">Đánh dấu (M)</button><button class="btn" data-a="undo">Hoàn tác</button><button class="btn" data-a="reset">Làm lại</button><button class="btn" data-a="out">Hiện mốc để gửi</button></div><textarea readonly></textarea></div>`:""}</div>`).join("");
}
function initPlayers(n){
  (window._iv||[]).forEach(clearInterval); window._iv=[];
  const T=TRANS[n]||[];
  if(!window._kd){window._kd=1;document.addEventListener("keydown",e=>{if(TEACHER&&e.key.toLowerCase()==="m"&&!/TEXTAREA|INPUT/.test(e.target.tagName)&&window._cur){e.preventDefault();window._cur.mark();}});}
  document.querySelectorAll(".pl").forEach(box=>{
    const p=T.find(x=>x.id===box.dataset.id), a=box.querySelector("audio"), tr=box.querySelector(".tr")||document.createElement("div"), els=[...box.querySelectorAll(".ln")];
    let ts=(!TEACHER&&p.times)?p.times.slice():[], act=-2;
    const hl=(force)=>{
      const t=a.currentTime; let k=-1;
      for(let i=0;i<ts.length;i++){ if(ts[i]<=t) k=i; else break; }
      if(k!==act||force){
        act=k; els.forEach((e,i)=>{e.classList.toggle("on",i===k);e.classList.toggle("next",TEACHER&&i===ts.length);});
        if(k>=0&&!a.paused) tr.scrollTo({top:els[k].offsetTop-tr.clientHeight/3,behavior:"smooth"});
      }
      tr.classList.toggle("synced",ts.length>0);
    };
    window._iv.push(setInterval(hl,150));
    els.forEach((e,i)=>e.addEventListener("click",()=>{ if(ts[i]!=null){a.currentTime=ts[i];a.play();} }));
    a.addEventListener("play",()=>{window._cur=ctl;});
    const ctl={mark(){ if(ts.length<els.length){ts.push(+a.currentTime.toFixed(2));hl(true);} }};
    box.querySelectorAll("[data-a]").forEach(b=>b.addEventListener("click",()=>{
      window._cur=ctl; const x=b.dataset.a;
      if(x==="mark") ctl.mark();
      if(x==="undo"){ts.pop();hl(true);}
      if(x==="reset"){ts=[];hl(true);}
      if(x==="out"){const o=box.querySelector("textarea");o.value=JSON.stringify({id:p.id,times:ts});o.select();}
    }));
    const eb=box.querySelector("[data-ev]");
    if(eb) eb.addEventListener("click",()=>{const on=tr.classList.toggle("showev");eb.textContent=on?"Ẩn vị trí đáp án":"Hiện vị trí đáp án";});
    hl(true);
  });
}
function keysHtml(u){
  const K=KEYS[u.n]; if(!K) return window.UNIT&&window.UNIT.lk_keys?lockBox("đáp án"):`<p class="desc">Sắp cập nhật</p>`;
  return K.map(k=>`<details class="key"><summary>${esc(k.t)}</summary>${k.note?`<p class="desc" style="margin:8px 0 0">${esc(k.note)}</p>`:""}<ol${k.s?` start="${k.s}"`:""} class="${k.a.some(x=>x.e)?"one ":""}${k.a.some(x=>x.q)?"lbl":""}">${k.a.map(x=>`<li>${x.q?`<span class="qn2">${esc(x.q)}</span>`:""}<b>${esc(x.m)}</b>${x.alt.length?` <span class="alt">/ ${esc(x.alt.join(" / "))}</span>`:""}${x.e?`<div class="alt ev2">${esc(x.e)}</div>`:""}</li>`).join("")}</ol></details>`).join("");
}
function lt(text,ev,i){
  const m=(ev||[]).filter(e=>e[0]===i).map(e=>({s:text.indexOf(e[1]),l:e[1].length,q:e[2]})).filter(x=>x.s>=0).sort((a,b)=>a.s-b.s);
  let o="",p=0; m.forEach(x=>{o+=esc(text.slice(p,x.s))+`<mark class="ev">${esc(text.substr(x.s,x.l))}<sup>Q${x.q}</sup></mark>`;p=x.s+x.l});
  return o+esc(text.slice(p));
}
function itemHtml(it,h){
  if(!h) return `<span>${it.t}: sắp cập nhật</span>`;
  if(/^Audio/.test(it.t)) return `<div class="aud"><b>${it.t}</b><audio controls preload="none" src="${esc(h)}"></audio></div>`;
  if(h.indexOf("/_blob/")===0) return `<a href="${esc(h)}" data-pdf="${esc(h)}" data-t="${esc(it.t)}">${it.t}</a>`;
  return `<a href="${esc(h)}" target="_blank" rel="noopener">${it.t}</a>`;
}
function openPdf(src,title){
  const old=$("viewer"); if(old) old.remove();
  const v=document.createElement("div"); v.className="card"; v.id="viewer";
  v.innerHTML=`<div class="vh"><b>${title}</b><span><button class="btn" id="dl">Tải về</button> <button class="btn" id="cl">Đóng</button></span></div><p class="desc" style="margin:8px 0 0">Cuộn xuống để xem hết tài liệu.</p>${PAGES[src]?PAGES[src].map(p=>`<img class="pg" loading="lazy" alt="${title}" src="${p}">`).join(""):`<iframe title="${title}" src="${src}"></iframe>`}`;
  $("main").prepend(v); v.scrollIntoView({block:"start"});
  $("cl").onclick=()=>v.remove();
  $("dl").onclick=()=>window.open(src,"_blank");
}
document.addEventListener("click",e=>{if(e.target.id==="tm"){TEACHER=!TEACHER;e.target.textContent=TEACHER?"Tắt chế độ canh thời gian":"Chế độ canh thời gian (giáo viên)";show(CUR);return;} const a=e.target.closest("a[data-pdf]"); if(a){e.preventDefault(); openPdf(a.dataset.pdf,a.dataset.t);}});
function groupsHtml(u){
  return [["Listening","practiceL"],["Reading","practiceR"]].map(([name,k])=>{
    const its=(ITEMS[u.n]||{})[k]||[];
    const rows=its.length?its.map((it,i)=>{const h=url(u.n,k,i,it.u),t=it.t.replace(/^(Listening|Reading):\s*/,"");
      return `<li>${h?`<a href="${esc(h)}" target="_blank" rel="noopener">${t}</a>`:`<span>${t}: sắp cập nhật</span>`}</li>`}).join(""):`<li><span>Sắp cập nhật</span></li>`;
    return `<h4>${name}</h4><ul class="plain">${rows}</ul>`;
  }).join("");
}
function show(n){
  n = Number(n)||0;
  document.querySelectorAll("#nav button").forEach(b=>b.setAttribute("aria-current", String(Number(b.dataset.u)===n)));
  CUR=n; if(n){renderUnit(n);initPlayers(n);} else renderHome();
  window.scrollTo({top:0});
}
document.addEventListener("click",e=>{const b=e.target.closest("button[data-u]"); if(b){const n=Number(b.dataset.u)||0; if(n!==CUR) location.href=n?"unit"+n+".html":"index.html";}});
show(window.UNIT?window.UNIT.n:0);
if(window.UNIT&&window.UNIT.enc&&hasSub()){ lkRestore().then(async ok=>{ if(ok){ try{ await lkUnlockUnit(); lkAfter(); }catch(e){} } }); }
if(/[?&]gv\b/.test(location.search))document.getElementById("footTm").hidden=false;
