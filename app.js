/* CampusConnect Business Platform authentication and workspace shell. */
const SUPABASE_URL="https://ojqzqdtbpkpdtyyfqplq.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_AGM1Zz6CXOE7A35L_5TWAw_EHt-J3f8";
const db=window.supabase?.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage,flowType:"pkce"}});
const $=id=>document.getElementById(id);
let currentUser=null,profile=null,authMode="signin",activePage="overview",workspacePromise=null,suppressAuthRedirect=false,studentSignupOnly=false;
const publicPortalViews=new Set(["overview","governmentjobs","privatejobs","schemes","education","certificates","admitcards","results","forms","upcoming","marketplace","recruitment","portalresources","studentsearch"]);
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
document.addEventListener("click", event => {
  const toggle = event.target.closest("[data-password-toggle]");
  if (!toggle) return;
  const input = document.getElementById(toggle.dataset.passwordToggle);
  if (!input) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(show));
  toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
  toggle.title = show ? "Hide password" : "Show password";
  toggle.textContent = show ? "🙈" : "👁";
});
function toast(message,error=false){const el=$("toast");if(!el)return;el.textContent=message;el.classList.toggle("error",error);el.classList.add("show");setTimeout(()=>el.classList.remove("show"),4500)}
async function readableError(error){try{const body=await error?.context?.json();if(body?.error)return body.error}catch{}return error?.message||"Request failed. Please try again."}
function showAuth(){$("authView")?.classList.remove("hidden");$("appView")?.classList.add("hidden");document.body.classList.remove("public-visitor")}
function showApp(){$("authView")?.classList.add("hidden");$("appView")?.classList.remove("hidden")}
function showPublicPortal(){
  currentUser=null;profile=null;workspacePromise=null;
  document.body.classList.add("public-visitor");
  document.body.classList.remove("student-portal-mode","other-workspace-mode");
  showApp();
  $("sideName").textContent="Visitor";$("sideRole").textContent="PUBLIC";$("sideAvatar").textContent="";
  $("welcomeTitle").textContent="Welcome to CampusConnect";
  $("welcomeText").textContent="सरकारी और प्राइवेट नौकरियाँ, योजनाएँ, स्कॉलरशिप और काम के अवसर बिना लॉगिन देखें।";
  document.querySelectorAll(".student-nav nav > button[data-view]").forEach(button=>{button.hidden=!publicPortalViews.has(button.dataset.view);});
  $("pageTitle").textContent="Home";
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
  $("overviewPage")?.classList.remove("hidden");
  document.dispatchEvent(new CustomEvent("campusconnect:public-ready"));
}
function openEmployerAdminLogin(){
  studentSignupOnly=false;setAuthMode("signin");$("authTitle").textContent="Employer / Admin Login";$("authSubtitle").textContent="केवल अधिकृत Employer और Admin के लिए।";showAuth();
}
function openStudentLogin(){
  studentSignupOnly=true;setAuthMode("signin");$("authTitle").textContent="Jobseeker Login";$("authSubtitle").textContent="अपने मौजूदा Jobseeker account से लॉगिन करें।";showAuth();
}
function openStudentSignup(){
  studentSignupOnly=true;setAuthMode("signup");$("requestedRole").value="student";$("accountTypeField").classList.add("hidden");$("requestedRole").required=false;
  $("authTitle").textContent="Create Jobseeker Account";
  $("authSubtitle").textContent="अपना username और password बनाकर तुरंत account तैयार करें। Email ID या email verification जरूरी नहीं है। किसी भी उम्र या काम की स्थिति का व्यक्ति पंजीकरण कर सकता है।";showAuth();
}
function setAuthMode(mode){
  authMode=mode;
  const signup=mode==="signup",studentSignup=signup&&studentSignupOnly,employerSignup=signup&&!studentSignupOnly;
  const roleSelect=$("requestedRole");
  if(signup&&studentSignupOnly){roleSelect.value="student"}
  else if(signup){roleSelect.innerHTML='<option value="employer">Employer — hire students</option>';roleSelect.value="employer"}
  else{roleSelect.innerHTML='<option value="student">Jobseeker — find work</option><option value="employer">Employer — hire students</option>';roleSelect.value="student"}
  $("authTitle").textContent=signup?(studentSignup?"Create Jobseeker account":"Register Employer account"):"Sign in to your account";
  $("authSubtitle").textContent=signup?(studentSignup?"Create an account using your own username and password. Email is not required.":"Submit your business details for Admin verification."):"Sign in with your username or email and password.";
  $("nameField").classList.toggle("hidden",!signup);
  $("accountTypeField").classList.toggle("hidden",!signup||studentSignupOnly);
  $("usernameField").classList.toggle("hidden",!employerSignup);
  $("employerConfirmPasswordField").classList.toggle("hidden",!signup);
  $("employerFields").classList.toggle("hidden",!employerSignup);
  $("fullName").required=signup;$("requestedRole").required=employerSignup;$("username").required=employerSignup;
  $("employerConfirmPassword").required=signup;
  ["businessName","businessType","contactPhone","businessAddress","businessCity","businessState","businessPincode","businessDescription"].forEach(id=>$(id).required=employerSignup);
  $("password").autocomplete=signup?"new-password":"current-password";$("password").minLength=signup?8:6;$("password").placeholder=signup?"At least 8 characters":"Enter your password";
  $("emailLabel").textContent=studentSignup?"Choose username":signup?"Email address":"Username or email";
  $("email").placeholder=studentSignup?"4–24 letters, numbers or underscore":signup?"you@example.com":"Enter your username or email";
  $("email").type="text";$("email").autocomplete=studentSignup?"username":"off";$("email").required=true;$("email").maxLength=studentSignup?24:254;$("email").removeAttribute("pattern");$("email").removeAttribute("title");$("email").setCustomValidity("");$("authForm").noValidate=employerSignup;
  $("authSubmit").textContent=signup?(studentSignup?"Create account →":"Submit Employer request →"):"Sign in →";
  $("switchText").textContent=signup?"Already registered?":(studentSignupOnly?"New Jobseeker?":"New employer?");
  $("switchAuth").textContent=signup?"Sign in":(studentSignupOnly?"Create account":"Register Employer");
  $("forgotPasswordLink").classList.toggle("hidden",signup);
  const confirmLabel=document.querySelector('label[for="employerConfirmPassword"]');if(confirmLabel)confirmLabel.textContent="Confirm password";
  if(signup)updateRegistrationFields();
}
function updateRegistrationFields(){
  const employer=!studentSignupOnly&&$("requestedRole").value==="employer",student=studentSignupOnly&&authMode==="signup";
  $("usernameField").classList.toggle("hidden",!employer);
  $("employerConfirmPasswordField").classList.toggle("hidden",!employer&&!student);
  $("employerFields").classList.toggle("hidden",!employer);
  $("username").required=employer;$("employerConfirmPassword").required=employer||student;
  ["businessName","businessType","contactPhone","businessAddress","businessCity","businessState","businessPincode","businessDescription"].forEach(id=>$(id).required=employer);
}
async function loadProfile(user){const {data,error}=await db.from("profiles").select("*").eq("id",user.id).maybeSingle();if(error)throw error;if(!data)throw new Error("Your login succeeded, but your CampusConnect profile is missing. Please contact Admin; your account is still signed in.");profile=data;return data}
async function enterWorkspace(user=currentUser){
  if(!user)return;
  currentUser=user;
  if(workspacePromise)return workspacePromise;
  const userId=user.id;
  workspacePromise=(async()=>{
    try{
      // Switch away from the login screen immediately; profile loading may take longer on mobile networks.
      document.body.classList.remove("public-visitor","student-portal-mode","other-workspace-mode");
      showApp();
      $("welcomeTitle").textContent="Opening your workspace…";
      $("welcomeText").textContent="Please wait while your account loads.";
      await loadProfile(user);
      if(currentUser?.id!==userId)return;
      const studentMode = profile.role === "student";
      if(studentMode)document.querySelectorAll(".student-nav nav > button[data-view]").forEach(button=>{button.hidden=false;});
      document.body.classList.toggle("public-visitor", false);
      document.body.classList.toggle("student-portal-mode", studentMode);
      document.body.classList.toggle("other-workspace-mode", !studentMode);
      if (!studentMode) {
        const searchForm = document.querySelector(".student-global-search");
        if (searchForm) searchForm.classList.add("hidden");
        document.querySelectorAll(".student-nav nav > button[data-view]").forEach(button => { button.hidden = true; });
        const workspaceLabel = document.querySelector(".student-nav .workspace-label");
        if (workspaceLabel) workspaceLabel.textContent = "YOUR WORKSPACE";
        const brandSubtitle = document.querySelector(".student-brand small");
        if (brandSubtitle) brandSubtitle.textContent = profile.role === "employer" ? "EMPLOYER WORKSPACE" : "ADMIN CONTROL PANEL";
        const eyebrow = document.querySelector(".student-topbar .eyebrow");
        if (eyebrow) eyebrow.textContent = "CAMPUSCONNECT NETWORK";
        const status = document.querySelector(".student-topbar .top-actions .muted");
        if (status) status.textContent = "Workspace ready";
      }
      showApp();
      $("sideName").textContent=profile.full_name||user.email;
      $("sideRole").textContent=(profile.role||"student").toUpperCase();
      $("sideAvatar").textContent=(profile.full_name||"U").split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
      $("welcomeTitle").textContent="Welcome, "+(profile.full_name||"there").split(" ")[0];
      $("welcomeText").textContent=profile.role==="student"?"Explore verified opportunities and manage your applications.":profile.role==="employer"?"Manage your business profile, opportunities and applicants.":"Review employer verification and marketplace listings.";
      const role=$("profileRole");if(role)role.value=profile.role||"student";
      $("profileFullName").value=profile.full_name||"";
      $("profileEmail").value=profile.email||"";
      $("profileQualification").value=profile.qualification||"";
      $("profileCourse").value=profile.course||"";
      $("profileState").value=profile.state||"";
      $("profileInterests").value=profile.interests||"";
      // Build Admin navigation locally as a reliable fallback. This keeps the
      // protected Admin workspace usable even if the optional employment module
      // registers its workspace-ready listener late on a slow mobile connection.
      if (profile.role === "admin") {
        const adminViews = [
          ["marketplaceadmin", "Marketplace Review"],
          ["recruitmentadmin", "Manage Recruitment"],
          ["portalresourcesadmin", "PDF Forms & Resource Manager"],
          ["certificatesadmin", "Certificate Oversight"]
        ];
        const adminNav = document.querySelector(".student-nav nav");
        adminViews.forEach(([id, title]) => {
          if (!document.querySelector('[data-cc-view="' + id + '"]')) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "nav-item";
            button.dataset.ccView = id;
            button.textContent = title;
            adminNav?.appendChild(button);
          }
          // The employment workspace module owns Admin page creation and content.
        });
      }
      document.dispatchEvent(new CustomEvent("campusconnect:workspace-ready"));
      if(profile.role==="staff"){await db.auth.signOut();currentUser=null;profile=null;showPublicPortal();toast("This legacy account role is no longer supported. Please contact Admin to update it to Jobseeker or Employer.",true);return;}
      const landing=profile.role==="employer"?"employerhome":profile.role==="admin"?"marketplaceadmin":profile.requested_role==="employer"?"overview":"marketplace";
      if(profile.role==="employer"||profile.role==="admin"){
        // Ensure role pages are created after the employment module has received the loaded profile.
        document.dispatchEvent(new CustomEvent("campusconnect:ensure-workspace-pages",{detail:{view:landing,role:profile.role}}));
        let target=$(landing+"Page");
        // Keep sign-in independent from optional workspace module initialisation.
        // If its page factory did not run, create the page host here so the
        // employment module can still populate it on the view event.
        if(!target){
          target=document.createElement("section");
          target.id=landing+"Page";
          target.className="page hidden";
          target.innerHTML='<div class="toolbar"><div><h3>'+(profile.role==="employer"?"Employer Dashboard":"Marketplace Review")+'</h3><p class="muted">Your account workspace is opening…</p></div></div><div id="'+landing+'Content"><div class="cc-panel">Preparing your workspace…</div></div>';
          document.querySelector(".content")?.appendChild(target);
        }
        document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
        target.classList.remove("hidden");
        if($("pageTitle"))$("pageTitle").textContent=profile.role==="employer"?"Employer Dashboard":"Marketplace Review";
        document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.ccView===landing||n.dataset.view===landing));
        activePage=landing;
        document.dispatchEvent(new CustomEvent("campusconnect:employment-view",{detail:{view:landing}}));
        if(profile.role==="employer"){
          const openEmployer=window.CampusConnectOpenEmployerDashboard;
          if(typeof openEmployer==="function"){
            Promise.resolve().then(()=>openEmployer()).catch(error=>{
              const host=$("employerhomeContent");
              if(host)host.innerHTML='<div class="cc-panel"><h3>Employer workspace could not load</h3><p>'+esc(error.message||"Please refresh and try again.")+'</p><button class="btn btn-primary" type="button" onclick="window.CampusConnectOpenEmployerDashboard&&window.CampusConnectOpenEmployerDashboard().catch(e=>alert(e.message))">Try again</button></div>';
              console.error("CampusConnect employer workspace:",error);
            });
          }else{
            const host=$("employerhomeContent");
            if(host)host.innerHTML='<div class="cc-panel"><h3>Employer workspace module did not start</h3><p>Reload CampusConnect once. If this message remains, the employment module script did not load.</p></div>';
            console.error("CampusConnect: employer dashboard loader is unavailable.");
          }
        }
        const back=$("ccBackButton");if(back)back.hidden=true;
      }else{
        goView(landing);
      }
    }catch(error){
      // Do not sign out a valid Auth session just because profile loading failed.
      showApp();
      toast(error.message||"Signed in, but account details could not be loaded. Refresh or contact Admin.",true);
    }
  })();
  try{return await workspacePromise}finally{workspacePromise=null}
}
function goView(view,options={}){
  if(!currentUser&&!publicPortalViews.has(view)){
    toast("यह सुविधा इस्तेमाल करने के लिए Jobseeker Profile बनाएँ या लॉगिन करें।",true);
    openStudentSignup();return
  }
  let page=$(view+"Page");
  if(!page&&publicPortalViews.has(view)){
    document.dispatchEvent(new CustomEvent("campusconnect:ensure-public-pages",{detail:{view}}));
    page=$(view+"Page")
  }
  // Employer/Admin pages are created by the employment module after the account role is loaded.
  // Ask that module to synchronously prepare role-specific pages before declaring a section unavailable.
  if(!page&&currentUser?.id&&profile?.role){
    document.dispatchEvent(new CustomEvent("campusconnect:ensure-workspace-pages",{detail:{view,role:profile.role}}));
    page=$(view+"Page")
  }
  if(!page&&publicPortalViews.has(view)){
    page=document.createElement("section");page.id=view+"Page";page.className="page hidden";
    page.innerHTML="<div class=\"cc-panel\"><h2>Loading service…</h2><p>Please wait while this section is prepared.</p></div>";
    document.querySelector(".student-content")?.appendChild(page)
  }
  if(!page){toast("This section is unavailable for this account.",true);return}
  if(options.history!=="none"&&view!==activePage){
    const state={...(history.state||{}),ccView:view};
    if(options.history==="replace")history.replaceState(state,"","#"+encodeURIComponent(view));
    else history.pushState(state,"","#"+encodeURIComponent(view));
  }
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
  page.classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.view===view||n.dataset.ccView===view));
  $("pageTitle").textContent=({overview:"Home",profile:"My Profile",governmentjobs:"Government Jobs",privatejobs:"Private Jobs",schemes:"Schemes",education:"Education",certificates:"Certificates",admitcards:"Admit Card",results:"Results",forms:"PDF Forms",upcoming:"Last Dates",recruitment:"Latest Jobs",portalresources:"Useful Links",marketplace:"Jobseeker Work",mywork:"My Applications",studentsearch:"Search Results"})[view]||view;
  activePage=view;
  const back=$("ccBackButton");if(back)back.hidden=view==="overview";
  if(view!=="overview"&&view!=="profile")document.dispatchEvent(new CustomEvent("campusconnect:employment-view",{detail:{view}}))
}
window.addEventListener("popstate",event=>{
  const fromState=event.state?.ccView;
  const fromHash=decodeURIComponent((location.hash||"").slice(1));
  const target=fromState||fromHash||"overview";
  goView(target,{history:"none"})
});

async function handleAuth(e){
  e.preventDefault();
  if(authMode==="signup"&&!$("authForm").reportValidity())return;
  if(!db){toast("CampusConnect connection could not start. Refresh the page and try again.",true);return}
  const btn=$("authSubmit");btn.disabled=true;suppressAuthRedirect=true;
  try{
    const identity=$("email").value.trim(),password=$("password").value;
    if(!identity||!password)throw new Error("Enter your login details.");
    if(authMode==="signup"){
      const full_name=$("fullName").value.trim(),requested_role=$("requestedRole").value;
      if(!full_name)throw new Error("Enter your full name.");
      if(requested_role==="employer"){
        if(password.length<8)throw new Error("Employer password must contain at least 8 characters.");
        if(password!==$("employerConfirmPassword").value)throw new Error("Passwords do not match.");
        const payload={action:"register_employer",username:$("username").value.trim(),email:identity,password,full_name,business_name:$("businessName").value.trim(),business_type:$("businessType").value.trim(),contact_phone:$("contactPhone").value.trim(),registration_number:$("registrationNumber").value.trim(),gstin:$("gstin").value.trim(),website:$("businessWebsite").value.trim(),business_address:$("businessAddress").value.trim(),city:$("businessCity").value.trim(),state:$("businessState").value.trim(),pincode:$("businessPincode").value.trim(),description:$("businessDescription").value.trim()};
        const {data,error}=await db.functions.invoke("employer-auth",{body:payload});
        if(error)throw error;
        if(data?.error)throw new Error(data.error);
        $("authForm").reset();setAuthMode("signin");toast("Employer request submitted. Admin will verify your business details. Use your username after approval.");
      }else{
        const username=identity.toLowerCase();
        if(!/^[a-z0-9_]{4,24}$/.test(username))throw new Error("Username must be 4–24 characters (letters, numbers or underscore).");
        if(password.length<8)throw new Error("Password must contain at least 8 characters.");
        if(password!==$("employerConfirmPassword").value)throw new Error("Passwords do not match.");
        const {data,error}=await db.functions.invoke("employer-auth",{body:{action:"register_student_username",username,password,full_name}});
        if(error)throw error;
        if(data?.error)throw new Error(data.error);
        if(!data?.session)throw new Error("Account created, but automatic sign-in failed. Please sign in with your username.");
        const {data:sessionData,error:setError}=await db.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
        if(setError)throw setError;
        currentUser=sessionData.user;await enterWorkspace(sessionData.user);
        $("authForm").reset();toast("Your account is ready. You can now use your username to sign in.");
      }
    }else if(!identity.includes("@")){
      const {data,error}=await db.functions.invoke("employer-auth",{body:{action:"username_login",username:identity,password}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);
      if(!data?.session)throw new Error("Login could not be completed.");
      const {data:sessionData,error:setError}=await db.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
      if(setError)throw setError;
      currentUser=sessionData.user;await enterWorkspace(sessionData.user);
    }else{
      const {data,error}=await db.auth.signInWithPassword({email:identity,password});
      if(error)throw error;
      if(!data.user)throw new Error("Supabase did not return a user session. Please try again.");
      const {data:account}=await db.from("profiles").select("role,requested_role").eq("id",data.user.id).maybeSingle();
      if(account?.requested_role==="employer"&&account.role!=="employer"){
        await db.auth.signOut();throw new Error("Your employer request is awaiting Admin verification. Use your username after approval.");
      }
      currentUser=data.user;await enterWorkspace(data.user);
    }
  }catch(error){toast(await readableError(error),true)}
  finally{btn.disabled=false;suppressAuthRedirect=false}
}
async function signOut(){const {error}=await db.auth.signOut();if(error){toast(error.message,true);return}currentUser=null;profile=null;window.location.reload()}
// Handle both direct button taps and Enter-key form submission on mobile browsers.
$("authSubmit").addEventListener("click",handleAuth);
$("authForm").addEventListener("submit",handleAuth);
$("publicStudentSignup")?.addEventListener("click",openStudentSignup);
$("publicStudentLogin")?.addEventListener("click",openStudentLogin);
$("publicEmployerAdminLoginTop")?.addEventListener("click",openEmployerAdminLogin);
$("publicEmployerAdminLogin")?.addEventListener("click",e=>{e.preventDefault();openEmployerAdminLogin()});
$("backToPublic")?.addEventListener("click",showPublicPortal);
$("switchAuth").addEventListener("click",()=>setAuthMode(authMode==="signin"?"signup":"signin"));
$("requestedRole").addEventListener("change",updateRegistrationFields);
$("username")?.addEventListener("input",()=>{
  const value=$("username").value.trim();
  $("username").setCustomValidity(value&&!/^[A-Za-z0-9_]{4,24}$/.test(value)?"Username must be 4–24 characters and contain only English letters, numbers or underscore (_).":"");
});
$("businessWebsite")?.addEventListener("input",()=>{
  const value=$("businessWebsite").value.trim();
  $("businessWebsite").setCustomValidity(value&&!/^https?:\/\//i.test(value)?"Website must start with https:// or http:// (example: https://example.com).":"");
});
$("email")?.addEventListener("input",()=>{$("email").setCustomValidity("")});
$("studentPortalSearchForm")?.addEventListener("submit",e=>{
  e.preventDefault();
  const query=$("studentPortalSearch")?.value?.trim()||"";
  if(!query){toast("Enter a keyword to search.");$("studentPortalSearch")?.focus();return}
  goView("studentsearch");
  document.dispatchEvent(new CustomEvent("campusconnect:student-search",{detail:{query}}));
});
$("studentHomeSearchForm")?.addEventListener("submit",e=>{
  e.preventDefault();
  const query=$("studentHomeSearch")?.value?.trim()||"";
  if(!query){toast("Enter a keyword to search.");$("studentHomeSearch")?.focus();return}
  goView("studentsearch");
  document.dispatchEvent(new CustomEvent("campusconnect:student-search",{detail:{query}}));
});
document.addEventListener("click",e=>{
  const quickSearch=e.target.closest("[data-student-query]");
  if(!quickSearch)return;
  const query=quickSearch.dataset.studentQuery||"";
  if(!query)return;
  const homeSearch=$("studentHomeSearch");
  const topSearch=$("studentPortalSearch");
  if(homeSearch)homeSearch.value=query;
  if(topSearch)topSearch.value=query;
  goView("studentsearch");
  document.dispatchEvent(new CustomEvent("campusconnect:student-search",{detail:{query}}));
});
$("signOut").addEventListener("click",signOut);
document.addEventListener("click",e=>{if(e.target.closest("[data-public-signup]"))openStudentSignup()});
document.addEventListener("click",e=>{const n=e.target.closest("[data-view]");if(n){if(n.dataset.resourceCategory)document.dispatchEvent(new CustomEvent("campusconnect:resource-category",{detail:{category:n.dataset.resourceCategory}}));goView(n.dataset.view)}const cc=e.target.closest("[data-cc-view]");if(cc)goView(cc.dataset.ccView)});
document.addEventListener("submit",async e=>{
  if(e.target.id==="recoveryForm"){
    e.preventDefault();const p=$("newPassword").value;
    if(p!==$("employerConfirmPassword").value){toast("Passwords do not match.",true);return}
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
  const {data,error}=await db.from("profiles").update({full_name,qualification:$("profileQualification").value.trim(),course:$("profileCourse").value.trim(),state:$("profileState").value.trim(),interests:$("profileInterests").value.trim()}).eq("id",currentUser.id).select().single();
  if(error){toast(error.message,true);return}
  profile=data;$("sideName").textContent=full_name;$("welcomeTitle").textContent="Welcome, "+full_name.split(" ")[0];try{localStorage.setItem("cc_student_preferences_"+currentUser.id,JSON.stringify({qualification:data.qualification||"",course:data.course||"",state:data.state||"",interests:(data.interests||"").split(",").map(x=>x.trim()).filter(Boolean)}));}catch{}toast("Jobseeker profile updated.")
});
$("forgotPasswordLink").addEventListener("click",async()=>{
  const email=$("email").value.trim();
  if(!email||!email.includes("@")){toast(email?"This account has no email address for self-service reset. Contact Admin for a password reset.":"Enter your registered email address, or contact Admin if you registered with a username only.",true);$("email").focus();return}
  const btn=$("forgotPasswordLink");btn.disabled=true;
  try{
    const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});
    if(error)throw error;
    toast("Password reset request sent. Check your inbox and spam folder for the reset link.");
  }catch(error){toast(error.message||"Password reset could not be sent. Try again later.",true)}
  finally{btn.disabled=false}
});
setAuthMode("signin");
if(!db){showPublicPortal();toast("CampusConnect could not connect to Supabase. Public information may not load until the connection returns.",true)}
else{
  db.auth.getSession().then(async ({data,error})=>{
    if(error){try{await db.auth.signOut({scope:"local"})}catch{}showPublicPortal();toast("Your previous login session expired. Please sign in again.",true);return}
    if(data.session){currentUser=data.session.user;enterWorkspace(data.session.user)}else showPublicPortal()
  }).catch(error=>{showPublicPortal();toast(error.message||"Could not restore your session.",true)});
  db.auth.onAuthStateChange((event,session)=>{
    if(event==="PASSWORD_RECOVERY"){$("recoveryModal").classList.remove("hidden");return}
    if(session?.user){currentUser=session.user;if(event==="SIGNED_IN"&&!profile&&!suppressAuthRedirect)queueMicrotask(()=>enterWorkspace(session.user))}
    else if(event==="SIGNED_OUT"){currentUser=null;profile=null;showPublicPortal()}
  });
}

$("ccBackButton")?.addEventListener("click",()=>{if(activePage==="overview")return;if(history.state?.ccView||location.hash)history.back();else goView("overview",{history:"replace"})});
