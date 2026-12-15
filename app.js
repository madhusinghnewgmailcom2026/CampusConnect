/* CampusConnect Business Platform authentication and workspace shell. */
const SUPABASE_URL="https://ojqzqdtbpkpdtyyfqplq.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_AGM1Zz6CXOE7A35L_5TWAw_EHt-J3f8";
const db=window.supabase?.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage,flowType:"pkce"}});
const $=id=>document.getElementById(id);
let currentUser=null,profile=null,authMode="signin",activePage="overview",workspacePromise=null;
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(message,error=false){const el=$("toast");if(!el)return;el.textContent=message;el.classList.toggle("error",error);el.classList.add("show");setTimeout(()=>el.classList.remove("show"),4500)}
function showAuth(){$("authView")?.classList.remove("hidden");$("appView")?.classList.add("hidden")}
function showApp(){$("authView")?.classList.add("hidden");$("appView")?.classList.remove("hidden")}
function setAuthMode(mode){authMode=mode;const signup=mode==="signup";$("authTitle").textContent=signup?"Create your account":"Sign in to your account";$("authSubtitle").textContent=signup?"Join as a student or request employer access.":"Access your work and business dashboard.";$("nameField").classList.toggle("hidden",!signup);$("accountTypeField").classList.toggle("hidden",!signup);$("fullName").required=signup;$("requestedRole").required=signup;$("password").autocomplete=signup?"new-password":"current-password";$("authSubmit").textContent=signup?"Create account →":"Sign in →";$("switchText").textContent=signup?"Already registered?":"New to CampusConnect?";$("switchAuth").textContent=signup?"Sign in":"Create account"}
async function loadProfile(user){const {data,error}=await db.from("profiles").select("*").eq("id",user.id).maybeSingle();if(error)throw error;if(!data)throw new Error("Your login succeeded, but your CampusConnect profile is missing. Please contact Admin; your account is still signed in.");profile=data;return data}
async function enterWorkspace(user=currentUser){
  if(!user)return;
  currentUser=user;
  if(workspacePromise)return workspacePromise;
  const userId=user.id;
  workspacePromise=(async()=>{
    try{
      await loadProfile(user);
      if(currentUser?.id!==userId)return;
      showApp();
      $("sideName").textContent=profile.full_name||user.email;
      $("sideRole").textContent=(profile.role||"student").toUpperCase();
      $("sideAvatar").textContent=(profile.full_name||"U").split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
      $("welcomeTitle").textContent="Welcome, "+(profile.full_name||"there").split(" ")[0];
      $("welcomeText").textContent=profile.role==="student"?"Explore verified opportunities and manage your applications.":profile.role==="employer"?"Manage your business profile, opportunities and applicants.":"Review employer verification and marketplace listings.";
      const role=$("profileRole");if(role)role.value=profile.role||"student";
      $("profileFullName").value=profile.full_name||"";
      $("profileEmail").value=user.email||"";
      document.dispatchEvent(new CustomEvent("campusconnect:workspace-ready"));
      const landing=profile.role==="employer"?"employerhome":profile.role==="admin"?"marketplaceadmin":profile.role==="staff"?"overview":profile.requested_role==="employer"?"overview":"marketplace";
      goView(landing);
    }catch(error){
      // Do not sign out a valid Auth session just because profile loading failed.
      showApp();
      toast(error.message||"Signed in, but account details could not be loaded. Refresh or contact Admin.",true);
    }
  })();
  try{return await workspacePromise}finally{workspacePromise=null}
}
function goView(view){const page=$(view+"Page");if(!page){toast("This section is not available.",true);return}document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));page.classList.remove("hidden");document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.view===view||n.dataset.ccView===view));$("pageTitle").textContent=({overview:"Overview",profile:"My Profile"})[view]||view;activePage=view;if(view!=="overview"&&view!=="profile")document.dispatchEvent(new CustomEvent("campusconnect:employment-view",{detail:{view}}))}
async function handleAuth(e){
  e.preventDefault();
  if(!db){toast("CampusConnect connection could not start. Refresh the page and try again.",true);return}
  const btn=$("authSubmit");btn.disabled=true;
  try{
    const email=$("email").value.trim(),password=$("password").value;
    if(!email||!password)throw new Error("Enter your email and password.");
    if(authMode==="signup"){
      const full_name=$("fullName").value.trim(),requested_role=$("requestedRole").value;
      if(!full_name)throw new Error("Enter your full name.");
      const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name,requested_role},emailRedirectTo:location.origin+location.pathname}});
      if(error)throw error;
      if(data.session&&data.user){currentUser=data.user;await enterWorkspace(data.user);toast(requested_role==="employer"?"Account created. Employer access is pending Admin approval.":"Student account created successfully.")}
      else toast("Account request received. Check your email to confirm registration, then sign in.");
    }else{
      const {data,error}=await db.auth.signInWithPassword({email,password});
      if(error)throw error;
      if(!data.user)throw new Error("Supabase did not return a user session. Please try again.");
      currentUser=data.user;
      await enterWorkspace(data.user);
    }
  }catch(error){toast(error.message||"Authentication failed. Please try again.",true)}
  finally{btn.disabled=false}
}
async function signOut(){const {error}=await db.auth.signOut();if(error){toast(error.message,true);return}currentUser=null;profile=null;window.location.reload()}
$("authForm").addEventListener("submit",handleAuth);
$("switchAuth").addEventListener("click",()=>setAuthMode(authMode==="signin"?"signup":"signin"));
$("signOut").addEventListener("click",signOut);
document.addEventListener("click",e=>{const n=e.target.closest("[data-view]");if(n)goView(n.dataset.view);const cc=e.target.closest("[data-cc-view]");if(cc)goView(cc.dataset.ccView)});
document.addEventListener("submit",async e=>{
  if(e.target.id==="recoveryForm"){
    e.preventDefault();const p=$("newPassword").value;
    if(p!==$("confirmPassword").value){toast("Passwords do not match.",true);return}
    if(p.length<6){toast("Password must contain at least 6 characters.",true);return}
    const {error}=await db.auth.updateUser({password:p});
    if(error){toast(error.message,true);return}
    $("recoveryModal").classList.add("hidden");toast("Password updated successfully. You can now sign in.");return
  }
  if(e.target.id!=="profileForm")return;
  e.preventDefault();
  if(!currentUser){toast("Please sign in again.",true);return}
  const full_name=$("profileFullName").value.trim();
  if(!full_name){toast("Enter your full name.",true);return}
  const {data,error}=await db.from("profiles").update({full_name}).eq("id",currentUser.id).select().single();
  if(error){toast(error.message,true);return}
  profile=data;$("sideName").textContent=full_name;$("welcomeTitle").textContent="Welcome, "+full_name.split(" ")[0];toast("Profile updated.")
});
$("forgotPasswordLink").addEventListener("click",async()=>{
  const email=$("email").value.trim();
  if(!email){toast("Enter your registered email address first.",true);$("email").focus();return}
  const btn=$("forgotPasswordLink");btn.disabled=true;
  try{
    const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    if(error)throw error;
    toast("Password reset request sent. Check your inbox and spam folder for the reset link.");
  }catch(error){toast(error.message||"Password reset could not be sent. Try again later.",true)}
  finally{btn.disabled=false}
});
setAuthMode("signin");
if(!db){showAuth();toast("CampusConnect could not connect to Supabase. Check your internet connection.",true)}
else{
  db.auth.getSession().then(({data,error})=>{
    if(error){showAuth();toast(error.message,true);return}
    if(data.session){currentUser=data.session.user;enterWorkspace(data.session.user)}else showAuth()
  }).catch(error=>{showAuth();toast(error.message||"Could not restore your session.",true)});
  db.auth.onAuthStateChange((event,session)=>{
    if(event==="PASSWORD_RECOVERY"){$("recoveryModal").classList.remove("hidden");return}
    if(session?.user){currentUser=session.user;if(event==="SIGNED_IN"&&!profile)queueMicrotask(()=>enterWorkspace(session.user))}
    else if(event==="SIGNED_OUT"){currentUser=null;profile=null;showAuth()}
  });
}
