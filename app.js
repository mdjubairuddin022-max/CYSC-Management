import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, setDoc, updateDoc, deleteDoc, doc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAa7_cDGIiZWkrrBgN2S0S-4K7ZK2G8X6Y",
  authDomain: "cysc-management.firebaseapp.com",
  projectId: "cysc-management",
  storageBucket: "cysc-management.firebasestorage.app",
  messagingSenderId: "10035461930",
  appId: "1:10035461930:web:deb71fea5fcf48cc82a853",
  measurementId: "G-WT6RRLFXXZ"
};
const $ = id => document.getElementById(id);
const loginView=$("loginView"), appView=$("appView"), loginMessage=$("loginMessage");
let db,auth,members=[],dues=[],accounts=[],notices=[],assessments=[],committee={};
let duesFilter="all";
const configured=!!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_");
const roles=["প্রবাসী উপদেষ্টা","সভাপতি","সেক্রেটারি","অর্থ সম্পাদক","ক্রীড়া সম্পাদক","প্রচার সম্পাদক","কার্যনির্বাহী সদস্য","সিনিয়র সদস্য","সদস্য","জুনিয়র সদস্য"];
const defaultFees={"প্রবাসী উপদেষ্টা":300,"কার্যনির্বাহী সদস্য":150,"সিনিয়র সদস্য":100,"সদস্য":50,"সভাপতি":0,"সেক্রেটারি":0,"অর্থ সম্পাদক":0,"ক্রীড়া সম্পাদক":0,"প্রচার সম্পাদক":0,"জুনিয়র সদস্য":0};
const defaultCommittee=[
 {role:"সভাপতি",name:"মো: বোরহান উদ্দীন",symbol:"♛"},{role:"সেক্রেটারি",name:"মো: জুবাইর উদ্দীন",symbol:"✦"},{role:"অর্থ সম্পাদক",name:"মো: রেজাউল করিম",symbol:"৳"},{role:"ক্রীড়া সম্পাদক",name:"মো: মাহিম (২)",symbol:"🏆"},{role:"প্রচার সম্পাদক",name:"মো: শাকিল",symbol:"✉"},
 {role:"কার্যনির্বাহী সদস্য",name:"মাঈনুদ্দীন হাসান শিবলু",symbol:"•"},{role:"কার্যনির্বাহী সদস্য",name:"মাঈনুদ্দীন হাসান নোবেল",symbol:"•"},{role:"কার্যনির্বাহী সদস্য",name:"জুনায়েদুল ইসলাম সাজ্জাদ",symbol:"•"},{role:"কার্যনির্বাহী সদস্য",name:"মো: বক্কর",symbol:"•"},{role:"কার্যনির্বাহী সদস্য",name:"জিহাদ উদ্দীন",symbol:"•"},{role:"কার্যনির্বাহী সদস্য",name:"মো: আরমান",symbol:"•"}
];
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function currentMonth(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`}
function money(n){return "৳"+Number(n||0).toLocaleString("bn-BD")}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function monthLabel(v){if(!v)return "—";const [y,m]=v.split("-").map(Number);return new Date(y,m-1,1).toLocaleDateString("bn-BD",{month:"long",year:"numeric"})}
function showPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==name));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.page===name));if(name==="dues")renderDues();if(name==="annual")renderAnnual();if(name==="committee")renderCommittee()}
function sortNewest(list){return list.sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))}
function feeFor(m){const t=normalizeRole(m.type||m.role||"সদস্য");return Number(m.monthlyFee ?? m.fee ?? defaultFees[t] ?? 0)}
function normalizeRole(role){if(role==="সাধারণ সদস্য"||role==="member"||role==="সাধারণ")return "সদস্য";if(role==="পরিচালক সদস্য")return "সদস্য";return roles.includes(role)?role:"সদস্য"}
function statusTag(paid,due){return paid>=due&&due>0?'<span class="status paid">পরিশোধিত</span>':paid>0?'<span class="status unpaid">আংশিক</span>':'<span class="status unpaid">বকেয়া</span>'}
function msg(el,text){el.textContent=text}
async function getCollection(name){const snap=await getDocs(collection(db,name));return snap.docs.map(x=>({id:x.id,...x.data()}))}
async function loadAll(){
 const [m,d,a,n,ass,c]=await Promise.all([getCollection("members"),getCollection("dues"),getCollection("transactions"),getCollection("notices"),getCollection("monthlyAssessments"),getCollection("committee")]);
 members=m.map(x=>({...x,type:normalizeRole(x.type||x.role||"সদস্য")}));dues=sortNewest(d);accounts=sortNewest(a);notices=sortNewest(n);assessments=ass;const main=c.find(x=>x.id==="main");committee=main?.items?.length?{items:main.items}: {items:defaultCommittee};
 await ensureAssessment($("dashboardMonth").value||currentMonth());
 fillMemberOptions();renderAll();
}
async function ensureAssessment(month){
 const existing=new Set(assessments.filter(x=>x.month===month).map(x=>x.memberId));
 const missing=members.filter(m=>m.status!=="inactive"&&!existing.has(m.id));
 if(!missing.length)return;
 await Promise.all(missing.map(m=>setDoc(doc(db,"monthlyAssessments",`${m.id}_${month}`),{memberId:m.id,memberName:m.name,month,expectedAmount:feeFor(m),createdAt:serverTimestamp()},{merge:true})));
 assessments=await getCollection("monthlyAssessments");
}
function assessmentFor(m,month){return assessments.find(a=>a.memberId===m.id&&a.month===month)?.expectedAmount ?? feeFor(m)}
function paidFor(memberId,month){return dues.filter(d=>d.memberId===memberId&&d.month===month).reduce((s,d)=>s+Number(d.amount||0),0)}
function fillMemberOptions(){const sel=$("duesMember");if(!sel)return;const old=sel.value;sel.innerHTML='<option value="">সদস্য নির্বাচন</option>'+members.filter(m=>m.status!=="inactive").map(m=>`<option value="${m.id}">${esc(m.name)} — ${esc(m.type)}</option>`).join("");if(old)sel.value=old;}
function renderAll(){renderMembers();renderAccounts();renderNotices();renderDashboard();renderCommittee();renderDues();renderAnnual();}
function renderDashboard(){
 const month=$("dashboardMonth").value||currentMonth();const active=members.filter(m=>m.status!=="inactive");const paid=active.filter(m=>paidFor(m.id,month)>=assessmentFor(m,month)&&assessmentFor(m,month)>0);const total=dues.filter(d=>d.month===month).reduce((s,d)=>s+Number(d.amount||0),0);
 $("memberCount").textContent=active.length.toLocaleString("bn-BD");$("duesTotal").textContent=money(total);$("paidCount").textContent=paid.length.toLocaleString("bn-BD");$("unpaidCount").textContent=(active.length-paid.length).toLocaleString("bn-BD");
 $("dashboardDuesRows").innerHTML=active.map(m=>{const expected=assessmentFor(m,month),got=paidFor(m.id,month);return `<tr><td>${esc(m.name)}</td><td>${esc(m.type)}</td><td>${money(expected)}</td><td>${money(got)}</td><td>${statusTag(got,expected)}</td></tr>`}).join("")||'<tr><td colspan="5">কোনো সদস্য নেই</td></tr>';
}
function renderMembers(){
 $("membersRows").innerHTML=members.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.type)}</td><td>${money(feeFor(m))}</td><td>${esc(m.phone||"—")}</td><td>${m.status==="inactive"?'<span class="status unpaid">নিষ্ক্রিয়</span>':'<span class="status paid">সক্রিয়</span>'}</td><td><button class="soft action-btn" data-edit-member="${m.id}">এডিট</button><button class="ghost action-btn" data-toggle-member="${m.id}">${m.status==="inactive"?"সক্রিয়":"নিষ্ক্রিয়"}</button></td></tr>`).join("")||'<tr><td colspan="6">কোনো সদস্য নেই</td></tr>';
 $("membersRows").querySelectorAll("[data-edit-member]").forEach(b=>b.onclick=()=>editMember(b.dataset.editMember));$("membersRows").querySelectorAll("[data-toggle-member]").forEach(b=>b.onclick=()=>toggleMember(b.dataset.toggleMember));
}
function editMember(id){const m=members.find(x=>x.id===id);if(!m)return;$("mDocId").value=id;$("mName").value=m.name||"";$("mType").value=normalizeRole(m.type);$("mPhone").value=m.phone||"";$("mProfession").value=m.profession||"";$("mId").value=m.memberId||"";$("mFee").value=feeFor(m);$("mStatus").value=m.status||"active";$("memberFormTitle").textContent="সদস্যের তথ্য সম্পাদনা";$("memberForm").classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"})}
async function toggleMember(id){const m=members.find(x=>x.id===id);if(!m)return;const next=m.status==="inactive"?"active":"inactive";if(!confirm(`${m.name} — ${next==="active"?"সক্রিয়":"নিষ্ক্রিয়"} করবেন?`))return;await updateDoc(doc(db,"members",id),{status:next});await loadAll()}
function renderDues(){const month=$("duesMonth").value||currentMonth();const active=members.filter(m=>m.status!=="inactive");const rows=active.map(m=>{const expected=assessmentFor(m,month),got=paidFor(m.id,month);return {m,expected,got,balance:Math.max(0,expected-got)}});const filtered=rows.filter(x=>duesFilter==="all"?true:duesFilter==="paid"?x.got>=x.expected&&x.expected>0:x.got<x.expected);
 $("duesRows").innerHTML=filtered.map(x=>`<tr><td>${esc(x.m.name)}</td><td>${esc(x.m.type)}</td><td>${money(x.expected)}</td><td>${money(x.got)}</td><td>${money(x.balance)}</td><td>${statusTag(x.got,x.expected)}</td></tr>`).join("")||'<tr><td colspan="6">এই তালিকায় কেউ নেই</td></tr>';
 const monthDues=dues.filter(d=>d.month===month);$("duesPageTotal").textContent=money(monthDues.reduce((s,d)=>s+Number(d.amount||0),0));$("paymentRows").innerHTML=monthDues.map(d=>`<tr><td>${esc(d.memberName)}</td><td>${esc(d.month)}</td><td>${money(d.amount)}</td><td>${esc(d.date||"—")}</td><td><button class="danger action-btn" data-del-payment="${d.id}">মুছুন</button></td></tr>`).join("")||'<tr><td colspan="5">এই মাসে কোনো জমা নেই</td></tr>';
 $("paymentRows").querySelectorAll("[data-del-payment]").forEach(b=>b.onclick=async()=>{if(confirm("এই জমার রেকর্ড মুছবেন?")){await deleteDoc(doc(db,"dues",b.dataset.delPayment));await loadAll()}});
}
function renderAccounts(){const income=accounts.filter(a=>a.type==="income").reduce((s,a)=>s+Number(a.amount||0),0),expense=accounts.filter(a=>a.type==="expense").reduce((s,a)=>s+Number(a.amount||0),0),saving=accounts.filter(a=>a.fund==="সদস্য সঞ্চয় তহবিল").reduce((s,a)=>s+(a.type==="income"?1:-1)*Number(a.amount||0),0);$("incomeTotal").textContent=money(income);$("expenseTotal").textContent=money(expense);$("balanceTotal").textContent=money(income-expense);$("savingsTotal").textContent=money(saving);
 $("accountRows").innerHTML=accounts.map(a=>`<tr><td>${a.type==="income"?"আয়":"ব্যয়"}</td><td>${esc(a.fund||"সাধারণ")}</td><td>${esc(a.note||"")}</td><td>${money(a.amount)}</td><td>${esc(a.date||"—")}</td><td><button class="danger action-btn" data-del-account="${a.id}">মুছুন</button></td></tr>`).join("")||'<tr><td colspan="6">কোনো হিসাব নেই</td></tr>';
 $("accountRows").querySelectorAll("[data-del-account]").forEach(b=>b.onclick=async()=>{if(confirm("এই হিসাব মুছবেন?")){await deleteDoc(doc(db,"transactions",b.dataset.delAccount));await loadAll()}});
}
function renderNotices(){$("noticeList").innerHTML=notices.map(n=>`<article class="notice"><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p></article>`).join("")||'<p class="muted">এখনো কোনো নোটিশ নেই।</p>'}
function committeeMarkup(){const items=committee.items||defaultCommittee;return items.map((x,i)=>`<article class="committee-card ${i===0?"featured":""}"><div class="symbol">${esc(x.symbol||"✦")}</div><h3>${esc(x.role)}</h3><p>${esc(x.name)}</p></article>`).join("")}
function renderCommittee(){$("committeeCards").innerHTML=committeeMarkup();$("dashboardCommitteeCards").innerHTML=committeeMarkup();}
function setupCommitteeEditor(){const items=committee.items||defaultCommittee;const rolesForEditor=["সভাপতি","সেক্রেটারি","অর্থ সম্পাদক","ক্রীড়া সম্পাদক","প্রচার সম্পাদক",...Array.from({length:6},(_,i)=>`কার্যনির্বাহী সদস্য ${i+1}`)];$("committeeFields").innerHTML=rolesForEditor.map((r,i)=>{const item=items[i]||{};return `<label>${esc(r)}<input data-committee-index="${i}" value="${esc(item.name||"")}" placeholder="নাম লিখুন"></label>`}).join("")}
function renderAnnual(){const year=Number($("annualYear").value||new Date().getFullYear());const names=["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];let total=0;const rows=names.map((name,i)=>{const month=`${year}-${String(i+1).padStart(2,"0")}`;const sum=dues.filter(d=>d.month===month).reduce((s,d)=>s+Number(d.amount||0),0);total+=sum;return `<tr><td>${(i+1).toLocaleString("bn-BD")}</td><td>${name}</td><td>${money(sum)}</td></tr>`}).join("");$("annualRows").innerHTML=rows;$("annualTotal").textContent=money(total);$("annualFoot").textContent=money(total)}
function csvDownload(filename,rows){const csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;a.click();URL.revokeObjectURL(a.href)}
async function excelDownload(filename,rows,sheetName){try{const XLSX=await import("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm");const ws=XLSX.utils.aoa_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,sheetName);XLSX.writeFile(wb,filename)}catch(e){alert("Excel তৈরি হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন অথবা CSV ডাউনলোড ব্যবহার করুন।")}}
function annualRowsData(){const year=Number($("annualYear").value||new Date().getFullYear());const names=["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];const rows=[["ক্রমিক","মাস","মোট আদায়"]];let total=0;names.forEach((n,i)=>{const m=`${year}-${String(i+1).padStart(2,"0")}`;const sum=dues.filter(d=>d.month===m).reduce((s,d)=>s+Number(d.amount||0),0);total+=sum;rows.push([i+1,n,sum])});rows.push(["","সর্বমোট",total]);return rows}
function accountRowsData(){return [["ধরন","তহবিল","বিবরণ","টাকা","তারিখ"],...accounts.map(a=>[a.type==="income"?"আয়":"ব্যয়",a.fund,a.note,a.amount,a.date])]}
function printPage(id){document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));$(id).classList.remove("hidden");window.print();}

$("today").textContent=new Date().toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric"});
$("dashboardMonth").value=currentMonth();$("duesMonth").value=currentMonth();$("duesPayMonth").value=currentMonth();$("duesDate").value=today();$("aDate").value=today();
const yearSelect=$("annualYear");for(let y=new Date().getFullYear()-2;y<=new Date().getFullYear()+1;y++){const o=document.createElement("option");o.value=y;o.textContent=y.toLocaleString("bn-BD");if(y===new Date().getFullYear())o.selected=true;yearSelect.append(o)}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value)}catch(err){msg(loginMessage,"লগইন হয়নি। ইমেইল ও পাসওয়ার্ড পরীক্ষা করুন।")}});
$("logoutBtn").onclick=()=>signOut(auth);
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>showPage(b.dataset.page));document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>showPage(b.dataset.go));
$("showMemberForm").onclick=()=>{$("memberForm").reset();$("mDocId").value="";$("mFee").value=defaultFees[$("mType").value]??0;$("memberFormTitle").textContent="নতুন সদস্য";$("memberForm").classList.remove("hidden")};$("cancelMember").onclick=()=>$("memberForm").classList.add("hidden");$("mType").onchange=()=>{if(!$("mDocId").value)$("mFee").value=defaultFees[$("mType").value]??0};
$("memberForm").onsubmit=async e=>{e.preventDefault();const id=$("mDocId").value;const data={name:$("mName").value.trim(),type:$("mType").value,role:$("mType").value,phone:$("mPhone").value.trim(),profession:$("mProfession").value.trim(),memberId:$("mId").value.trim(),monthlyFee:Number($("mFee").value),status:$("mStatus").value,updatedAt:serverTimestamp()};try{if(id)await updateDoc(doc(db,"members",id),data);else await addDoc(collection(db,"members"),{...data,createdAt:serverTimestamp()});e.target.classList.add("hidden");e.target.reset();$("mDocId").value="";await loadAll()}catch(err){alert("সদস্য সংরক্ষণ হয়নি: "+err.message)}};
$("duesMember").onchange=()=>{const m=members.find(x=>x.id===$("duesMember").value);if(m)$("duesAmount").value=assessmentFor(m,$("duesPayMonth").value||currentMonth())};$("duesPayMonth").onchange=async()=>{await ensureAssessment($("duesPayMonth").value);const m=members.find(x=>x.id===$("duesMember").value);if(m)$("duesAmount").value=assessmentFor(m,$("duesPayMonth").value)};
$("duesForm").onsubmit=async e=>{e.preventDefault();const m=members.find(x=>x.id===$("duesMember").value);if(!m)return;const month=$("duesPayMonth").value;try{await ensureAssessment(month);await addDoc(collection(db,"dues"),{memberId:m.id,memberName:m.name,month,amount:Number($("duesAmount").value),expectedAmount:assessmentFor(m,month),date:$("duesDate").value,createdAt:serverTimestamp()});e.target.reset();$("duesPayMonth").value=month;$("duesDate").value=today();await loadAll()}catch(err){alert("চাঁদা সংরক্ষণ হয়নি: "+err.message)}};
$("dashboardMonth").onchange=async()=>{await ensureAssessment($("dashboardMonth").value);renderDashboard()};$("duesMonth").onchange=async()=>{await ensureAssessment($("duesMonth").value);renderDues()};
$("showPaid").onclick=()=>{duesFilter="paid";renderDues()};$("showUnpaid").onclick=()=>{duesFilter="unpaid";renderDues()};$("showAll").onclick=()=>{duesFilter="all";renderDues()};
$("accountForm").onsubmit=async e=>{e.preventDefault();try{await addDoc(collection(db,"transactions"),{type:$("aType").value,fund:$("aFund").value,amount:Number($("aAmount").value),date:$("aDate").value,note:$("aNote").value.trim(),createdAt:serverTimestamp()});e.target.reset();$("aDate").value=today();await loadAll()}catch(err){alert("হিসাব সংরক্ষণ হয়নি: "+err.message)}};
$("noticeForm").onsubmit=async e=>{e.preventDefault();try{await addDoc(collection(db,"notices"),{title:$("nTitle").value.trim(),body:$("nBody").value.trim(),createdAt:serverTimestamp()});e.target.reset();await loadAll()}catch(err){alert("নোটিশ প্রকাশ হয়নি: "+err.message)}};
const openCommitteeEditor=()=>{$("committeeForm").classList.remove("hidden");setupCommitteeEditor()};$("editCommittee").onclick=openCommitteeEditor;$("editCommitteeHome").onclick=openCommitteeEditor;$("cancelCommittee").onclick=()=>$("committeeForm").classList.add("hidden");$("committeeForm").onsubmit=async e=>{e.preventDefault();const inputs=[...document.querySelectorAll("[data-committee-index]")];const rolesList=["সভাপতি","সেক্রেটারি","অর্থ সম্পাদক","ক্রীড়া সম্পাদক","প্রচার সম্পাদক",...Array.from({length:6},()=>"কার্যনির্বাহী সদস্য")];const symbols=["♛","✦","৳","🏆","✉","•","•","•","•","•","•"];const items=inputs.map((x,i)=>({role:rolesList[i],name:x.value.trim(),symbol:symbols[i]})).filter(x=>x.name);try{await setDoc(doc(db,"committee","main"),{items,updatedAt:serverTimestamp()});committee={items};$("committeeForm").classList.add("hidden");renderCommittee()}catch(err){alert("কমিটি সংরক্ষণ হয়নি: "+err.message)}};
$("annualYear").onchange=renderAnnual;$("printDashboard").onclick=()=>printPage("dashboard");$("printDues").onclick=()=>printPage("dues");$("printAnnual").onclick=()=>printPage("annual");$("printAccounts").onclick=()=>printPage("accounts");$("excelAnnual").onclick=()=>excelDownload(`CYSC-${$("annualYear").value}-Annual.xlsx`,annualRowsData(),"বার্ষিক রিপোর্ট");$("csvAnnual").onclick=()=>csvDownload(`CYSC-${$("annualYear").value}-Annual.csv`,annualRowsData());$("excelAccounts").onclick=()=>excelDownload("CYSC-Accounts.xlsx",accountRowsData(),"আয়-ব্যয়");$("csvAccounts").onclick=()=>csvDownload("CYSC-Accounts.csv",accountRowsData());
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));
if(configured){const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);onAuthStateChanged(auth,async user=>{if(user){loginView.classList.add("hidden");appView.classList.remove("hidden");$("logoutBtn").classList.remove("hidden");try{await loadAll()}catch(err){alert("ডেটা লোড হয়নি। Firebase Rules ও নেটওয়ার্ক পরীক্ষা করুন: "+err.message)}}else{appView.classList.add("hidden");loginView.classList.remove("hidden");$("logoutBtn").classList.add("hidden")}})}else{loginView.classList.remove("hidden");appView.classList.add("hidden");msg(loginMessage,"Firebase সেটআপ অসম্পূর্ণ")}
