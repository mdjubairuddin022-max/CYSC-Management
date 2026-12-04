// CYSC Management PWA — Firebase setup required; see README-BN.md
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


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
let db, auth, currentUser, members=[], dues=[], accounts=[], notices=[];
const configured = !firebaseConfig.apiKey.startsWith("PASTE_");

function today(){ return new Date().toISOString().slice(0,10); }
function money(n){ return "৳"+Number(n||0).toLocaleString("bn-BD"); }
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==name));document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.page===name));}
function msg(el,text){el.textContent=text;}
function requireSetup(){if(!configured){msg(loginMessage,"Firebase সেটআপ এখনো সম্পন্ন হয়নি। README-BN.md অনুসরণ করে app.js-এ Firebase config বসান।");return false;}return true;}

$("today").textContent=new Date().toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric"});
$("duesMonth").value=new Date().toISOString().slice(0,7);$("duesDate").value=today();$("aDate").value=today();

$("loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!requireSetup())return;try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);}catch(err){msg(loginMessage,"লগইন হয়নি: "+err.message);}});
$("logoutBtn").addEventListener("click",()=>signOut(auth));
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.go)));
$("showMemberForm").onclick=()=>$("memberForm").classList.remove("hidden");
$("cancelMember").onclick=()=>$("memberForm").classList.add("hidden");

async function loadAll(){
  const [m,d,a,n]=await Promise.all([
    getDocs(query(collection(db,"members"),orderBy("createdAt","desc"))),
    getDocs(query(collection(db,"dues"),orderBy("createdAt","desc"))),
    getDocs(query(collection(db,"transactions"),orderBy("createdAt","desc"))),
    getDocs(query(collection(db,"notices"),orderBy("createdAt","desc")))
  ]);
  members=m.docs.map(x=>({id:x.id,...x.data()}));dues=d.docs.map(x=>({id:x.id,...x.data()}));accounts=a.docs.map(x=>({id:x.id,...x.data()}));notices=n.docs.map(x=>({id:x.id,...x.data()}));
  render();
}
function render(){
  $("memberCount").textContent=members.length.toLocaleString("bn-BD");
  const month=new Date().toISOString().slice(0,7);
  $("duesTotal").textContent=money(dues.filter(x=>x.month===month).reduce((s,x)=>s+Number(x.amount),0));
  $("incomeTotal").textContent=money(accounts.filter(x=>x.type==="income").reduce((s,x)=>s+Number(x.amount),0));
  $("expenseTotal").textContent=money(accounts.filter(x=>x.type==="expense").reduce((s,x)=>s+Number(x.amount),0));
  $("membersRows").innerHTML=members.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.type)}</td><td>${esc(m.phone||"—")}</td><td>${esc(m.memberId||"—")}</td></tr>`).join("")||'<tr><td colspan="4">কোনো সদস্য নেই</td></tr>';
  $("duesMember").innerHTML='<option value="">সদস্য নির্বাচন</option>'+members.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
  $("duesRows").innerHTML=dues.map(d=>`<tr><td>${esc(d.memberName)}</td><td>${esc(d.month)}</td><td>${money(d.amount)}</td><td>${esc(d.date)}</td></tr>`).join("")||'<tr><td colspan="4">কোনো চাঁদা নেই</td></tr>';
  $("accountRows").innerHTML=accounts.map(a=>`<tr><td>${a.type==="income"?"আয়":"ব্যয়"}</td><td>${esc(a.fund)}</td><td>${esc(a.note)}</td><td>${money(a.amount)}</td><td>${esc(a.date)}</td></tr>`).join("")||'<tr><td colspan="5">কোনো হিসাব নেই</td></tr>';
  $("recentList").innerHTML=accounts.slice(0,5).map(a=>`<p>${a.type==="income"?"আয়":"ব্যয়"} — ${esc(a.note)}: <b>${money(a.amount)}</b></p>`).join("")||"এখনো কোনো হিসাব যোগ করা হয়নি।";
  $("noticeList").innerHTML=notices.map(n=>`<article class="notice"><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p></article>`).join("")||'<p class="muted">এখনো কোনো নোটিশ নেই।</p>';
}
$("memberForm").addEventListener("submit",async e=>{e.preventDefault();try{await addDoc(collection(db,"members"),{name:$("mName").value.trim(),type:$("mType").value,phone:$("mPhone").value.trim(),memberId:$("mId").value.trim(),createdAt:serverTimestamp()});e.target.reset();e.target.classList.add("hidden");await loadAll();}catch(err){alert("সংরক্ষণ হয়নি: "+err.message);}});
$("duesForm").addEventListener("submit",async e=>{e.preventDefault();const member=members.find(m=>m.id===$("duesMember").value);if(!member)return;try{await addDoc(collection(db,"dues"),{memberId:member.id,memberName:member.name,month:$("duesMonth").value,amount:Number($("duesAmount").value),date:$("duesDate").value,createdAt:serverTimestamp()});e.target.reset();$("duesMonth").value=new Date().toISOString().slice(0,7);$("duesDate").value=today();await loadAll();}catch(err){alert("সংরক্ষণ হয়নি: "+err.message);}});
$("accountForm").addEventListener("submit",async e=>{e.preventDefault();try{await addDoc(collection(db,"transactions"),{type:$("aType").value,fund:$("aFund").value,amount:Number($("aAmount").value),date:$("aDate").value,note:$("aNote").value.trim(),createdAt:serverTimestamp()});e.target.reset();$("aDate").value=today();await loadAll();}catch(err){alert("সংরক্ষণ হয়নি: "+err.message);}});
$("noticeForm").addEventListener("submit",async e=>{e.preventDefault();try{await addDoc(collection(db,"notices"),{title:$("nTitle").value.trim(),body:$("nBody").value.trim(),createdAt:serverTimestamp()});e.target.reset();await loadAll();}catch(err){alert("নোটিশ প্রকাশ হয়নি: "+err.message);}});

if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.error));
if(configured){
  const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);
  onAuthStateChanged(auth,async user=>{currentUser=user;if(user){loginView.classList.add("hidden");appView.classList.remove("hidden");$("logoutBtn").classList.remove("hidden");try{await loadAll();}catch(err){alert("ডেটা লোড হয়নি। Firestore Rules ও নেটওয়ার্ক পরীক্ষা করুন: "+err.message);}}else{appView.classList.add("hidden");loginView.classList.remove("hidden");$("logoutBtn").classList.add("hidden");}});
}else{loginView.classList.remove("hidden");appView.classList.add("hidden");}
