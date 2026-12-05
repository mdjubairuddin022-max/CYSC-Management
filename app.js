import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
 apiKey:"AIzaSyAa7_cDGIiZWkrrBgN2S0S-4K7ZK2G8X6Y",
 authDomain:"cysc-management.firebaseapp.com",
 projectId:"cysc-management",
 storageBucket:"cysc-management.firebasestorage.app",
 messagingSenderId:"10035461930",
 appId:"1:10035461930:web:deb71fea5fcf48cc82a853",
 measurementId:"G-WT6RRLFXXZ"
};
const $=id=>document.getElementById(id);
let db,auth,members=[],dues=[],accounts=[],notices=[],editingId=null,filter="all";
const roleFees={"প্রবাসী উপদেষ্টা":300,"কার্যনির্বাহী সদস্য":150,"সিনিয়র সদস্য":100,"সদস্য":50,"জুনিয়র সদস্য":50,"সভাপতি":200,"সেক্রেটারি":200,"অর্থ সম্পাদক":200,"ক্রীড়া সম্পাদক":200,"প্রচার সম্পাদক":200};
const today=()=>new Date().toISOString().slice(0,10), currentMonth=()=>today().slice(0,7);
const money=n=>"৳"+Number(n||0).toLocaleString("bn-BD");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const monthName=m=>{let [y,mo]=m.split("-").map(Number);return new Date(y,mo-1,1).toLocaleDateString("bn-BD",{month:"long",year:"numeric"});};
function showPage(id){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("hidden",x.id!==id));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.page===id));}
function selectedMonth(){return $("monthSelect").value||currentMonth();}
function duesFor(m,month){return dues.filter(d=>d.memberId===m.id&&d.month===month).sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0]||null;}
function isPaid(m,month){const d=duesFor(m,month);return !!d && d.status!=="unpaid";}
function activeMembers(){return members.filter(m=>m.status!=="inactive");}
function render(){
 const month=selectedMonth(), active=activeMembers(), paid=active.filter(m=>isPaid(m,month)), unpaid=active.filter(m=>!isPaid(m,month));
 const total=paid.reduce((s,m)=>s+Number(duesFor(m,month)?.amount||0),0);
 $("memberCount").textContent=active.length.toLocaleString("bn-BD");$("paidCount").textContent=paid.length.toLocaleString("bn-BD");$("unpaidCount").textContent=unpaid.length.toLocaleString("bn-BD");
 $("monthTotal").textContent=money(total);$("summaryTotal").textContent=money(total);$("summaryPaid").textContent=paid.length.toLocaleString("bn-BD");$("summaryUnpaid").textContent=unpaid.length.toLocaleString("bn-BD");$("selectedMonthLabel").textContent=monthName(month);
 let rows=filter==="paid"?paid:filter==="unpaid"?unpaid:active;
 const search=$("memberSearch").value.trim().toLowerCase(); if(search) rows=rows.filter(m=>(m.name||"").toLowerCase().includes(search));
 $("listTitle").textContent=filter==="paid"?"পরিশোধিত সদস্য":filter==="unpaid"?"বকেয়া সদস্য":"সকল সদস্য";
 $("membersRows").innerHTML=rows.map((m,i)=>{let d=duesFor(m,month),paidNow=isPaid(m,month);return `<tr><td>${(i+1).toLocaleString("bn-BD")}</td><td><b>${esc(m.name)}</b><small class="sub">${esc(m.phone||m.profession||"")}</small></td><td>${esc(m.type||m.role||"সদস্য")}</td><td>${money(m.monthlyFee??roleFees[m.type||m.role]??50)}</td><td><button class="status ${paidNow?"paid":"unpaid"}" data-toggle="${m.id}">${paidNow?"✓ পরিশোধিত":"✕ বকেয়া"}</button></td><td><button class="tiny" data-edit="${m.id}">এডিট</button> <button class="tiny danger" data-delete="${m.id}">মুছুন</button></td></tr>`}).join("")||'<tr><td colspan="6">কোনো সদস্য পাওয়া যায়নি</td></tr>';
 $("duesRows")?.replaceChildren();
 $("incomeTotal").textContent=money(accounts.filter(a=>a.type==="income").reduce((s,a)=>s+Number(a.amount),0));
 $("expenseTotal").textContent=money(accounts.filter(a=>a.type==="expense").reduce((s,a)=>s+Number(a.amount),0));
 $("balanceTotal").textContent=money(accounts.reduce((s,a)=>s+(a.type==="income"?1:-1)*Number(a.amount),0));
 $("accountRows").innerHTML=accounts.map(a=>`<tr><td>${a.type==="income"?"আয়":"ব্যয়"}</td><td>${esc(a.fund)}</td><td>${esc(a.note)}</td><td>${money(a.amount)}</td><td>${esc(a.date)}</td></tr>`).join("")||'<tr><td colspan="5">কোনো হিসাব নেই</td></tr>';
 renderAnnual();
 $("noticeList").innerHTML=notices.map(n=>`<article class="notice"><b>${esc(n.title)}</b><p>${esc(n.body)}</p></article>`).join("")||'<p class="muted">কোনো নোটিশ নেই</p>';
}
function renderAnnual(){
 const y=Number($("yearSelect").value||new Date().getFullYear());let cumulative=0;
 const rows=Array.from({length:12},(_,i)=>{const month=`${y}-${String(i+1).padStart(2,"0")}`;const sum=dues.filter(d=>d.month===month&&d.status!=="unpaid").reduce((s,d)=>s+Number(d.amount||0),0);cumulative+=sum;return `<tr><td>${(i+1).toLocaleString("bn-BD")}</td><td>${new Date(y,i,1).toLocaleDateString("bn-BD",{month:"long"})}</td><td>${money(sum)}</td><td>${money(cumulative)}</td></tr>`;}).join("");
 $("annualRows").innerHTML=rows;$("annualTotal").textContent=`${y} সালের সর্বমোট আদায়: ${money(cumulative)}`;
}
async function loadAll(){
 const [m,d,a,n]=await Promise.all(["members","dues","transactions","notices"].map(c=>getDocs(collection(db,c))));
 members=m.docs.map(x=>({id:x.id,...x.data()}));dues=d.docs.map(x=>({id:x.id,...x.data()}));accounts=a.docs.map(x=>({id:x.id,...x.data()}));notices=n.docs.map(x=>({id:x.id,...x.data()}));render();
}
function resetMemberForm(){editingId=null;$("memberForm").reset();$("memberFormTitle").textContent="নতুন সদস্য যোগ";$("memberForm").classList.add("hidden");}
function editMember(m){editingId=m.id;$("mName").value=m.name||"";$("mType").value=m.type||m.role||"সদস্য";$("mPhone").value=m.phone||"";$("mProfession").value=m.profession||"";$("mId").value=m.memberId||"";$("mFee").value=m.monthlyFee??roleFees[m.type||m.role]??50;$("mStatus").value=m.status==="inactive"?"inactive":"active";$("memberFormTitle").textContent="সদস্যের তথ্য সম্পাদনা";$("memberForm").classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"});}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);}catch(err){$("loginMessage").textContent="লগইন হয়নি: "+err.message;}});
$("logoutBtn").onclick=()=>signOut(auth);
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>showPage(b.dataset.page));
$("showMemberForm").onclick=()=>{resetMemberForm();$("memberForm").classList.remove("hidden");};
$("cancelMember").onclick=resetMemberForm;
$("mType").onchange=()=>{$("mFee").value=roleFees[$("mType").value]??50;};
$("memberForm").onsubmit=async e=>{e.preventDefault();const data={name:$("mName").value.trim(),type:$("mType").value,role:$("mType").value,phone:$("mPhone").value.trim(),profession:$("mProfession").value.trim(),memberId:$("mId").value.trim(),monthlyFee:Number($("mFee").value),status:$("mStatus").value,updatedAt:serverTimestamp()};try{if(editingId)await updateDoc(doc(db,"members",editingId),data);else await addDoc(collection(db,"members"),{...data,createdAt:serverTimestamp()});resetMemberForm();await loadAll();}catch(err){alert("সদস্য সংরক্ষণ হয়নি: "+err.message);}};
$("membersRows").onclick=async e=>{const t=e.target.closest("button");if(!t)return;const id=t.dataset.toggle||t.dataset.edit||t.dataset.delete;const m=members.find(x=>x.id===id);if(!m)return;try{if(t.dataset.edit){editMember(m);return;}if(t.dataset.delete){if(!confirm(`${m.name} সদস্যকে নিষ্ক্রিয় করবেন? পুরোনো হিসাব থাকবে।`))return;await updateDoc(doc(db,"members",id),{status:"inactive",updatedAt:serverTimestamp()});await loadAll();return;}if(t.dataset.toggle){const month=selectedMonth(),existing=duesFor(m,month);if(isPaid(m,month)){if(!confirm(`${m.name}-কে ${monthName(month)} মাসে বকেয়া দেখাবেন?`))return;if(existing)await updateDoc(doc(db,"dues",existing.id),{status:"unpaid",updatedAt:serverTimestamp()});}else{const amount=Number(m.monthlyFee??roleFees[m.type||m.role]??50);const date=prompt("জমার তারিখ লিখুন (YYYY-MM-DD)",today());if(date===null)return;const amt=prompt("জমার পরিমাণ (টাকা)",String(amount));if(amt===null)return;if(!date.trim()||!Number.isFinite(Number(amt))||Number(amt)<0){alert("তারিখ বা টাকার পরিমাণ সঠিক নয়।");return;}if(existing)await updateDoc(doc(db,"dues",existing.id),{status:"paid",amount:Number(amt),date,memberName:m.name,updatedAt:serverTimestamp()});else await addDoc(collection(db,"dues"),{memberId:m.id,memberName:m.name,month,amount:Number(amt),date,status:"paid",createdAt:serverTimestamp()});}await loadAll();}}catch(err){alert("পরিবর্তন সংরক্ষণ হয়নি: "+err.message);}};
document.querySelectorAll(".stat[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll(".stat[data-filter]").forEach(x=>x.classList.toggle("active-filter",x===b));render();});
$("monthSelect").onchange=render;$("memberSearch").oninput=render;
$("accountForm").onsubmit=async e=>{e.preventDefault();try{await addDoc(collection(db,"transactions"),{type:$("aType").value,fund:$("aFund").value,amount:Number($("aAmount").value),date:$("aDate").value,note:$("aNote").value.trim(),createdAt:serverTimestamp()});e.target.reset();$("aDate").value=today();await loadAll();}catch(err){alert("হিসাব সংরক্ষণ হয়নি: "+err.message);}};
$("noticeForm").onsubmit=async e=>{e.preventDefault();try{await addDoc(collection(db,"notices"),{title:$("nTitle").value.trim(),body:$("nBody").value.trim(),createdAt:serverTimestamp()});e.target.reset();await loadAll();}catch(err){alert("নোটিশ প্রকাশ হয়নি: "+err.message);}};
function printPage(){window.print();}
["printMembers","printAccounts","printAnnual"].forEach(id=>$(id).onclick=printPage);
$("yearSelect").innerHTML=Array.from({length:8},(_,i)=>{const y=new Date().getFullYear()-5+i;return `<option value="${y}">${y.toLocaleString("bn-BD")}</option>`;}).join("");$("yearSelect").value=new Date().getFullYear();$("yearSelect").onchange=renderAnnual;
$("monthSelect").value=currentMonth();$("aDate").value=today();$("today").textContent=new Date().toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric"});
const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);
onAuthStateChanged(auth,async user=>{if(user){$("loginView").classList.add("hidden");$("appView").classList.remove("hidden");$("logoutBtn").classList.remove("hidden");try{await loadAll();}catch(err){alert("ডেটা লোড হয়নি। Firebase Rules পরীক্ষা করুন: "+err.message);}}else{$("appView").classList.add("hidden");$("loginView").classList.remove("hidden");$("logoutBtn").classList.add("hidden");}});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
