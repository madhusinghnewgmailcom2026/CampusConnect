/* CampusConnect Employment Marketplace UI. Requires employment_marketplace_v1.sql. */
(function () {
  const $ = (id) => document.getElementById(id);
  const views = {
    governmentjobs: ["student", "Government Jobs"],
    privatejobs: ["student", "Private Jobs"],
    schemes: ["student", "Government Schemes & Scholarships"],
    education: ["student", "Education & Admissions"],
    admitcards: ["student", "Admit Cards"],
    results: ["student", "Results & Merit Lists"],
    forms: ["student", "PDF Forms & Applications"],
    certificates: ["student", "Certificates"],
    upcoming: ["student", "Upcoming Dates & Events"],
    marketplace: ["student", "Find Work"],
    recruitment: ["student", "Govt & Private Jobs"],
    portalresources: ["student", "Jobseeker Resources"],
    studentsearch: ["student", "Search Results"],
    mywork: ["student", "My Work"],
    employerhome: ["employer", "Employer Dashboard"],
    employerjobs: ["employer", "Post & Manage Jobs"],
    employerapplicants: ["employer", "Applicants & Work"],
    employercertificates: ["employer", "Certificate Management"],
    employerseal: ["employer", "Seal & Stamp Management"],
    marketplaceadmin: ["admin", "Marketplace Review"],
    recruitmentadmin: ["admin", "Manage Recruitment"],
    portalresourcesadmin: ["admin", "PDF Forms & Resource Manager"],
    certificatesadmin: ["admin", "Certificate Oversight"]
  };
  let activeView = "marketplace";
  let employerProfile = null;

  const safe = (value) => typeof esc === "function" ? esc(value ?? "") : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const PORTAL_PDF_BUCKET = "campusconnect-uploads";
  const PORTAL_PDF_PREFIX = "storage:";
  async function resourceDocumentHref(value) {
    if (!value) return "";
    const raw = String(value);
    if (raw.startsWith(PORTAL_PDF_PREFIX)) {
      const {data,error} = await db.storage.from(PORTAL_PDF_BUCKET).createSignedUrl(raw.slice(PORTAL_PDF_PREFIX.length),3600);
      if (error) { console.warn("Portal PDF link could not be created:",error.message); return ""; }
      return data?.signedUrl || "";
    }
    return safeExternalUrl(raw) || "";
  }
  const hindiMode = () => window.CampusConnectLanguage?.get?.() === "hi";
  const localized = (notice, field) => hindiMode() && notice[field + "_hi"] ? notice[field + "_hi"] : (notice[field] || "");
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const page = (id, title, subtitle) => {
    if ($(id + "Page")) return;
    const el = document.createElement("section");
    el.id = id + "Page";
    el.className = "page hidden";
    const studentHeader = profile?.role === "student"
      ? '<div class="cc-inner-page-head"><div class="cc-inner-breadcrumb"><button type="button" data-view="overview">Home</button><span>›</span><span>Jobseeker Portal</span></div><div class="cc-inner-title-row"><div><div class="cc-inner-eyebrow">CAMPUSCONNECT INFORMATION DESK</div><h1>' + safe(title) + '</h1><p>' + safe(subtitle) + '</p></div><span class="cc-inner-tag">JOBSEEKER SERVICES</span></div></div>'
      : '<div class="toolbar"><div><h3>' + title + '</h3><p class="muted">' + subtitle + '</p></div></div>';
    el.innerHTML = studentHeader + '<div id="' + id + 'Content"></div>';
    document.querySelector(".content")?.appendChild(el);
  };
  const nav = (id, label) => {
    if (document.querySelector('[data-cc-view="' + id + '"], [data-view="' + id + '"]')) return;
    const el = document.createElement("button");
    el.className = "nav-item";
    el.type = "button";
    el.dataset.ccView = id;
    el.innerHTML = '<span>▸</span> ' + label;
    document.querySelector(".sidebar nav")?.appendChild(el);
  };
  const panel = (html) => '<div class="cc-panel">' + html + '</div>';
  const msg = (text) => '<p class="cc-muted">' + safe(text) + '</p>';
  const certificateVerificationUrl = (code) => "https://madhusinghnewgmailcom2026.github.io/CampusConnect/verify-certificate.html?code=" + encodeURIComponent(code || "");
  const certificateDateLabel = (value) => value ? new Date(value).toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"}) : "Date not available";
  const certificateDashboardMarkup = (cert, role) => {
    if (!cert) return '<div class="cc-certificate-status"><p class="cc-muted">Certificate record not available yet. Refresh to check the latest status.</p><button class="btn btn-quiet btn-small" type="button" data-cc-refresh-cert="' + role + '">Refresh certificate status</button></div>';
    const verifyUrl = certificateVerificationUrl(cert.certificate_code);
    return '<div class="cc-certificate-status"><p><b>Certificate issued</b> · ' + safe(cert.employer_name || "Employer") + '</p><p class="cc-muted">Certificate ID: <b>' + safe(cert.certificate_code) + '</b> · Completed: ' + safe(certificateDateLabel(cert.completed_at)) + '</p><div class="cc-actions"><a class="btn btn-quiet btn-small" href="' + safe(verifyUrl) + '" target="_blank" rel="noopener noreferrer">Verify Certificate Online</a></div></div>';
  };

  function readStudentPreferences() {
    try { const stored=JSON.parse(localStorage.getItem("cc_student_preferences_"+(profile?.id||"guest"))||"null"); if(stored)return stored; } catch {} return {qualification:profile?.qualification||"",course:profile?.course||"",state:profile?.state||"",interests:(profile?.interests||"").split(",").map(x=>x.trim()).filter(Boolean)};
  }
  async function saveStudentPreferences(event) {
    event.preventDefault();
    const preferences={
      qualification:$("ccStudentQualification")?.value||"",
      course:$("ccStudentCourse")?.value?.trim()||"",
      state:$("ccStudentState")?.value||"",
      interests:($("ccStudentInterests")?.value||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,8)
    };
    try { localStorage.setItem("cc_student_preferences_"+(profile?.id||"guest"),JSON.stringify(preferences)); }
    catch { toast("Could not save preferences in this browser.",true); return; }
    if(currentUser?.id&&profile?.role==="student"){
      const {error}=await db.from("profiles").update({qualification:preferences.qualification,course:preferences.course,state:preferences.state,interests:preferences.interests.join(", ")}).eq("id",currentUser.id);
      if(error){toast("Device preferences saved, but account profile sync failed: "+error.message,true);return;}
      profile={...profile,qualification:preferences.qualification,course:preferences.course,state:preferences.state,interests:preferences.interests.join(", ")};
    }
    const summary=$("ccStudentPreferenceSummary");
    if(summary) summary.textContent=[preferences.qualification,preferences.course,preferences.state,...preferences.interests].filter(Boolean).join(" · ")||"All opportunities will be shown.";
    const panel=$("ccStudentPreferences"); if(panel) panel.open=false;
    // Preference changes must bypass the short home-feed cache.
    window.__ccPortalHomeLoadedAt = 0;
    loadStudentPortalHome();
    toast("Your student preferences have been saved.");
  }

  async function loadStudentImportantAlerts() {
    const alertHost = $("ccStudentDeadlineAlerts");
    const progressHost = $("ccStudentProgressSummary");
    if (!alertHost || !progressHost || profile?.role !== "student" || !currentUser?.id) return;
    const now = new Date();
    const today = [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
    const [noticesResult, resourcesResult, jobsResult, appsResult, assignmentsResult] = await Promise.all([
      db.from("job_recruitment_notices").select("id,title,organization,job_type,last_date").eq("status","published").gte("last_date",today).order("last_date",{ascending:true}).limit(8),
      db.from("student_portal_resources").select("id,title,organization,category,last_date").eq("status","published").gte("last_date",today).order("last_date",{ascending:true}).limit(8),
      db.from("employment_jobs").select("id,title,category,application_deadline").eq("status","published").gte("application_deadline",today).order("application_deadline",{ascending:true}).limit(8),
      db.from("employment_applications").select("id,status").eq("student_id",currentUser.id),
      db.from("employment_assignments").select("id,status").eq("student_id",currentUser.id)
    ]);
    const dataError = noticesResult.error || resourcesResult.error || jobsResult.error || appsResult.error || assignmentsResult.error;
    if (dataError) {
      alertHost.innerHTML = msg("Important alerts could not load: " + dataError.message);
      progressHost.innerHTML = msg("Your progress summary could not load.");
      return;
    }
    const alerts = [
      ...(noticesResult.data||[]).map(r=>({title:r.title,org:r.organization,date:r.last_date,kind:r.job_type==="government"?"सरकारी नौकरी":"प्राइवेट नौकरी",view:r.job_type==="government"?"governmentjobs":"privatejobs"})),
      ...(resourcesResult.data||[]).map(r=>({title:r.title,org:r.organization,date:r.last_date,kind:resourceCategories[r.category]||"Jobseeker Update",view:r.category==="scholarship"||r.category==="scheme"?"schemes":"portalresources",category:r.category})),
      ...(jobsResult.data||[]).map(r=>({title:r.title,org:r.category,date:r.application_deadline,kind:"Work / Internship",view:"marketplace"}))
    ].filter(r=>r.date && r.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,7);
    const dateLabel = value => new Date(value+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});
    const daysLeft = value => Math.round((new Date(value+"T00:00:00")-new Date(today+"T00:00:00"))/86400000);
    alertHost.innerHTML = alerts.length ? alerts.map(r=>{
      const days=daysLeft(r.date), urgency=days===0?"आज अंतिम तारीख़":days===1?"कल अंतिम तारीख़":days<=7?days+" दिन शेष":"आगामी";
      return '<article class="cc-student-alert-row"><div><span class="cc-student-alert-kind">'+safe(r.kind)+'</span><b>'+safe(r.title)+'</b><small>'+safe(r.org||"Official update")+' · Last date: '+safe(dateLabel(r.date))+'</small></div><span class="cc-student-alert-urgency '+(days<=1?"urgent":days<=7?"soon":"")+'">'+urgency+'</span><button type="button" data-view="'+r.view+'" '+(r.category?'data-resource-category="'+r.category+'"':'')+'>देखें</button></article>';
    }).join("") : msg("अभी कोई upcoming last date उपलब्ध नहीं है। नए updates के लिए बाद में देखें।");
    const apps=appsResult.data||[], assignments=assignmentsResult.data||[];
    const count=(list,states)=>list.filter(x=>states.includes(String(x.status||"").toLowerCase())).length;
    const activeApps=apps.filter(x=>!["declined","rejected","withdrawn","cancelled"].includes(String(x.status||"").toLowerCase())).length;
    const accepted= count(apps,["accepted"]);
    const pending=count(apps,["submitted","pending","shortlisted"]);
    const activeWork=assignments.filter(x=>["in_progress","revision_requested","assigned","accepted"].includes(String(x.status||"").toLowerCase())).length;
    const completed= count(assignments,["completed","approved"]);
    progressHost.innerHTML='<div class="cc-student-progress-grid">'+
      '<div><strong>'+apps.length+'</strong><span>Total applications</span></div>'+
      '<div><strong>'+pending+'</strong><span>Under review / shortlisted</span></div>'+
      '<div><strong>'+accepted+'</strong><span>Accepted</span></div>'+
      '<div><strong>'+activeWork+'</strong><span>Work in progress</span></div>'+
      '<div><strong>'+completed+'</strong><span>Work completed</span></div></div>'+
      '<p class="cc-muted">'+activeApps+' active application(s) · '+assignments.length+' work assignment(s)</p>';
  }

  function installStudentPreferences() {
    const form=$("ccStudentPreferenceForm");
    if(!form||form.dataset.ready==="1")return;
    form.dataset.ready="1";
    const saved=readStudentPreferences();
    if($("ccStudentQualification"))$("ccStudentQualification").value=saved.qualification||"";
    if($("ccStudentCourse"))$("ccStudentCourse").value=saved.course||"";
    if($("ccStudentState"))$("ccStudentState").value=saved.state||"";
    if($("ccStudentInterests"))$("ccStudentInterests").value=(saved.interests||[]).join(", ");
    const summary=$("ccStudentPreferenceSummary");
    if(summary)summary.textContent=[saved.qualification,saved.course,saved.state,...(saved.interests||[])].filter(Boolean).join(" · ")||"अपनी पढ़ाई और रुचि चुनें — उपयोगी अवसर पहले दिखेंगे।";
    form.addEventListener("submit",saveStudentPreferences);
  }
  function installPublicPages() {
    const publicViews = new Set(["governmentjobs","privatejobs","schemes","education","certificates","admitcards","results","forms","upcoming","marketplace","recruitment","portalresources","studentsearch"]);
    Object.entries(views).forEach(([id, info]) => {
      if (info[0] === "student" && publicViews.has(id)) page(id, info[1], "Browse published opportunities and official student information.");
    });
  }

  function install() {
    if (typeof db === "undefined" || !profile) return;
    Object.entries(views).forEach(([id, info]) => {
      if (info[0] === profile.role) {
        const alreadyInStudentPortal = profile.role === "student" && ["marketplace","recruitment","portalresources","studentsearch","mywork","governmentjobs","privatejobs","schemes","education","admitcards","results","forms","certificates","upcoming"].includes(id);
        if (!alreadyInStudentPortal) nav(id, info[1]);
        page(id, info[1], "CampusConnect Jobseeker Employment Marketplace");
      }
    });
    if (profile.role === "student") { installStudentPreferences(); loadStudentImportantAlerts(); }
    if (profile.role === "student" && typeof loadStudentPortalHome === "function") loadStudentPortalHome();
    if (profile.role === "student" || profile.role === "employer" || profile.role === "admin") {
      document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
      $("overviewPage")?.classList.remove("hidden");
    }
    if (profile.role === "employer") {
      $("overviewPage")?.classList.add("hidden");
      $("employerhomePage")?.classList.remove("hidden");
      activeView = "employerhome";
    } else if (profile.role === "admin") {
      // Admin opens on its real control-panel section, never the public overview.
      activeView = "marketplaceadmin";
      $("overviewPage")?.classList.add("hidden");
      $("marketplaceadminPage")?.classList.remove("hidden");
    } else if (profile.role === "student" && profile.requested_role === "employer") {
      // Employer access is not granted until an Admin approves the request.
      const host = $("overviewPage");
      if (host && !$("employerRequestNotice")) {
        const notice = document.createElement("div");
        notice.id = "employerRequestNotice";
        notice.className = "cc-panel";
        notice.innerHTML = "<h3>Employer account request pending</h3><p class='cc-muted'>Your account remains a Jobseeker account until an administrator approves your Employer request.</p>";
        host.appendChild(notice);
      }
    }
  }


  function savedJobKey(){return "cc_saved_jobs_"+(profile?.id||currentUser?.id||"guest");}
  function readSavedJobs(){try{const v=JSON.parse(localStorage.getItem(savedJobKey())||"[]");return Array.isArray(v)?v.filter(Boolean):[];}catch{return [];}}
  function saveJob(jobId){
    if(!currentUser?.id||profile?.role!=="student"){toast("Save करने के लिए Jobseeker account में login करें।",true);return;}
    const ids=readSavedJobs();if(ids.includes(String(jobId))){toast("यह अवसर पहले से Saved है।");return;}
    ids.unshift(String(jobId));try{localStorage.setItem(savedJobKey(),JSON.stringify(ids.slice(0,100)));toast("Opportunity Saved.");loadSavedJobs();}catch{toast("इस device में save नहीं हो सका।",true);}
  }
  function removeSavedJob(jobId){try{localStorage.setItem(savedJobKey(),JSON.stringify(readSavedJobs().filter(id=>id!==String(jobId))));loadSavedJobs();toast("Saved list से हटा दिया गया।");}catch{toast("Saved list update नहीं हो सकी।",true);}}
  async function loadSavedJobs(){
    const host=$("ccSavedOpportunityList"),count=$("ccSavedOpportunityCount");if(!host)return;
    const ids=readSavedJobs();if(count)count.textContent=ids.length+" Saved";
    if(!ids.length){host.innerHTML='<p class="cc-portal-empty">अभी कोई नौकरी सेव नहीं है। Jobseeker Work में ☆ Save दबाएँ।</p>';return;}
    const {data,error}=await db.from("employment_jobs").select("id,title,category,job_type,work_mode,application_deadline,status").in("id",ids).eq("status","published");
    if(error){host.innerHTML=msg("Saved jobs load नहीं हो सकीं: "+error.message);return;}
    const rows=data||[],available=new Set(rows.map(x=>String(x.id)));
    try{localStorage.setItem(savedJobKey(),JSON.stringify(ids.filter(id=>available.has(id))));}catch{}
    if(count)count.textContent=rows.length+" Saved";
    const applications=rows.length?await db.from("employment_applications").select("job_id").eq("student_id",currentUser.id).in("job_id",rows.map(x=>x.id)): {data:[],error:null};
    if(applications.error){host.innerHTML=msg("Application status नहीं जाँचा जा सका: "+applications.error.message);return;}
    const applied=new Set((applications.data||[]).map(x=>String(x.job_id)));
    const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
    host.innerHTML=rows.length?rows.map(j=>{
      const closed=j.application_deadline&&j.application_deadline<today,done=applied.has(String(j.id));
      const label=done?"Application submitted":closed?"Applications closed":"One-Tap Apply";
      return '<article class="cc-saved-row"><div><b>'+safe(j.title)+'</b><small>'+safe(j.category||"Jobseeker opportunity")+' · '+safe(j.work_mode||"Flexible")+(j.application_deadline?" · Last date: "+safe(j.application_deadline):"")+'</small></div><div class="cc-saved-actions"><button type="button" class="btn btn-primary btn-small" data-cc-apply="'+safe(j.id)+'"'+(done||closed?" disabled":"")+'>'+label+'</button><button type="button" class="cc-save-remove" data-cc-remove-job="'+safe(j.id)+'">Remove</button></div></article>';
    }).join(""):'<p class="cc-portal-empty">आपकी Saved jobs अब published नहीं हैं।</p>';
  }

  async function loadJobs() {
    const host = $("marketplaceContent");
    if (!host) return;
    const signedInStudent=!!currentUser?.id&&profile?.role==="student";
    if(currentUser?.id&&!signedInStudent){host.innerHTML=panel(msg("Jobseeker accounts can apply for these opportunities."));return;}
    host.innerHTML = msg("Loading available work…");
    const [jobsResult, applicationsResult] = await Promise.all([
      db.from("employment_jobs").select("id,title,description,job_type,category,skills_required,work_mode,city,hours_per_week,compensation_amount,compensation_type,currency,application_deadline,status,created_at,updated_at").eq("status", "published").order("created_at", { ascending: false }).limit(100),
      signedInStudent?db.from("employment_applications").select("job_id,status").eq("student_id", currentUser.id):Promise.resolve({data:[],error:null})
    ]);
    if (jobsResult.error) {
      host.innerHTML = panel("<h3>Unable to load opportunities</h3>" + msg(jobsResult.error.message));
      return;
    }
    if (applicationsResult.error) {
      host.innerHTML = panel("<h3>Unable to check your applications</h3>" + msg(applicationsResult.error.message));
      return;
    }
    const appliedJobIds = new Set((applicationsResult.data || []).map(a => a.job_id));
    const jobs = jobsResult.data || [];
    host.innerHTML = panel('<h3>Available work</h3><p class="cc-muted">No student registration fee. Compensation shown is the employer-proposed amount.</p>' +
      (jobs.length ? jobs.map(j => {
        const alreadyApplied = appliedJobIds.has(j.id);
        const now = new Date();
        const todayLocal = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
        const deadlinePassed = j.application_deadline && j.application_deadline < todayLocal;
        const buttonText = alreadyApplied ? "Application submitted" : deadlinePassed ? "Applications closed" : signedInStudent ? "Apply Now" : "Create profile to apply";
        const disabled = alreadyApplied || deadlinePassed ? " disabled" : "";
        return '<article class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + safe(j.category) + ' · ' + safe(j.job_type) + ' · ' + safe(j.work_mode) + '</p><p>' + money(j.compensation_amount) + ' · ' + safe(j.compensation_type) + (j.hours_per_week ? ' · ' + j.hours_per_week + ' hrs/week' : '') + '</p><p>' + safe(j.description) + '</p>' + (j.application_deadline ? '<p class="cc-muted">Last date: ' + safe(j.application_deadline) + '</p>' : '') + '</div><div class="cc-saved-actions">' + (signedInStudent?'<button type="button" class="cc-save-opportunity" data-cc-save-job="' + j.id + '">☆ Save</button><button class="btn btn-primary btn-small" data-cc-apply="' + j.id + '"' + disabled + '>' + buttonText + '</button>':'<button class="btn btn-primary btn-small" data-public-signup>Create profile to apply</button>') + '</div></article>';
      }).join("") : msg("No published jobs yet. Check again soon.")) +
      '<p class="cc-muted">You can submit one application per opportunity. Track submitted applications under My Work.</p></div>');
  }

  async function applyToJob(jobId) {
    if (!currentUser?.id || profile?.role !== "student") {
      toast("Only signed-in Jobseeker accounts can apply.", true);
      return;
    }
    const { data: job, error: jobError } = await db.from("employment_jobs")
      .select("id,status,application_deadline").eq("id", jobId).maybeSingle();
    if (jobError || !job) { toast(jobError?.message || "This opportunity is no longer available.", true); return; }
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    if (job.status !== "published") { toast("This opportunity is no longer accepting applications.", true); loadJobs(); return; }
    if (job.application_deadline && job.application_deadline < today) { toast("The application deadline has passed.", true); loadJobs(); return; }
    const { data: existing, error: checkError } = await db.from("employment_applications")
      .select("id").eq("job_id", jobId).eq("student_id", currentUser.id).maybeSingle();
    if (checkError) { toast("Could not check your application: " + checkError.message, true); return; }
    if (existing) {
      toast("You have already applied for this opportunity. Check My Work.");
      loadJobs();
      return;
    }
    const cover_note = "";
    const { error } = await db.from("employment_applications").insert({
      job_id: jobId,
      student_id: currentUser.id,
      cover_note: null
    });
    if (error) {
      const message = /duplicate key|unique constraint/i.test(error.message)
        ? "You have already applied for this opportunity. Check My Work."
        : error.message;
      toast(message, true);
      loadJobs();
      return;
    }
    toast("Application submitted successfully. You can track it under My Work.");
    loadJobs();
  }

  async function loadMyWork() {
    const host = $("myworkContent");
    if (!host || !currentUser?.id || profile?.role !== "student") return;
    host.innerHTML = msg("Loading your applications and assignments…");
    const [{ data: apps, error: appError }, { data: assignments, error: assignError }, { data: submissions, error: submissionError }, { data: interviews, error: interviewError }, { data: certificates, error: certError }, { data: reviews, error: reviewError }] = await Promise.all([
      db.from("employment_applications").select("id,status,created_at,employment_jobs(title,compensation_amount,compensation_type)").eq("student_id", currentUser.id).order("created_at", { ascending: false }),
      db.from("employment_assignments").select("*,employment_jobs(title,description,work_mode,city)").eq("student_id", currentUser.id).order("created_at", { ascending: false }),
      db.from("employment_submissions").select("id,assignment_id,status,submitted_at,employer_feedback,message,attachment_urls").eq("student_id", currentUser.id).order("submitted_at", { ascending: false }),
      db.from("employment_interviews").select("*").eq("student_id", currentUser.id).order("scheduled_at", { ascending: true }),
      db.from("employment_certificates").select("*").eq("student_id", currentUser.id).order("completed_at", { ascending: false }),
      db.from("employment_reviews").select("assignment_id,reviewer_id").eq("reviewer_id", currentUser.id)
    ]);
    if (appError || assignError || submissionError || interviewError || certError || reviewError) {
      host.innerHTML = panel("<h3>Unable to load My Work</h3>" + msg((appError || assignError || submissionError || interviewError || certError || reviewError).message));
      return;
    }
    const interviewByAssignment = new Map((interviews || []).map(i => [i.assignment_id, i]));
    const statusLabel = (status) => ({
      submitted: "Submitted — waiting for employer review",
      shortlisted: "Shortlisted",
      accepted: "Accepted — work assignment created",
      declined: "Not selected",
      in_progress: "Work in progress",
      revision_requested: "Revision requested",
      approved: "Completed",
      completed: "Completed",
      cancelled: "Cancelled"
    }[status] || String(status || "Pending").replaceAll("_", " "));
    const latestSubmission = new Map();
    (submissions || []).forEach(s => {
      if (!latestSubmission.has(s.assignment_id)) latestSubmission.set(s.assignment_id, s);
    });
    const submissionAttachmentHtmlById = new Map();
    await Promise.all((submissions || []).map(async sub => submissionAttachmentHtmlById.set(sub.id, await submissionAttachmentMarkup(sub.attachment_urls))));
    const certificateByAssignment = new Map((certificates || []).map(cert => [cert.assignment_id, cert]));
    const reviewedAssignments = new Set((reviews || []).map(review => review.assignment_id));
    const applicationHtml = (apps || []).map(a =>
      '<div class="cc-row"><div><b>' + safe(a.employment_jobs?.title || "Job") + '</b><p>Status: <b>' + safe(statusLabel(a.status)) + '</b></p><p>' + money(a.employment_jobs?.compensation_amount) + ' · ' + safe(a.employment_jobs?.compensation_type || "") + '</p><p class="cc-muted">Applied: ' + safe(new Date(a.created_at).toLocaleDateString("en-IN")) + '</p></div></div>'
    ).join("");
    const assignmentHtml = (assignments || []).map(a => {
      const latest = latestSubmission.get(a.id);
      const canSubmit = ["in_progress", "revision_requested"].includes(a.status) && (!latest || latest.status === "revision_requested");
      const workState = latest?.status === "submitted" ? "Work submitted — waiting for employer review" :
        latest?.status === "revision_requested" ? "Employer requested a revision" :
        latest?.status === "approved" || a.status === "approved" || a.status === "completed" ? "Work completed" :
        statusLabel(a.status);
      const interview = interviewByAssignment.get(a.id);
      const interviewStatus = interview ? ({proposed:"Interview invitation — waiting for your acceptance",confirmed:"Accepted — click Done when finished",declined:"Declined",completed:"Done",cancelled:"Cancelled"}[interview.status] || interview.status) : "";
      const interviewDate = interview?.scheduled_at ? new Date(interview.scheduled_at).toLocaleString("en-IN", {dateStyle:"medium",timeStyle:"short"}) : "";
      const interviewModeLabel = interview?.interview_mode === "in_person" ? "In person" : interview?.interview_mode === "phone" ? "Phone" : "Online";
      const interviewHtml = interview ? '<div class="cc-interview"><p><b>Interview:</b> <b>' + safe(interviewStatus) + '</b></p>' +
        (interviewDate ? '<p>Date & time: ' + safe(interviewDate) + '</p>' : '') +
        '<p>Mode: ' + safe(interviewModeLabel) + '</p>' +
        (interview.meeting_details ? '<p>Details: ' + safe(interview.meeting_details) + '</p>' : '') +
        (interview.status === "proposed" ? '<div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-interview-response="confirmed" data-interview="' + interview.id + '">Accept</button><button class="btn btn-quiet btn-small" data-cc-interview-response="declined" data-interview="' + interview.id + '">Decline</button></div>' : '') +
        (interview.status === "confirmed" ? '<div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-interview-response="completed" data-interview="' + interview.id + '">Done</button></div>' : '') + '</div>' : '<div class="cc-interview"><p><b>Interview is optional.</b> Your work assignment is active. You can continue without an interview.</p></div>';
      return '<div class="cc-row"><div><b>' + safe(a.employment_jobs?.title || "Assigned work") + '</b><p>Status: <b>' + safe(workState) + '</b></p><p>Agreed amount: ' + money(a.agreed_amount) + '</p>' +
        (a.due_at ? '<p>Due date: ' + safe(new Date(a.due_at).toLocaleDateString("en-IN")) + '</p>' : '') +
        (a.employment_jobs?.work_mode ? '<p>' + safe(a.employment_jobs.work_mode) + (a.employment_jobs.city ? ' · ' + safe(a.employment_jobs.city) : '') + '</p>' : '') +
        (a.employment_jobs?.description ? '<p>' + safe(a.employment_jobs.description) + '</p>' : '') +
        interviewHtml +
        (latest?.employer_feedback ? '<p><b>Employer feedback:</b> ' + safe(latest.employer_feedback) + '</p>' : '') +
        (latest?.message ? '<p><b>Your submission note:</b> ' + safe(latest.message) + '</p>' : '') +
        (latest ? (submissionAttachmentHtmlById.get(latest.id) || '') : '') +
        (canSubmit ? '<form class="cc-form cc-work-submit-form" data-cc-work-form="' + a.id + '"><label>Describe your completed work (optional if files are attached)<textarea name="message" rows="3" maxlength="5000" placeholder="Summarise the work completed and any important details"></textarea></label><label>Attach files<input name="files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.mp4,.webm,.mov,.mp3,.m4a,.wav,.ogg,application/pdf,image/*,video/*,audio/*"><small class="cc-muted">PDF, images, videos or audio · up to 10 files · maximum 50 MB per file.</small></label><button class="btn btn-primary btn-small" type="submit">' + (a.status === "revision_requested" ? "Resubmit revised work" : "Submit completed work") + '</button></form>' : '') +
        ((a.status === "completed" || a.status === "approved" || latest?.status === "approved") ? '<div class="cc-actions">' +
          (certificateByAssignment.has(a.id) && certificateByAssignment.get(a.id).status === "active" ? '<button class="btn btn-primary btn-small" data-cc-certificate="' + certificateByAssignment.get(a.id).id + '">View / Print Employer Certificate</button>' : (certificateByAssignment.has(a.id) ? '<span class="cc-muted">Certificate revoked — verify status online.</span>' : '')) +
          certificateDashboardMarkup(certificateByAssignment.get(a.id), "student") +
          (!reviewedAssignments.has(a.id) ? '<button class="btn btn-quiet btn-small" data-cc-rate="' + a.id + '" data-review-role="student">Rate Employer</button>' : '<span class="cc-muted">Feedback submitted</span>') +
          '</div>' : '') +
        '</div></div>';
    }).join("");
    const walletHtml=(certificates||[]).map(cert=>{
      const inactive=cert.status!=="active";
      const reasonHtml=inactive&&cert.revocation_reason?'<p class="cc-muted">Revocation reason: '+safe(cert.revocation_reason)+'</p>':"";
      return '<article class="cc-row"><div><span class="cc-muted">'+safe(certificateTypeLabel(cert.certificate_type))+' · '+safe((cert.status||"unknown").toUpperCase())+'</span><h3>'+safe(cert.work_title)+'</h3><p>Issued by: <b>'+safe(cert.employer_name)+'</b></p><p>Certificate ID: <b>'+safe(cert.certificate_code)+'</b></p><p class="cc-muted">Issued: '+safe(certificateDateLabel(cert.created_at))+'</p><div class="cc-actions">'+(inactive?'<span class="cc-muted">'+safe((cert.status||"Inactive").toUpperCase())+' — printing disabled.</span>':'<button class="btn btn-primary btn-small" data-cc-certificate="'+cert.id+'">View / Print PDF</button>')+'<a class="btn btn-quiet btn-small" href="'+safe(certificateVerificationUrl(cert.certificate_code))+'" target="_blank" rel="noopener noreferrer">Verify / Share</a></div>'+reasonHtml+'</div></article>';
    }).join("");
    host.innerHTML = panel('<h3>My Applications</h3>' + (applicationHtml || msg("You have not applied to any jobs yet."))) +
      panel('<h3>My Work & Experience History</h3><p class="cc-muted">Completed assignments and certificates are saved here for your resume.</p>' + (assignmentHtml || msg("No work has been assigned to you yet."))) +
      panel('<h3>My Certificate Wallet</h3><p class="cc-muted">All certificates issued to you by employers appear here. Download, print or share their verification link.</p>'+(walletHtml||msg("No certificates issued yet.")));
  }

  async function submissionAttachmentMarkup(paths) {
    const list = Array.isArray(paths) ? paths.filter(p => typeof p === "string" && p.startsWith("work-submissions/")) : [];
    if (!list.length) return "";
    const links = await Promise.all(list.map(async path => {
      const { data, error } = await db.storage.from("campusconnect-uploads").createSignedUrl(path, 600);
      if (error || !data?.signedUrl) return "";
      const filename = path.split("/").pop().replace(/^[0-9a-f-]{20,}-/i, "");
      return '<a class="btn btn-quiet btn-small" href="' + safe(data.signedUrl) + '" target="_blank" rel="noopener noreferrer">' + safe(filename || "Open attachment") + '</a>';
    }));
    const valid = links.filter(Boolean);
    return valid.length ? '<div class="cc-work-attachments"><b>Attachments</b><div class="cc-actions">' + valid.join("") + '</div></div>' : '<p class="cc-muted">Attachments are temporarily unavailable.</p>';
  }

  async function submitWork(id, form) {
    if (!currentUser?.id || profile?.role !== "student") { toast("Sign in with a Student account to submit work.", true); return; }
    const message = String(form.elements.namedItem("message")?.value || "").trim();
    const files = Array.from(form.elements.namedItem("files")?.files || []);
    if (!message && !files.length) { toast("Add a work description or attach at least one file.", true); return; }
    if (files.length > 10) { toast("You can attach up to 10 files.", true); return; }
    const maxBytes = 50 * 1024 * 1024;
    const mimeByExtension = {pdf:"application/pdf",jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",gif:"image/gif",mp4:"video/mp4",webm:"video/webm",mov:"video/quicktime",mp3:"audio/mpeg",m4a:"audio/mp4",wav:"audio/wav",ogg:"audio/ogg"};
    const allowed = new Set([...Object.values(mimeByExtension), "audio/webm"]);
    for (const file of files) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const mime = file.type || mimeByExtension[ext] || "";
      if (file.size > maxBytes) { toast(file.name + " exceeds the 50 MB per-file limit.", true); return; }
      if (!allowed.has(mime) || (mimeByExtension[ext] && mime !== mimeByExtension[ext] && !(ext === "webm" && mime === "audio/webm"))) { toast(file.name + " is not a supported PDF, image, video or audio file.", true); return; }
    }
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.textContent = "Uploading files…"; }
    const uploadedPaths = [];
    const bucket = db.storage.from("campusconnect-uploads");
    try {
      for (const file of files) {
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        const contentType = file.type || mimeByExtension[ext];
        const cleanName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "").slice(-90) || "attachment";
        const uuid = globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2));
        const path = "work-submissions/" + id + "/" + currentUser.id + "/" + uuid + "-" + cleanName;
        const { error: uploadError } = await bucket.upload(path, file, { contentType, upsert: false });
        if (uploadError) throw new Error("Upload failed for " + file.name + ": " + uploadError.message);
        uploadedPaths.push(path);
      }
      if (button) button.textContent = "Submitting for review…";
      const { error } = await db.rpc("student_submit_work", {
        p_assignment_id: id,
        p_message: message,
        p_attachment_paths: uploadedPaths
      });
      if (error) throw new Error(error.message);
      toast("Work and attachments submitted successfully for employer review.");
      await loadMyWork();
    } catch (error) {
      if (uploadedPaths.length) {
        const { error: cleanupError } = await bucket.remove(uploadedPaths);
        if (cleanupError) console.warn("Unsubmitted work-file cleanup needs attention:", cleanupError.message);
      }
      toast(error.message || "Work submission failed.", true);
      if (button) { button.disabled = false; button.textContent = "Try submission again"; }
    }
  }

  async function openEmploymentCertificate(id) {
    const { data: cert, error } = await db.from("employment_certificates").select("*").eq("id", id).single();
    if (error || !cert) { toast(error?.message || "Certificate not found.", true); return; }
    if (cert.status !== "active") { toast("This certificate is revoked or inactive. Printing is disabled; use online verification to check its status.", true); return; }
    const [{ data: assignment }, { data: issuerProfile }] = await Promise.all([
      cert.assignment_id ? db.from("employment_assignments").select("job_id,created_at,employment_jobs(title,job_type,category,work_mode,skills_required)").eq("id", cert.assignment_id).maybeSingle() : Promise.resolve({data:null,error:null}),
      db.from("employer_profiles").select("business_name,logo_url,signatory_name,signatory_designation").eq("user_id", cert.employer_id).maybeSingle()
    ]);
    const job = assignment?.employment_jobs || {};
    const issuerName = issuerProfile?.business_name || cert.employer_name || "Issuing Organisation";
    const signatoryName = cert.signatory_name || issuerProfile?.signatory_name || issuerName;
    const signatoryDesignation = cert.signatory_designation || issuerProfile?.signatory_designation || "Authorised Signatory";
    const safeImage=async v=>{if(typeof v!=="string"||!v.trim())return "";const value=v.trim();const storagePath=value.startsWith("storage:")?value.slice(8):(/^certificate-assets\//i.test(value)?value:"");if(storagePath){const {data,error}=await db.storage.from("campusconnect-uploads").createSignedUrl(storagePath,604800);if(error){console.warn("Certificate image could not be signed:",storagePath,error.message);return "";}return data?.signedUrl||"";}return /^https:\/\//i.test(value)||/^data:image\/(?:png|jpeg|webp);base64,/i.test(value)?value:"";};
    const [logoStored,profileLogo,signatureUrl,sealUrl,backgroundUrl]=await Promise.all([safeImage(cert.issuer_logo_url),safeImage(issuerProfile?.logo_url),safeImage(cert.signature_image_url),safeImage(cert.seal_image_url),safeImage(cert.background_image_url)]);
    const logoUrl=logoStored||profileLogo;
    const primaryColor=/^#[0-9a-f]{6}$/i.test(cert.primary_color||"")?cert.primary_color:"#173a59",accentColor=/^#[0-9a-f]{6}$/i.test(cert.accent_color||"")?cert.accent_color:"#b58b45",borderStyle=["double","solid","ornate","minimal"].includes(cert.border_style)?cert.border_style:"double";
    const type = cert.certificate_type || (job.job_type === "internship" ? "internship" : job.job_type === "part_time" ? "work_experience" : "project_completion");
    const certificateTitle = "CERTIFICATE OF " + certificateTypeLabel(type).toUpperCase();
    const achievement = type === "internship" ? "has successfully completed the internship programme titled" :
      type === "work_experience" ? "has successfully completed the professional work engagement titled" :
      type === "training_completion" ? "has successfully completed the training programme titled" :
      type === "achievement" ? "is hereby recognised for the achievement titled" :
      type === "participation" ? "has successfully participated in the programme titled" :
      "has successfully completed the project titled";
    const completedDate = cert.end_date ? new Date(cert.end_date+"T12:00:00").toLocaleDateString("en-IN", {day:"2-digit",month:"long",year:"numeric"}) : cert.completed_at ? new Date(cert.completed_at).toLocaleDateString("en-IN", {day:"2-digit",month:"long",year:"numeric"}) : "Not specified";
    const issuedDate = cert.created_at ? new Date(cert.created_at).toLocaleDateString("en-IN", {day:"2-digit",month:"long",year:"numeric"}) : completedDate;
    const skills = Array.isArray(cert.skills) && cert.skills.length ? cert.skills.filter(Boolean).slice(0,8) : (Array.isArray(job.skills_required) ? job.skills_required.filter(Boolean).slice(0,8) : []);
    const skillMarkup = skills.length ? '<div class="skills"><span class="small-label">KEY SKILLS / AREAS</span><p>' + skills.map(s => '<span class="skill">' + safe(s) + '</span>').join("") + '</p></div>' : "";
    const gradeLabels={excellent:"Excellent",very_good:"Very Good",good:"Good",satisfactory:"Satisfactory",participation:"Participation"};
    const performanceMarkup=cert.performance_grade?'<div class="performance"><span class="small-label">EMPLOYER PERFORMANCE ASSESSMENT</span><strong>'+safe(gradeLabels[cert.performance_grade]||cert.performance_grade)+'</strong>'+(cert.performance_notes?'<p>'+safe(cert.performance_notes)+'</p>':'')+'</div>':(cert.performance_notes?'<div class="performance"><span class="small-label">EMPLOYER REMARKS</span><p>'+safe(cert.performance_notes)+'</p></div>':'');
    const templateStyle=["classic","modern","elegant"].includes(cert.template_style)?cert.template_style:"classic";
    const paperSize=["A4","A5","Letter","Legal"].includes(cert.paper_size)?cert.paper_size:"A4";
    const pageOrientation=["portrait","landscape"].includes(cert.page_orientation)?cert.page_orientation:"landscape";
    const pageDimensions={A4:[210,297],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]}[paperSize]||[210,297];
    const pageWidthMm=pageOrientation==="landscape"?Math.max(...pageDimensions):Math.min(...pageDimensions);
    const pageHeightMm=pageOrientation==="landscape"?Math.min(...pageDimensions):Math.max(...pageDimensions);
    const verificationUrl = "https://madhusinghnewgmailcom2026.github.io/CampusConnect/verify-certificate.html?code=" + encodeURIComponent(cert.certificate_code);
    const category = cert.description ? '<p class="category">' + safe(cert.description) + '</p>' : (job.category ? '<p class="category">' + safe(job.category) + (job.work_mode ? ' · ' + safe(job.work_mode) : '') + '</p>' : "");
    const workDetails=(cert.duration_days!=null||cert.total_hours!=null||cert.project_name||cert.responsibilities)?'<div class="performance"><span class="small-label">WORK DETAILS</span>'+(cert.project_name?'<strong>'+safe(cert.project_name)+'</strong>':'')+(cert.duration_days!=null?'<p>Duration: '+safe(cert.duration_days)+' days</p>':'')+(cert.total_hours!=null?'<p>Total hours: '+safe(cert.total_hours)+'</p>':'')+(cert.responsibilities?'<p>'+safe(cert.responsibilities)+'</p>':'')+'</div>':'',brandingImages=signatureUrl?'<div class="certificate-branding-images"><div class="certificate-branding-item"><img class="certificate-signature-image" src="'+safe(signatureUrl)+'" alt="Authorised signature" referrerpolicy="no-referrer"></div></div>':"";
    if(cert.status==="revoked"){toast("This certificate has been revoked and is not valid.",true);return;}
    const w = window.open("", "_blank");
    if (!w) { toast("Allow pop-ups to view or print the certificate.", true); return; }
    w.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + safe(certificateTitle) + '</title><style>' +
      `*{box-sizing:border-box}body{margin:0;padding:28px;background:#e9edf2;color:#182b40;font-family:Georgia,"Times New Roman",serif}.sheet{position:relative;width:${pageWidthMm}mm;min-height:${pageHeightMm}mm;margin:0 auto;background:#fff;padding:8mm;border:1px solid #c5a66b;box-shadow:0 12px 40px #14223520}.frame{min-height:calc(${pageHeightMm}mm - 16mm);border:5px double #193b5a;padding:8mm 10mm;position:relative;text-align:center}.frame:before,.frame:after{content:"";position:absolute;width:52px;height:52px;border-color:#b58b45;border-style:solid}.frame:before{top:12px;left:12px;border-width:3px 0 0 3px}.frame:after{right:12px;bottom:12px;border-width:0 3px 3px 0}.brand{font:700 22px Georgia,"Times New Roman",serif;letter-spacing:1px;color:#173a59;text-transform:uppercase}.issuer-logo{display:block;max-width:150px;max-height:70px;object-fit:contain;margin:0 auto 10px}.brand,.heading,.student,.sign b{color:var(--cc-cert-primary,#173a59)}.eyebrow,.small-label{color:var(--cc-cert-accent,#8a6b38)}.frame.border-solid{border-style:solid}.frame.border-ornate{border:9px double var(--cc-cert-accent,#b58b45);outline:2px solid var(--cc-cert-primary,#173a59);outline-offset:-15px}.frame.border-minimal{border:1px solid var(--cc-cert-accent,#b58b45)}.rule{height:1px;background:linear-gradient(90deg,transparent,#b58b45,transparent);margin:22px auto;max-width:620px}.seal{display:none}.certificate-background-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.14;z-index:0;pointer-events:none}.frame>*:not(.certificate-background-image){position:relative;z-index:1}.certificate-branding-images{display:flex;justify-content:space-around;align-items:center;gap:28px;flex-wrap:wrap;margin:20px auto 8px;max-width:720px;break-inside:avoid}.certificate-branding-item{display:flex;align-items:center;justify-content:center;min-width:130px;min-height:76px}.certificate-signature-image{display:block;max-width:190px;max-height:76px;width:auto;height:auto;object-fit:contain}.certificate-seal-image{display:block;max-width:170px;max-height:115px;width:auto;height:auto;object-fit:contain}.certificate-seal-item{min-width:145px}.eyebrow{font:700 11px Arial,sans-serif;letter-spacing:3px;color:#8a6b38;margin:14px 0}.heading{font:700 32px Arial,sans-serif;letter-spacing:3px;color:#173a59;margin:12px 0 24px}.intro{font-size:17px;color:#526273}.student{font-size:38px;font-weight:700;color:#173a59;margin:14px auto 8px;padding:0 12px}.achievement{font-size:17px;line-height:1.7;max-width:760px;margin:18px auto 8px;color:#34485b}.work{font-size:24px;font-weight:700;color:#9a7539;margin:12px auto 6px}.category{font:12px Arial,sans-serif;letter-spacing:1px;color:#687789;text-transform:uppercase}.skills{margin:20px auto 12px;max-width:760px}.small-label{font:700 10px Arial,sans-serif;letter-spacing:2px;color:#8a6b38}.skill{display:inline-block;margin:5px 4px;padding:6px 10px;border:1px solid #d7c7a6;border-radius:20px;font:11px Arial,sans-serif;color:#34485b}.performance{max-width:700px;margin:14px auto;padding:12px 18px;border:1px solid #d7c7a6;background:#fbfaf6}.performance strong{display:block;margin:5px;color:#173a59;font:700 18px Arial,sans-serif}.performance p{margin:5px auto;font:13px Arial,sans-serif;line-height:1.5;color:#526273}.frame.template-modern{border:3px solid #2876a8;border-radius:8px}.template-modern .heading{color:#17618d;letter-spacing:1px}.template-modern .work{color:#17618d}.template-modern .rule{background:linear-gradient(90deg,transparent,#2876a8,transparent)}.frame.template-elegant{border:8px double #8a6a42;outline:1px solid #d6bd8c;outline-offset:-15px}.template-elegant .heading{font-family:Georgia,serif;color:#76552e;letter-spacing:2px}.template-elegant .work{color:#76552e}.meta{display:flex;justify-content:center;gap:60px;margin:28px auto 26px;font:12px Arial,sans-serif;color:#526273}.meta b{display:block;color:#173a59;font-size:13px;margin-top:5px}.signatures{display:flex;justify-content:space-between;gap:60px;margin:34px 8px 0}.sign{width:58%;border-top:1px solid #8b9aaa;padding-top:9px;font:12px Arial,sans-serif;color:#526273;margin:0 auto}.sign b{display:block;color:#173a59;font-size:13px;margin-bottom:3px}.footer{margin-top:28px;padding-top:12px;border-top:1px solid #e3d8c4;font:10px Arial,sans-serif;letter-spacing:.5px;color:#687789}.certid{font-family:monospace;font-weight:700;color:#173a59}.qr{display:block;width:86px;height:86px;object-fit:contain;margin:10px auto 0}.actions{text-align:center;margin:20px}.print{border:0;border-radius:6px;background:#173a59;color:white;padding:12px 22px;font-weight:700;cursor:pointer}.print:disabled{opacity:.55;cursor:wait}@media print{@page{size:${pageWidthMm}mm ${pageHeightMm}mm;margin:0}html,body{width:${pageWidthMm}mm;height:${pageHeightMm}mm;margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.sheet{width:${pageWidthMm}mm;height:${pageHeightMm}mm;min-height:0;margin:0;padding:8mm;border:0;box-shadow:none;break-after:avoid;page-break-after:avoid}.frame{width:100%;height:100%;min-height:0;padding:8mm 10mm;overflow:visible;-webkit-print-color-adjust:exact;print-color-adjust:exact}.frame img{display:block!important;visibility:visible!important;max-width:100%;break-inside:avoid;page-break-inside:avoid}.certificate-background-image{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:cover!important;opacity:.14!important;z-index:0!important}.certificate-branding-images,.certificate-branding-item,.issuer-logo{visibility:visible!important;opacity:1!important}.actions{display:none}.student{font-size:34px}}@media(max-width:700px){body{padding:8px}.sheet{padding:10px}.frame{padding:28px 16px}.heading{font-size:23px}.student{font-size:28px}.meta,.signatures{gap:18px;flex-wrap:wrap}.sign{width:100%}}
/* CampusConnect Certificate Design 2.0 — three distinct print-safe identities */
.frame.template-classic{border:8px double #142d50!important;outline:1px solid #c39a4b;outline-offset:-14px;background-color:#fffdf8!important;padding:9mm 11mm}
.frame.template-classic:before,.frame.template-classic:after{width:58px;height:58px;border-color:#c39a4b}
.frame.template-classic .brand{font:700 21px Georgia,serif;letter-spacing:2.5px;color:#142d50;text-transform:uppercase}
.frame.template-classic .eyebrow{font:700 10px Arial,sans-serif;letter-spacing:4px;color:#a47a2d}
.frame.template-classic .heading{font:700 31px Georgia,serif;letter-spacing:2px;color:#142d50;margin:13px 0 20px}
.frame.template-classic .student{font:700 39px Georgia,serif;color:#142d50;text-decoration:underline;text-decoration-color:#c39a4b;text-decoration-thickness:1px;text-underline-offset:9px}
.frame.template-classic .work{font:700 23px Georgia,serif;color:#a47a2d}
.frame.template-classic .rule{height:2px;background:linear-gradient(90deg,transparent,#c39a4b,transparent)}
.frame.template-classic .footer{border-top:1px solid #d8c69e;color:#59677a}
.frame.template-modern{border:2px solid #253f5b!important;outline:0!important;border-radius:2px;background:#fff!important;padding:10mm 12mm}
.frame.template-modern:before,.frame.template-modern:after{display:none}
.frame.template-modern .brand{font:800 18px Arial,sans-serif;letter-spacing:2px;color:#253f5b}
.frame.template-modern .eyebrow{font:700 9px Arial,sans-serif;letter-spacing:3px;color:#647b91}
.frame.template-modern .heading{font:800 29px Arial,sans-serif;letter-spacing:1.5px;color:#172f48;margin:14px 0 20px}
.frame.template-modern .student{font:700 36px Arial,sans-serif;color:#17618d}
.frame.template-modern .work{font:700 22px Arial,sans-serif;color:#17618d}
.frame.template-modern .rule{height:1px;background:#cbd7e2}
.frame.template-modern .performance{border:0;border-left:3px solid #17618d;background:#f5f8fb;text-align:left}
.frame.template-modern .skill{border-radius:3px;border-color:#d5e0e9}
.frame.template-elegant{border:9px double #72552f!important;outline:1px solid #c9ad78;outline-offset:-16px;background:#fffdf7!important;padding:10mm 12mm}
.frame.template-elegant:before,.frame.template-elegant:after{width:62px;height:62px;border-color:#b8955c;border-width:3px}
.frame.template-elegant .brand{font:700 22px Georgia,serif;letter-spacing:2px;color:#72552f}
.frame.template-elegant .eyebrow{font:italic 12px Georgia,serif;letter-spacing:2px;color:#927044}
.frame.template-elegant .heading{font:700 32px Georgia,serif;letter-spacing:1.5px;color:#72552f}
.frame.template-elegant .student{font:700 38px Georgia,serif;color:#62482b}
.frame.template-elegant .work{font:700 23px Georgia,serif;color:#927044}
.frame.template-elegant .rule{background:linear-gradient(90deg,transparent,#b8955c,transparent)}
.frame.template-elegant .footer{border-top:1px solid #dfd1b6;color:#76664f}
@media print{
 .frame.template-classic,.frame.template-modern,.frame.template-elegant{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .frame.template-classic{border:8px double #142d50!important}
 .frame.template-modern{border:2px solid #253f5b!important}
 .frame.template-elegant{border:9px double #72552f!important}
}
/* Certificate print fit and authority stamp */
.certificate-branding-images{display:flex;justify-content:center;align-items:center;gap:0;margin:8px auto 0;max-width:100%;min-height:0;break-inside:avoid}
.certificate-branding-item{min-width:0;min-height:0}
.signatures{position:relative;display:flex;justify-content:center;margin:18px auto 0;break-inside:avoid}
.sign{position:relative;width:58%;z-index:2}
.certificate-seal-stamp{position:absolute;width:88px;height:88px;object-fit:contain;opacity:.78;right:2%;top:50%;transform:translate(18%,-35%) rotate(-13deg);z-index:4;pointer-events:none}
@media print{
 @page{size:${pageWidthMm}mm ${pageHeightMm}mm;margin:0}
 html,body{width:${pageWidthMm}mm!important;height:${pageHeightMm}mm!important;margin:0!important;padding:0!important;background:#fff!important}
 .sheet{width:${pageWidthMm}mm!important;height:${pageHeightMm}mm!important;min-height:0!important;margin:0!important;padding:4mm!important;border:0!important;box-shadow:none!important;overflow:hidden!important}
 .frame{display:block!important;width:100%!important;height:auto!important;min-height:0!important;margin:0!important;padding:5mm 7mm!important;overflow:visible!important}
 .frame .rule{margin:8px auto!important}.frame .eyebrow{margin:7px 0!important}
 .frame .heading{font-size:26px!important;margin:7px 0 12px!important;letter-spacing:2px!important}
 .frame .student{font-size:31px!important;margin:7px auto 5px!important}
 .frame .achievement{font-size:14px!important;line-height:1.35!important;margin:7px auto 4px!important}
 .frame .work{font-size:19px!important;margin:5px auto 3px!important}
 .frame .skills{margin:7px auto 4px!important}.frame .performance{margin:6px auto;padding:6px 10px!important}
 .frame .meta{margin:10px auto 8px!important;gap:35px!important}
 .frame .signatures{margin:10px auto 0!important}
 .frame .certificate-branding-images{margin:4px auto 0!important}
 .frame .footer{margin-top:8px!important;padding-top:5px!important}
 .frame .qr{width:42px!important;height:42px!important;margin:3px auto 0!important}
 .frame .issuer-logo{max-height:44px!important;margin-bottom:4px!important}
 .certificate-seal-stamp{width:76px!important;height:76px!important;right:2%!important;top:50%!important;opacity:.78!important;z-index:4!important}
 .actions{display:none!important}
}
/* A4-safe certificate printing: reserve printer tolerance and auto-fit tall content. */
@media print{
  html,body{margin:0!important;padding:0!important}
  .sheet{padding:4mm!important;overflow:visible!important}
  .frame{display:flex!important;flex-direction:column!important;justify-content:space-evenly!important;gap:2mm!important;width:100%!important;height:auto!important;min-height:calc(${pageHeightMm}mm - 8mm)!important;padding:5mm 7mm!important;margin:0 auto!important;overflow:visible!important}.frame>*{flex-shrink:0}
  .frame .rule{margin:12px auto!important}
  .frame .heading{margin:8px 0 14px!important;font-size:28px!important}
  .frame .student{font-size:32px!important;margin:9px auto 6px!important}
  .frame .achievement{font-size:15px!important;line-height:1.45!important;margin:10px auto 5px!important}
  .frame .work{font-size:20px!important;margin:7px auto 4px!important}
  .frame .skills{margin:10px auto 6px!important}
  .frame .performance{margin:8px auto;padding:8px 12px!important}
  .frame .meta{margin:14px auto 12px!important}
  .frame .signatures{margin:16px 8px 0!important}
  .frame .certificate-branding-images{margin:10px auto 4px!important}
  .frame .footer{margin-top:12px!important;padding-top:8px!important}
  .frame .qr{width:58px!important;height:58px!important;margin:6px auto 0!important}
  .frame .issuer-logo{max-height:52px!important;margin-bottom:6px!important}
}
/* FINAL print overrides: intentionally last so legacy print rules cannot override A4 layout. */
@media print {
  @page { size: ${pageWidthMm}mm ${pageHeightMm}mm; margin: 0; }
  html, body {
    width: ${pageWidthMm}mm !important; height: ${pageHeightMm}mm !important;
    margin: 0 !important; padding: 0 !important; background: #fff !important;
    -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
  }
  .sheet {
    box-sizing: border-box !important; width: ${pageWidthMm}mm !important;
    height: ${pageHeightMm}mm !important; min-height: 0 !important;
    margin: 0 !important; padding: 3mm !important; border: 0 !important;
    box-shadow: none !important; overflow: hidden !important;
    break-after: avoid !important; page-break-after: avoid !important;
  }
  .frame {
    box-sizing: border-box !important; display: block !important; flex: none !important;
    width: 100% !important; height: calc(${pageHeightMm}mm - 6mm) !important; min-height: 0 !important;
    max-height: calc(${pageHeightMm}mm - 6mm) !important; margin: 0 !important; padding: 5mm 7mm 25mm !important;
    gap: 0 !important; justify-content: initial !important; overflow: hidden !important;
    position: relative !important; break-inside: avoid !important; page-break-inside: avoid !important;
  }
  .frame > * { flex-shrink: initial !important; }
  .frame .rule { margin: 7px auto !important; }
  .frame .eyebrow { margin: 5px 0 !important; }
  .frame .heading { font-size: 25px !important; line-height: 1.12 !important; margin: 6px 0 9px !important; }
  .frame .student { font-size: 30px !important; line-height: 1.15 !important; margin: 6px auto 4px !important; }
  .frame .achievement { font-size: 13px !important; line-height: 1.28 !important; margin: 5px auto 3px !important; }
  .frame .work { font-size: 18px !important; margin: 4px auto 2px !important; }
  .frame .skills { margin: 5px auto 3px !important; }
  .frame .performance { margin: 4px auto !important; padding: 5px 8px !important; }
  .frame .meta { margin: 7px auto 5px !important; gap: 28px !important; }
  .frame .signatures { margin: 8px auto 0 !important; }
  .frame .certificate-branding-images { margin: 3px auto 0 !important; }
  .frame .footer {
    position: absolute !important; left: 7mm !important; right: 7mm !important; bottom: 4mm !important;
    margin: 0 !important; padding-top: 3mm !important; font-size: 8px !important;
    line-height: 1.15 !important; break-inside: avoid !important; page-break-inside: avoid !important;
  }
  .frame .qr { width: 28px !important; height: 28px !important; margin: 1mm auto 0 !important; }
  .frame .issuer-logo { max-height: 40px !important; margin-bottom: 3px !important; }
  .certificate-seal-stamp {
    width: 72px !important; height: 72px !important; right: 2% !important;
    top: 50% !important; opacity: .72 !important; z-index: 4 !important;
    mix-blend-mode: multiply !important;
  }
  .actions { display: none !important; }
}` + '</style></head><body><div class="sheet"><main class="frame template-' + templateStyle + ' border-' + borderStyle + '" style="border-color:'+primaryColor+';--cc-cert-primary:'+primaryColor+';--cc-cert-accent:'+accentColor+';background-color:#fff;">' + (backgroundUrl ? '<img class="certificate-background-image" src="' + safe(backgroundUrl) + '" alt="Certificate background" referrerpolicy="no-referrer">' : '') + (logoUrl ? '<img class="issuer-logo" src="' + safe(logoUrl) + '" alt="' + safe(issuerName) + ' logo" referrerpolicy="no-referrer">' : '') + '<div class="brand">' + safe(issuerName) + '</div><div class="rule"></div><p class="eyebrow">JOBSEEKER ACHIEVEMENT & PROFESSIONAL EXPERIENCE</p><h1 class="heading">' + safe(certificateTitle) + '</h1><p class="intro">This is to proudly certify that</p><div class="student">' + safe(cert.student_name) + '</div><div class="rule"></div><p class="achievement">' + safe(achievement) + '</p><div class="work">' + safe(cert.work_title || job.title || "Completed Assignment") + '</div>' + category + workDetails + skillMarkup + performanceMarkup + '<p class="achievement">This certificate recognises the successful completion of the assigned engagement and the contribution made during the programme.</p><div class="meta"><div>COMPLETION DATE<b>' + safe(completedDate) + '</b></div><div>ISSUE DATE<b>' + safe(issuedDate) + '</b></div></div><div class="signatures"><div class="sign"><b>' + safe(signatoryName) + '</b>' + safe(signatoryDesignation) + ' · ' + safe(issuerName) + '</div>' + (sealUrl?'<img class="certificate-seal-stamp" src="' + safe(sealUrl) + '" alt="Official organisation stamp" referrerpolicy="no-referrer">':'') + '</div></div>' + brandingImages + '<div class="footer">CERTIFICATE ID: <span class="certid">' + safe(cert.certificate_code) + '</span> &nbsp; · &nbsp; SHA-256: <span class="certid">' + safe(cert.content_hash||"pending") + '</span> &nbsp; · &nbsp; <a href="' + verificationUrl + '" target="_blank" rel="noopener">Verify this certificate online</a> &nbsp; · &nbsp; Online authenticity verification.<br><img class="qr" src="https://api.qrserver.com/v1/create-qr-code/?size=110x110&amp;data=' + encodeURIComponent(verificationUrl) + '" alt="Scan to verify certificate"></div></main></div><div class="actions"><button class="print" onclick="window.print()">Print / Save as PDF</button></div><script>(function(){var frame=document.querySelector(".frame");function fitCertificateForPrint(){if(!frame)return;frame.style.zoom="1";frame.style.display="block";frame.style.height="auto";frame.style.minHeight="0";frame.style.maxHeight="none";frame.style.overflow="visible";frame.style.justifyContent="initial";frame.style.gap="0";var pageHeight=${pageHeightMm};var available=Math.max(120,(pageHeight-16)*96/25.4);var contentHeight=Math.max(frame.scrollHeight,frame.getBoundingClientRect().height);var scale=contentHeight>available?available/contentHeight:1;frame.style.zoom=String(Math.min(1,scale));}window.addEventListener("beforeprint",fitCertificateForPrint);window.addEventListener("afterprint",function(){if(frame)frame.style.zoom="";});var b=document.querySelector(".print");if(b){b.disabled=true;b.textContent="Preparing certificate…";}var imgs=Array.from(document.images);Promise.all(imgs.map(function(img){if(img.complete&&img.naturalWidth>0)return Promise.resolve(true);return new Promise(function(resolve){img.addEventListener("load",function(){resolve(true);},{once:true});img.addEventListener("error",function(){resolve(false);},{once:true});setTimeout(function(){resolve(img.naturalWidth>0);},12000);});})).then(function(results){if(b){b.disabled=false;b.textContent="Print / Save as PDF";}var missing=Array.from(document.querySelectorAll(".issuer-logo,.certificate-background-image,.certificate-signature-image,.certificate-seal-image,.certificate-seal-stamp")).filter(function(img){return !img.complete||!img.naturalWidth;});if(missing.length){var note=document.createElement("p");note.textContent="One or more uploaded certificate images could not be loaded ("+missing.map(function(img){return img.alt||"image";}).join(", ")+"). Reopen the certificate or re-upload the affected image.";note.style.cssText="color:#a33;font:12px Arial,sans-serif;text-align:center";document.querySelector(".certificate-branding-images")?.appendChild(note)||document.querySelector(".frame")?.appendChild(note);}});})();<\/script></body></html>');
    w.document.close();
  }
  async function submitEmploymentReview(assignmentId, reviewerRole) {
    const ratingText = prompt("Give a rating from 1 to 5:");
    if (ratingText === null) return;
    const rating = Number(ratingText);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { toast("Rating must be a whole number from 1 to 5.", true); return; }
    const feedback = prompt("Optional feedback (maximum 1000 characters):") || "";
    const { data: assignment, error } = await db.from("employment_assignments").select("student_id,employer_id,status").eq("id", assignmentId).single();
    if (error || !assignment) { toast(error?.message || "Work record not found.", true); return; }
    if (!["completed","approved"].includes(assignment.status)) { toast("Feedback is available after work completion.", true); return; }
    const revieweeId = reviewerRole === "student" ? assignment.employer_id : assignment.student_id;
    const result = await db.from("employment_reviews").insert({ assignment_id: assignmentId, reviewer_id: currentUser.id, reviewee_id: revieweeId, reviewer_role: reviewerRole, rating, feedback: feedback.trim() || null });
    if (result.error) { toast(result.error.message, true); return; }
    toast("Rating and feedback submitted.");
    if (reviewerRole === "student") loadMyWork(); else loadEmployerApplicants();
  }

  async function loadEmployerProfile() {
    const host = $("employerhomeContent");
    host.innerHTML = msg("Loading business profile…");
    const { data, error } = await db.from("employer_profiles").select("*").eq("user_id", currentUser.id).maybeSingle();
    if (error) { host.innerHTML = panel("<h3>Employment database setup required</h3>" + msg(error.message)); return; }
    employerProfile = data;
    const form = (d = {}) => '<form id="ccEmployerProfileForm" class="cc-form"><input id="ccBusinessName" required maxlength="160" placeholder="Business / organisation name" value="' + safe(d.business_name || '') + '"><input id="ccBusinessType" maxlength="100" placeholder="Business type" value="' + safe(d.business_type || '') + '"><input id="ccContactName" maxlength="100" placeholder="Contact person" value="' + safe(d.contact_name || '') + '"><input id="ccContactPhone" maxlength="30" placeholder="Contact phone" value="' + safe(d.contact_phone || '') + '"><input id="ccBusinessWebsite" type="url" placeholder="Website (optional)" value="' + safe(d.website || '') + '"><input id="ccBusinessCity" maxlength="100" required placeholder="City" value="' + safe(d.city || '') + '"><textarea id="ccBusinessDescription" maxlength="2000" placeholder="Brief business description">' + safe(d.description || '') + '</textarea><details class="cc-optional-certificate-branding"><summary>Certificate branding (optional — can be added later)</summary><p class="cc-muted">These details are not required to create or verify your employer profile.</p><input id="ccEmployerLogoUrl" type="url" placeholder="Company logo image URL (optional)" value="' + safe(d.logo_url || '') + '"><input id="ccEmployerSignatoryName" maxlength="120" placeholder="Authorised signatory name (optional)" value="' + safe(d.signatory_name || '') + '"><input id="ccEmployerSignatoryDesignation" maxlength="120" placeholder="Signatory designation (optional)" value="' + safe(d.signatory_designation || '') + '"></details><button class="btn btn-primary">' + (d.user_id ? 'Update business details' : 'Submit for verification') + '</button></form>';
    if (!data) {
      host.innerHTML = panel('<h3>Create your business profile</h3><p class="cc-muted">Submit accurate business details. Admin verification is required before you can publish opportunities.</p>' + form());
      $("ccEmployerProfileForm").addEventListener("submit", createEmployerProfile);
    } else if (data.verification_status !== "verified") {
      host.innerHTML = panel('<h3>' + safe(data.business_name) + '</h3><p>Verification status: <b>' + safe(data.verification_status) + '</b></p>' + msg("Your profile is awaiting review. You can correct your details while it is pending.") + form(data));
      $("ccEmployerProfileForm").addEventListener("submit", createEmployerProfile);
    } else {
      host.innerHTML = panel('<h3>' + safe(data.business_name) + '</h3><p>Verified Employer · ' + safe(data.city) + '</p><p class="cc-muted">Your verified status is protected. You may update your organisation contact and profile details without losing verification.</p>' + form(data));
      $("ccEmployerProfileForm").addEventListener("submit", createEmployerProfile);
    }
  }

  async function createEmployerProfile(event) {
    event.preventDefault();
    const row = {
      user_id: currentUser.id,
      business_name: $("ccBusinessName").value.trim(),
      business_type: $("ccBusinessType").value.trim() || null,
      contact_name: $("ccContactName").value.trim() || null,
      contact_phone: $("ccContactPhone").value.trim() || null,
      website: $("ccBusinessWebsite").value.trim() || null,
      city: $("ccBusinessCity").value.trim(),
      description: $("ccBusinessDescription").value.trim() || null,
      logo_url: $("ccEmployerLogoUrl")?.value.trim() || null,
      signatory_name: $("ccEmployerSignatoryName")?.value.trim() || null,
      signatory_designation: $("ccEmployerSignatoryDesignation")?.value.trim() || null
    };
    if (!employerProfile || employerProfile.verification_status !== "verified") row.verification_status = "pending";
    const result = employerProfile
      ? await db.from("employer_profiles").update(row).eq("user_id", currentUser.id)
      : await db.from("employer_profiles").insert(row);
    if (result.error) { toast(result.error.message, true); return; }
    toast(employerProfile ? "Business details updated." : "Business profile submitted for verification.");
    loadEmployerProfile();
  }

  async function loadEmployerStats() {
    const host = $("employerhomeContent");
    if (!host || !currentUser?.id) return;
    const [jobsResult, assignmentResult, completedResult, certificateResult] = await Promise.all([
      db.from("employment_jobs").select("id", { count: "exact", head: true }).eq("employer_id", currentUser.id),
      db.from("employment_assignments").select("id", { count: "exact", head: true }).eq("employer_id", currentUser.id),
      db.from("employment_assignments").select("id", { count: "exact", head: true }).eq("employer_id", currentUser.id).in("status", ["completed","approved"]),
      db.from("employment_certificates").select("id", { count: "exact", head: true }).eq("employer_id", currentUser.id)
    ]);
    if (jobsResult.error || assignmentResult.error || completedResult.error) return;
    const { data: ownJobs, error: ownError } = await db.from("employment_jobs").select("id").eq("employer_id", currentUser.id);
    if (ownError) return;
    const ids = (ownJobs || []).map(x => x.id);
    let applications = 0;
    if (ids.length) {
      const result = await db.from("employment_applications").select("id", { count: "exact", head: true }).in("job_id", ids);
      if (!result.error) applications = result.count || 0;
    }
    const assignments = assignmentResult.count || 0;
    const completed = completedResult.count || 0;
    const certificateCount = certificateResult.error ? "—" : (certificateResult.count || 0);
    const stats = '<div class="stats-grid"><article class="stat-card"><span>Your opportunities</span><strong>' + (jobsResult.count || 0) + '</strong><small class="muted">All statuses</small></article><article class="stat-card"><span>Applications</span><strong>' + applications + '</strong><small class="muted">Received from students</small></article><article class="stat-card"><span>Assignments</span><strong>' + assignments + '</strong><small class="muted">Accepted work</small></article><article class="stat-card"><span>Completed work</span><strong>' + completed + '</strong><small class="muted">Approved by you</small></article><article class="stat-card"><span>Certificates issued</span><strong>' + certificateCount + '</strong><small class="muted">Employer-issued records</small></article></div>';
    const existing = host.querySelector("#employerStats");
    if (existing) existing.remove();
    const wrap = document.createElement("div");
    wrap.id = "employerStats";
    wrap.innerHTML = stats;
    host.prepend(wrap);
  }


  function employerSealStorageKey(){return "cc_employer_seal_"+(currentUser?.id||"");}
  function readEmployerSeal(){try{return JSON.parse(localStorage.getItem(employerSealStorageKey())||"{}")||{};}catch{return {};}}
  function drawEmployerSeal(){
    const canvas=$("ccEmployerSealCanvas");if(!canvas)return;
    const ctx=canvas.getContext("2d"),v={...readEmployerSeal()};
    ["ccSealBusiness","ccSealRegistration","ccSealDistrict","ccSealState"].forEach(id=>{const el=$(id);if(el)v[id]=el.value;});
    const W=1200,H=420,blue="#061B50";
    canvas.width=W;canvas.height=H;ctx.clearRect(0,0,W,H);
    // Two-line, borderless rectangular rubber-stamp impression.
    const organisation=(v.ccSealBusiness||"ORGANISATION").trim().toLocaleUpperCase();
    const registration=(v.ccSealRegistration||"").trim();
    const topLine=[organisation,registration?("REG. "+registration.toLocaleUpperCase()):""].filter(Boolean).join("   •   ");
    const address=[v.ccSealDistrict,v.ccSealState].map(x=>(x||"").trim()).filter(Boolean).join(", ").toLocaleUpperCase();
    ctx.save();ctx.fillStyle=blue;ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font='900 94px "Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", sans-serif';
    ctx.fillText(topLine, W/2, 164, 1110);
    ctx.font='800 62px "Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", sans-serif';
    ctx.fillText(address||"DISTRICT, STATE", W/2, 282, 1080);
    ctx.restore();
    // Uneven blue stamp-pad transfer: patchy pressure and fine dry-ink breaks.
    try{
      const image=ctx.getImageData(0,0,W,H),px=image.data;
      const hash=(x,y)=>{let n=(x*374761393+y*668265263)>>>0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
      for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
        const i=(y*W+x)*4,alpha=px[i+3];if(!alpha)continue;
        const n=hash(x,y),pressure=(Math.sin(x*.014+y*.021)+Math.cos(y*.017-x*.012))*.075;
        const edge=(!px[i-4+3]||!px[i+4+3]||!px[i-W*4+3]||!px[i+W*4+3]);
        const dry=n<(edge?0.10:0.012)?0:(0.72+n*.24+pressure);
        px[i]=2+Math.round(n*8);px[i+1]=13+Math.round(n*20);px[i+2]=58+Math.round(n*34);
        px[i+3]=Math.max(0,Math.min(255,Math.round(alpha*Math.max(.42,Math.min(1,dry)))));
      }
      ctx.putImageData(image,0,0);
    }catch(error){/* keep the clean blue stamp if pixel processing is unavailable */}
  }
  function loadEmployerSeal(){
    const host=$("employersealContent");if(!host||profile?.role!=="employer"||!currentUser?.id)return;
    const d=readEmployerSeal();
    host.innerHTML=panel('<h3>Create your organisation stamp</h3><p class="cc-muted">A simple, horizontal rectangular rubber-stamp impression: organisation details on the upper line and district/state address on the lower line. No box, border, circle or decorative frame. Blue stamp-pad ink with a natural uneven impression. Download the transparent PNG and upload it under Certificate Management → Official stamp / seal.</p>'+
      '<div class="cc-seal-layout"><form id="ccEmployerSealForm" class="cc-form"><label for="ccSealBusiness">Organisation / institution name *</label><input id="ccSealBusiness" maxlength="110" required placeholder="Full organisation name" value="'+safe(d.ccSealBusiness||employerProfile?.business_name||"")+'">'+
      '<label for="ccSealRegistration">Registration number / other identifying detail (optional)</label><input id="ccSealRegistration" maxlength="55" value="'+safe(d.ccSealRegistration||"")+'" placeholder="Registration / establishment number">'+
      '<div class="cc-form-grid"><div><label for="ccSealDistrict">District</label><input id="ccSealDistrict" maxlength="45" value="'+safe(d.ccSealDistrict||"")+'" placeholder="District name"></div><div><label for="ccSealState">State</label><input id="ccSealState" maxlength="45" value="'+safe(d.ccSealState||"")+'" placeholder="State name"></div></div>'+
      '<p class="cc-muted">Blue rubber-stamp ink · Condensed stamp lettering · Borderless rectangular layout · Transparent PNG</p><button class="btn btn-primary" id="ccDownloadEmployerSeal" type="button">Download Stamp PNG</button><button class="btn btn-quiet btn-small" id="ccResetEmployerSeal" type="button">Reset details</button></form>'+
      '<div class="cc-seal-preview"><span>LIVE STAMP PREVIEW</span><canvas id="ccEmployerSealCanvas" width="1200" height="420" aria-label="Borderless blue rectangular organisation stamp"></canvas><small>Generated artwork is not proof of registration or official authorisation. Use only details and seals you are entitled to issue.</small></div></div>');
    const form=$("ccEmployerSealForm");if(form){form.addEventListener("input",saveEmployerSealDraft);form.addEventListener("change",saveEmployerSealDraft);}drawEmployerSeal();
  }
  function saveEmployerSealDraft(){const d={};["ccSealBusiness","ccSealRegistration","ccSealDistrict","ccSealState"].forEach(id=>{const el=$(id);if(el)d[id]=el.value;});try{localStorage.setItem(employerSealStorageKey(),JSON.stringify(d));}catch{}drawEmployerSeal();}

  function downloadEmployerSeal(){
    const name=$("ccSealBusiness")?.value.trim();
    if(!name){toast("Enter your business / organisation name first.",true);$("ccSealBusiness")?.focus();return;}
    saveEmployerSealDraft();drawEmployerSeal();
    const canvas=$("ccEmployerSealCanvas");if(!canvas){toast("Stamp preview is not ready. Please reopen this page.",true);return;}
    try{
      // Start the file download synchronously inside the user's tap.
      // Async toBlob callbacks can lose Android browser/WebView download activation.
      const dataUrl=canvas.toDataURL("image/png");
      const safeName=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)||"organisation";
      const a=document.createElement("a");
      a.href=dataUrl;a.download="employer-stamp-"+safeName+".png";
      a.style.display="none";document.body.appendChild(a);a.click();a.remove();
      toast("Stamp download requested. Check your device's Downloads folder.");
    }catch(error){
      console.error("Employer stamp download failed:",error);
      toast("Your browser blocked the stamp download. Open this page in Chrome and try again.",true);
    }
  }

  const certificateTypes = {
    internship: "Internship Completion",
    work_experience: "Work Experience",
    project_completion: "Project Completion",
    training_completion: "Training Completion",
    achievement: "Achievement",
    participation: "Participation"
  };
  function certificateTypeLabel(type) { return certificateTypes[type] || "Professional Certificate"; }

  async function loadEmployerCertificates() {
    const host = $("employercertificatesContent");
    if (!host || profile?.role !== "employer" || !currentUser?.id) return;
    host.innerHTML = msg("Loading certificate centre…");
    const [{data: certificates,error}, {data: links,error: linksError}] = await Promise.all([
      db.from("employment_certificates").select("*").eq("employer_id",currentUser.id).order("created_at",{ascending:false}).limit(500),
      db.from("employment_assignments").select("student_id").eq("employer_id",currentUser.id)
    ]);
    if(error || linksError){host.innerHTML=panel(msg((error||linksError).message));return;}
    const studentIds=[...new Set((links||[]).map(x=>x.student_id).filter(Boolean))];
    let students=[];
    if(studentIds.length){
      const result=await db.from("profiles").select("id,full_name").in("id",studentIds);
      if(result.error){host.innerHTML=panel(msg(result.error.message));return;}
      students=result.data||[];
    }
    const studentOptions=students.map(st=>'<option value="'+safe(st.id)+'">'+safe(st.full_name||"Jobseeker")+'</option>').join("");
    const rows=(certificates||[]).map(cert=>{
      const type=certificateTypeLabel(cert.certificate_type);
      return '<article class="cc-row cc-employer-certificate-row" data-certificate-search="'+safe([cert.student_name,cert.certificate_code,cert.work_title,type].join(" ").toLowerCase())+'"><div style="min-width:0;flex:1"><span class="cc-muted">'+safe(type.toUpperCase())+' · '+safe((cert.status||"active").toUpperCase())+'</span><h3>'+safe(cert.work_title)+'</h3><p>Jobseeker: <b>'+safe(cert.student_name)+'</b></p><p>Certificate ID: <b>'+safe(cert.certificate_code)+'</b></p><p class="cc-muted">Issued: '+safe(certificateDateLabel(cert.created_at))+'</p><div class="cc-actions">'+(cert.status==="active"?'<button class="btn btn-primary btn-small" type="button" data-cc-certificate="'+cert.id+'">Preview / Print</button>':'<span class="cc-muted">Revoked — printing disabled.</span>')+''+'<a class="btn btn-quiet btn-small" href="'+safe(certificateVerificationUrl(cert.certificate_code))+'" target="_blank" rel="noopener noreferrer">Verify Online</a>'+(cert.status==="active"?'<button class="btn btn-quiet btn-small" type="button" data-cc-revoke-certificate="'+cert.id+'">Revoke</button>':'')+'<button class="btn btn-primary btn-small" type="button" data-cc-reissue-certificate="'+cert.id+'">'+(cert.status==="revoked"?"Reissue corrected certificate":"Revoke & Reissue")+'</button>'+(cert.status==="revoked"&&cert.revocation_reason?'<p class="cc-muted">Revocation reason: '+safe(cert.revocation_reason)+'</p>':'')+'</div></div></article>';
    }).join("");
    host.innerHTML=panel('<h3>Issue a Professional Certificate</h3><p class="cc-muted">Choose the certificate settings below. Jobseeker and organisation identity are filled from verified account records; issue date, issuer and SHA-256 fingerprint are generated automatically.</p>'+
      (students.length?'<form id="ccIssueCertificateForm" class="cc-form"><div class="cc-form-grid"><div><label for="ccCertStudent">Jobseeker / Recipient *</label><select id="ccCertStudent" required><option value="">Select a student</option>'+studentOptions+'</select></div><div><label for="ccCertType">Certificate type *</label><select id="ccCertType" required>'+Object.entries(certificateTypes).map(([k,v])=>'<option value="'+k+'">'+safe(v)+'</option>').join("")+'</select></div></div><label for="ccCertTitle">Programme / work / achievement title *</label><input id="ccCertTitle" required minlength="3" maxlength="160" placeholder="e.g. Frontend Development Internship"><div class="cc-form-grid"><div><label for="ccCertProject">Project / department</label><input id="ccCertProject" maxlength="160"></div><div><label for="ccCertDuration">Work duration (days)</label><input id="ccCertDuration" type="number" min="0" max="36500"></div></div><div class="cc-form-grid"><div><label for="ccCertHours">Total work / training hours</label><input id="ccCertHours" type="number" min="0" max="100000" step="0.5"></div><div><label for="ccCertResponsibilities">Responsibilities / work performed</label><textarea id="ccCertResponsibilities" maxlength="1200" rows="2"></textarea></div></div><div class="cc-form-grid"><div><label for="ccCertStart">Start date (optional)</label><input id="ccCertStart" type="date"></div><div><label for="ccCertEnd">Completion date *</label><input id="ccCertEnd" type="date" required value="'+new Date().toISOString().slice(0,10)+'"></div></div><label for="ccCertDescription">Certificate description (optional)</label><textarea id="ccCertDescription" maxlength="1500" rows="3" placeholder="Describe the programme, responsibilities and completed work"></textarea><button class="btn btn-quiet btn-small" type="button" data-cc-cert-suggest="description">Paste description suggestion</button><label for="ccCertSkills">Skills / areas covered (optional, comma separated)</label><input id="ccCertSkills" maxlength="500" placeholder="e.g. HTML, CSS, JavaScript, teamwork"><button class="btn btn-quiet btn-small" type="button" data-cc-cert-suggest="skills">Paste skills suggestion</button><button class="btn btn-primary btn-small" type="button" id="ccCertSmartAssist">Smart Certificate Assistant — suggest all details</button><p class="cc-muted">Suggestions are drafts. Review against actual work before issuing.</p><div class="cc-form-grid"><div><label for="ccCertGrade">Performance grade (optional)</label><select id="ccCertGrade"><option value="">Not graded</option><option value="excellent">Excellent</option><option value="very_good">Very Good</option><option value="good">Good</option><option value="satisfactory">Satisfactory</option><option value="participation">Participation</option></select></div><div><label for="ccCertTemplate">Certificate design</label><select id="ccCertTemplate"><option value="classic">Premium Corporate — Navy & Gold</option><option value="elegant">Institutional Classic — Heritage</option><option value="modern">Modern Minimal — Clean</option></select></div></div><label for="ccCertPerformanceNotes">Performance remarks (optional)</label><textarea id="ccCertPerformanceNotes" maxlength="800" rows="2" placeholder="Specific strengths, contribution or assessment"></textarea><button class="btn btn-quiet btn-small" type="button" data-cc-cert-suggest="remarks">Paste performance suggestion</button><div class="cc-form-grid"><div><label for="ccCertPaperSize">Page size</label><select id="ccCertPaperSize"><option value="A4" selected>A4 (default)</option><option value="A5">A5</option><option value="Letter">Letter</option><option value="Legal">Legal</option></select></div><div><label for="ccCertOrientation">Page orientation</label><select id="ccCertOrientation"><option value="landscape" selected>Landscape</option><option value="portrait">Portrait</option></select></div></div><details class="cc-optional-certificate-branding" open><summary>Premium Designer — logo, signature, stamp, background & colours</summary><p class="cc-muted">Upload images directly from your phone or computer. PNG with transparent background is recommended for logos, signatures and seals. Each image up to 5 MB. You may also keep using an HTTPS image URL.</p><div class="cc-form-grid"><div><label for="ccCertLogoFile">Organisation logo — upload image</label><input id="ccCertLogoFile" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"><input id="ccCertLogo" type="url" maxlength="1000" placeholder="Or paste HTTPS image URL (optional)"></div><div><label for="ccCertSignatureFile">Authorised signature — upload image</label><input id="ccCertSignatureFile" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"><input id="ccCertSignature" type="url" maxlength="1000" placeholder="Or paste HTTPS image URL (optional)"></div><div><label for="ccCertSealFile">Official stamp / seal — upload image</label><input id="ccCertSealFile" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"><input id="ccCertSeal" type="url" maxlength="1000" placeholder="Or paste HTTPS image URL (optional)"></div><div><label for="ccCertBackgroundFile">Certificate background — upload image</label><input id="ccCertBackgroundFile" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"><input id="ccCertBackground" type="url" maxlength="1000" placeholder="Or paste HTTPS image URL (optional)"></div><div><label for="ccCertPrimary">Main colour</label><input id="ccCertPrimary" type="color" value="#173a59"></div><div><label for="ccCertAccent">Accent colour</label><input id="ccCertAccent" type="color" value="#b58b45"></div><div><label for="ccCertBorder">Border style</label><select id="ccCertBorder"><option value="double">Classic double</option><option value="solid">Solid</option><option value="ornate">Ornate</option><option value="minimal">Minimal</option></select></div></div></details><details class="cc-optional-certificate-branding"><summary>Issuer & signatory details (automatically filled)</summary><p class="cc-muted">Organisation name and authorised signatory are taken from your verified employer profile.</p></details><p class="cc-muted">Required fields are marked *. Description, skills, grade and remarks are optional. You can paste ready-made suggestions and edit them before issuing.</p><button class="btn btn-primary" type="submit">Issue Certificate</button></form>':'<p class="cc-muted">No students are linked to your organisation yet. Accept an applicant and create a work assignment first.</p>')+
      '<h3>Certificate Issuance History</h3><div class="cc-certificate-management-head"><strong>'+(certificates||[]).length+' certificates issued</strong><span class="cc-muted">Unique IDs · online verification</span></div>'+
      '<label for="ccEmployerCertificateSearch">Search certificates</label><input id="ccEmployerCertificateSearch" type="search" placeholder="Search student, Certificate ID or title" autocomplete="off"><div id="ccEmployerCertificateRows">'+(rows||msg("No certificates issued yet."))+'</div><p id="ccEmployerCertificateEmpty" class="cc-muted" hidden>No matching certificates found.</p>');
    $("ccIssueCertificateForm")?.addEventListener("submit",issueProfessionalCertificate);
    $("ccCertEnd")?.setAttribute("max",new Date().toISOString().slice(0,10));
    $("ccCertSmartAssist")?.addEventListener("click", suggestCertificateDetails);
    $("ccIssueCertificateForm")?.querySelectorAll("[data-cc-cert-suggest]").forEach(button=>button.addEventListener("click",()=>{
      const kind=button.dataset.ccCertSuggest, type=$("ccCertType")?.value||"project_completion";
      const suggestions={
        description:{
          internship:"Successfully completed the internship programme, participated in assigned tasks, applied practical knowledge and demonstrated professional conduct throughout the engagement.",
          work_experience:"Successfully completed the assigned professional work, fulfilled responsibilities and contributed to the organisation's activities with commitment and professionalism.",
          training_completion:"Successfully completed the training programme, attended the learning activities and demonstrated understanding of the covered concepts and practical exercises.",
          project_completion:"Successfully completed the assigned project, applied relevant technical knowledge and delivered the agreed project work.",
          achievement:"Recognised for a notable contribution, initiative and achievement demonstrating dedication, capability and positive impact.",
          participation:"Actively participated in the programme and engaged in the scheduled learning and collaborative activities."
        },
        skills:"Communication, teamwork, problem-solving, time management, professional conduct",
        remarks:"Demonstrated commitment, punctuality, willingness to learn, effective communication and the ability to complete assigned responsibilities."
      };
      const target=kind==="description"?"ccCertDescription":kind==="skills"?"ccCertSkills":"ccCertPerformanceNotes";
      const value=kind==="description"?(suggestions.description[type]||suggestions.description.project_completion):suggestions[kind];
      const field=$(target);if(field){field.value=value;field.focus();}
    }));
  }

  function suggestCertificateDetails(){
    const type=$("ccCertType")?.value||"project_completion",title=$("ccCertTitle"),project=$("ccCertProject")?.value?.trim()||title?.value?.trim()||"the assigned programme";
    const titles={internship:"Internship Programme",work_experience:"Professional Work Experience",project_completion:"Project Completion",training_completion:"Training Programme",achievement:"Professional Achievement",participation:"Programme Participation"};
    if(title&&!title.value.trim())title.value=titles[type]||"Professional Programme";
    const desc={internship:"Successfully completed the internship engagement in "+project+", participated in assigned activities and applied relevant knowledge in practical tasks.",work_experience:"Successfully completed the professional work engagement in "+project+", carrying out the responsibilities assigned by the organisation.",project_completion:"Successfully completed the project "+project+", contributing to its planned activities and agreed deliverables.",training_completion:"Successfully completed the training programme "+project+", covering the learning topics and practical exercises assigned.",achievement:"Is recognised for the achievement in "+project+", based on the contribution reviewed by the issuing organisation.",participation:"Participated in "+project+" and took part in the programme activities organised by the issuing organisation."};
    if($("ccCertDescription")&&!$("ccCertDescription").value.trim())$("ccCertDescription").value=desc[type]||desc.project_completion;
    if($("ccCertResponsibilities")&&!$("ccCertResponsibilities").value.trim())$("ccCertResponsibilities").value="Completed assigned tasks, coordinated with the concerned team, followed the agreed work process and submitted the required deliverables.";
    if($("ccCertSkills")&&!$("ccCertSkills").value.trim())$("ccCertSkills").value="Communication, teamwork, problem-solving, time management, task execution";
    if($("ccCertPerformanceNotes")&&!$("ccCertPerformanceNotes").value.trim())$("ccCertPerformanceNotes").value="Demonstrated commitment, willingness to learn, professional conduct and completion of assigned responsibilities.";
    toast("Draft suggestions added. Verify every detail before issuing.");
  }

  async function issueProfessionalCertificate(event){
    event.preventDefault();
    if(profile?.role!=="employer"||!currentUser?.id){toast("Employer login required.",true);return;}
    const studentId=$("ccCertStudent")?.value, type=$("ccCertType")?.value, title=$("ccCertTitle")?.value.trim();
    const endDate=$("ccCertEnd")?.value, startDate=$("ccCertStart")?.value||null;
    if(!studentId||!certificateTypes[type]||!title||!endDate){toast("Complete all required certificate fields.",true);return;}
    if(startDate&&endDate<startDate){toast("Completion date cannot be earlier than start date.",true);return;}
    const {data:student,error:studentError}=await db.from("profiles").select("id,full_name").eq("id",studentId).single();
    if(studentError||!student){toast(studentError?.message||"Jobseeker record not found.",true);return;}
    const {data:issuer,error:issuerError}=await db.from("employer_profiles").select("business_name,logo_url,signatory_name,signatory_designation,verification_status").eq("user_id",currentUser.id).single();
    if(issuerError||!issuer){toast(issuerError?.message||"Employer profile not found.",true);return;}
    if(issuer.verification_status!=="verified"){toast("Only verified employers can issue certificates.",true);return;}
    const bytes=new Uint8Array(6);crypto.getRandomValues(bytes);
    const code="CCW-"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
    const readImage=id=>{const v=$(id)?.value?.trim()||"";if(!v)return null;try{const u=new URL(v);return u.protocol==="https:"?u.href:null;}catch{return null;}};
    const brandFileIds=["ccCertLogoFile","ccCertSignatureFile","ccCertSealFile","ccCertBackgroundFile"];
    for(const id of ["ccCertLogo","ccCertSignature","ccCertSeal","ccCertBackground"]){if($(id)?.value.trim()&&!readImage(id)){toast("Use a valid HTTPS image URL or upload an image file.",true);return;}}
    for(const id of brandFileIds){const file=$(id)?.files?.[0];if(file&&(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5*1024*1024)){toast("Branding images must be PNG, JPG or WEBP and no larger than 5 MB.",true);return;}}
    const durationValue=$("ccCertDuration")?.value,hoursValue=$("ccCertHours")?.value,durationDays=durationValue===""||durationValue==null?null:Number(durationValue),totalHours=hoursValue===""||hoursValue==null?null:Number(hoursValue);
    if(durationDays!==null&&(!Number.isInteger(durationDays)||durationDays<0||durationDays>36500)){toast("Enter valid duration in days.",true);return;}
    if(totalHours!==null&&(!Number.isFinite(totalHours)||totalHours<0||totalHours>100000)){toast("Enter valid total hours.",true);return;}
    const hex=(id,fallback)=>/^#[0-9a-f]{6}$/i.test($(id)?.value||"")?$(id).value:fallback;
    const uploadedBrandingPaths=[];
    const uploadBranding=async(id,kind,urlId)=>{const file=$(id)?.files?.[0];if(!file)return readImage(urlId);const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";const path="certificate-assets/"+currentUser.id+"/"+code.toLowerCase()+"-"+kind+"."+ext;const {error}=await db.storage.from("campusconnect-uploads").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});if(error)throw error;uploadedBrandingPaths.push(path);return "storage:"+path;};
    let logoImage,signatureImage,sealImage,backgroundImage;
    const brandingUploads=await Promise.allSettled([uploadBranding("ccCertLogoFile","logo","ccCertLogo"),uploadBranding("ccCertSignatureFile","signature","ccCertSignature"),uploadBranding("ccCertSealFile","seal","ccCertSeal"),uploadBranding("ccCertBackgroundFile","background","ccCertBackground")]);
    const failedBrandingUpload=brandingUploads.find(result=>result.status==="rejected");
    if(failedBrandingUpload){if(uploadedBrandingPaths.length)await db.storage.from("campusconnect-uploads").remove(uploadedBrandingPaths);toast("Branding image upload failed: "+failedBrandingUpload.reason.message,true);return;}
    [logoImage,signatureImage,sealImage,backgroundImage]=brandingUploads.map(result=>result.value);
    const row={assignment_id:null,certificate_code:code,student_id:student.id,employer_id:currentUser.id,student_name:student.full_name||"Jobseeker",employer_name:issuer.business_name||"Employer",work_title:title,completed_at:new Date(endDate+"T12:00:00").toISOString(),certificate_type:type,description:$("ccCertDescription")?.value.trim()||null,skills:($("ccCertSkills")?.value||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,12),performance_grade:$("ccCertGrade")?.value||null,performance_notes:$("ccCertPerformanceNotes")?.value.trim()||null,template_style:$("ccCertTemplate")?.value||"classic",paper_size:$("ccCertPaperSize")?.value||"A4",page_orientation:$("ccCertOrientation")?.value||"landscape",project_name:$("ccCertProject")?.value.trim()||null,responsibilities:$("ccCertResponsibilities")?.value.trim()||null,duration_days:durationDays,total_hours:totalHours,issuer_logo_url:logoImage||issuer.logo_url||null,signature_image_url:signatureImage,seal_image_url:sealImage,background_image_url:backgroundImage,primary_color:hex("ccCertPrimary","#173a59"),accent_color:hex("ccCertAccent","#b58b45"),border_style:$("ccCertBorder")?.value||"double",start_date:startDate,end_date:endDate,status:"active",issued_by:currentUser.id,signatory_name:issuer.signatory_name||null,signatory_designation:issuer.signatory_designation||null};
    const {error}=await db.from("employment_certificates").insert(row);
    if(error){if(uploadedBrandingPaths.length)await db.storage.from("campusconnect-uploads").remove(uploadedBrandingPaths);toast("Certificate could not be issued: "+error.message,true);return;}
    toast("Professional certificate issued successfully.");loadEmployerCertificates();
  }

  async function revokeEmploymentCertificate(id){
    if(!["employer","admin"].includes(profile?.role))return;
    const reason=prompt("Enter a short reason for revoking this certificate:");
    if(reason===null)return;
    if(!reason.trim()){toast("A revocation reason is required.",true);return;}
    const {error}=await db.from("employment_certificates").update({status:"revoked",revoked_at:new Date().toISOString(),revocation_reason:reason.trim().slice(0,500)}).eq("id",id);
    if(error){toast("Could not revoke certificate: "+error.message,true);return;}
    toast("Certificate revoked. Online verification will show its revoked status.");
    if(profile.role==="admin")loadAdminCertificates();else loadEmployerCertificates();
  }

  async function reissueEmploymentCertificate(id){
    if(!["employer","admin"].includes(profile?.role))return;
    const reason=prompt("Enter the correction / reissue reason (1–500 characters). The original certificate ID and revocation history will be preserved:");
    if(reason===null)return;
    if(!reason.trim()){toast("A reason is required to reissue a certificate.",true);return;}
    if(reason.trim().length>500){toast("Keep the reason within 500 characters.",true);return;}
    const {data,error}=await db.rpc("reissue_employment_certificate",{p_certificate_id:id,p_reason:reason.trim()});
    if(error){toast("Certificate reissue failed: "+error.message,true);return;}
    const issued=data?.[0];
    if(!issued?.new_certificate_code){toast("Reissue completed but the new certificate ID could not be read. Refresh the list.",true);return;}
    toast("Certificate reissued. New Certificate ID: "+issued.new_certificate_code);
    if(profile.role==="admin")loadAdminCertificates();else loadEmployerCertificates();
  }

  async function loadAdminCertificates(){
    const host=$("certificatesadminContent");if(!host||profile?.role!=="admin")return;
    host.innerHTML=msg("Loading certificate records…");
    const {data,error}=await db.from("employment_certificates").select("*").order("created_at",{ascending:false}).limit(1000);
    if(error){host.innerHTML=panel(msg(error.message));return;}
    const rows=(data||[]).map(c=>'<article class="cc-row"><div><span class="cc-muted">'+safe(certificateTypeLabel(c.certificate_type))+' · '+safe((c.status||"active").toUpperCase())+'</span><h3>'+safe(c.work_title)+'</h3><p>Jobseeker: <b>'+safe(c.student_name)+'</b> · Issuer: '+safe(c.employer_name)+'</p><p>Certificate ID: <b>'+safe(c.certificate_code)+'</b></p><div class="cc-actions"><a class="btn btn-quiet btn-small" href="'+safe(certificateVerificationUrl(c.certificate_code))+'" target="_blank" rel="noopener noreferrer">Verify</a>'+(c.status==="active"?'<button class="btn btn-quiet btn-small" data-cc-revoke-certificate="'+c.id+'">Revoke</button>':'')+'<button class="btn btn-primary btn-small" data-cc-reissue-certificate="'+c.id+'">'+(c.status==="revoked"?"Reissue corrected certificate":"Revoke & Reissue")+'</button></div>'+(c.status==="revoked"&&c.revocation_reason?'<p class="cc-muted">Revocation reason: '+safe(c.revocation_reason)+'</p>':'')+'</div></article>').join("");
    host.innerHTML=panel('<h3>Certificate Oversight</h3><p class="cc-muted">Review certificates issued by employers. Revocation is recorded and visible on public verification.</p><div class="stats-grid"><article class="stat-card"><span>Total records</span><strong>'+(data||[]).length+'</strong></article><article class="stat-card"><span>Active</span><strong>'+(data||[]).filter(c=>c.status==="active").length+'</strong></article><article class="stat-card"><span>Revoked</span><strong>'+(data||[]).filter(c=>c.status==="revoked").length+'</strong></article></div>'+(rows||msg("No certificate records yet.")));
  }

    async function loadEmployerBilling() {
    const host = $("employerbillingContent");
    host.innerHTML = msg("Loading invoice records…");
    const { data, error } = await db.from("employer_invoices").select("*").eq("employer_id", currentUser.id).order("issued_at", { ascending: false }).limit(100);
    if (error) { host.innerHTML = panel(msg(error.message)); return; }
    host.innerHTML = panel('<h3>Invoice & platform-fee records</h3><p class="cc-muted">This page displays records created by CampusConnect Admin. It does not collect payments or transfer student earnings. Never treat an unpaid ledger entry as a completed payment.</p>' +
      ((data || []).map(i => '<div class="cc-row"><div><b>' + money(i.fee_amount) + ' ' + safe(i.currency || 'INR') + '</b><p>' + safe(i.status) + ' · Issued ' + new Date(i.issued_at).toLocaleDateString('en-IN') + '</p><p>' + safe(i.payment_reference || 'No payment reference recorded') + '</p></div></div>').join("") || msg("No invoices have been issued to your business yet.")));
  }

  async function loadEmployerJobs() {
    const host = $("employerjobsContent");
    host.innerHTML = msg("Loading your jobs…");
    if (!employerProfile || employerProfile.verification_status !== "verified") {
      host.innerHTML = panel(msg("Complete business verification before posting jobs."));
      return;
    }
    const { data, error } = await db.from("employment_jobs").select("*").eq("employer_id", currentUser.id).order("created_at", { ascending: false });
    if (error) { host.innerHTML = panel(msg(error.message)); return; }
    host.innerHTML = panel('<h3>Post a new opportunity</h3><form id="ccJobForm" class="cc-form"><input id="ccJobTitle" required minlength="5" maxlength="140" placeholder="Job title"><textarea id="ccJobDescription" required minlength="20" maxlength="8000" placeholder="Describe tasks, deliverables and expectations"></textarea><input id="ccJobCategory" required maxlength="100" placeholder="Category (e.g. Data Entry, Design)"><select id="ccJobType"><option value="project">Project / Gig</option><option value="part_time">Part-time</option><option value="internship">Internship</option><option value="remote_task">Remote task</option></select><select id="ccJobMode"><option value="remote">Remote</option><option value="onsite">On-site</option><option value="hybrid">Hybrid</option></select><input id="ccJobCity" maxlength="100" placeholder="City / location"><input id="ccJobHours" type="number" min="1" max="40" placeholder="Hours per week (optional)"><input id="ccJobAmount" type="number" min="1" step="0.01" required placeholder="Jobseeker compensation (INR)"><select id="ccJobCompType"><option value="fixed">Fixed project amount</option><option value="hourly">Hourly</option><option value="monthly">Monthly</option></select><input id="ccJobDeadline" type="date"><button class="btn btn-primary">Submit job for review</button></form>') +
      '<h3>Your job listings</h3>' + ((data || []).map(j => {
        const actions = j.status === "published"
          ? '<button type="button" class="btn btn-quiet btn-small" data-cc-employer-job-status="paused" data-job="' + j.id + '">Pause</button><button type="button" class="btn btn-quiet btn-small" data-cc-employer-job-status="filled" data-job="' + j.id + '">Mark filled</button><button type="button" class="btn btn-quiet btn-small" data-cc-employer-job-status="cancelled" data-job="' + j.id + '">Cancel</button>'
          : j.status === "paused"
            ? '<button type="button" class="btn btn-primary btn-small" data-cc-employer-job-status="published" data-job="' + j.id + '">Resume listing</button><button type="button" class="btn btn-quiet btn-small" data-cc-employer-job-status="filled" data-job="' + j.id + '">Mark filled</button><button type="button" class="btn btn-quiet btn-small" data-cc-employer-job-status="cancelled" data-job="' + j.id + '">Cancel</button>'
            : "";
        const statusNote = j.status === "pending_review" ? "Awaiting Admin review" : j.status === "rejected" ? "Not approved by Admin" : j.status;
        return '<div class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + money(j.compensation_amount) + ' · ' + safe(statusNote) + '</p></div>' + (actions ? '<div class="cc-actions">' + actions + '</div>' : '') + '</div>';
      }).join("") || msg("You have not posted any jobs yet."));
    $("ccJobForm").addEventListener("submit", createJob);
  }

  async function createJob(event) {
    event.preventDefault();
    if (!currentUser?.id || !employerProfile || employerProfile.verification_status !== "verified") {
      toast("A verified Employer account is required to post a job.", true); return;
    }
    const deadline = $("ccJobDeadline").value || null;
    const today = new Date();
    const todayLocal = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const amount = Number($("ccJobAmount").value);
    const hours = $("ccJobHours").value ? Number($("ccJobHours").value) : null;
    if (!Number.isFinite(amount) || amount <= 0) { toast("Enter a valid positive compensation amount.", true); return; }
    if (hours !== null && (!Number.isInteger(hours) || hours < 1 || hours > 40)) { toast("Weekly hours must be between 1 and 40.", true); return; }
    if (deadline && deadline < todayLocal) { toast("Application deadline cannot be in the past.", true); return; }
    const row = {
      employer_id: currentUser.id,
      title: $("ccJobTitle").value.trim(),
      description: $("ccJobDescription").value.trim(),
      category: $("ccJobCategory").value.trim(),
      job_type: $("ccJobType").value,
      work_mode: $("ccJobMode").value,
      city: $("ccJobCity").value.trim() || null,
      hours_per_week: hours,
      compensation_amount: amount,
      compensation_type: $("ccJobCompType").value,
      application_deadline: deadline,
      status: "pending_review",
      employer_fee_percent: 10
    };
    const { error } = await db.from("employment_jobs").insert(row);
    if (error) { toast(error.message, true); return; }
    toast("Job submitted for Admin review.");
    loadEmployerJobs();
  }

  async function loadEmployerApplicants() {
    const host = $("employerapplicantsContent");
    host.innerHTML = msg("Loading applicants and assignments…");
    const { data: jobs, error } = await db.from("employment_jobs").select("id,title,compensation_amount").eq("employer_id", currentUser.id);
    if (error) { host.innerHTML = panel(msg(error.message)); return; }
    const ids = (jobs || []).map(j => j.id);
    if (!ids.length) { host.innerHTML = panel(msg("Post a job first to receive applications.")); return; }
    const { data: apps, error: appError } = await db.from("employment_applications").select("*").in("job_id", ids).order("created_at", { ascending: false });
    if (appError) { host.innerHTML = panel(msg(appError.message)); return; }
    const { data: assignments, error: assignmentError } = await db.from("employment_assignments").select("*").eq("employer_id", currentUser.id).order("created_at", { ascending: false });
    if (assignmentError) { host.innerHTML = panel(msg(assignmentError.message)); return; }
    const assignmentIds = (assignments || []).map(a => a.id);
    let submissions = [];
    let interviews = [];
    if (assignmentIds.length) {
      const [submissionResult, interviewResult] = await Promise.all([
        db.from("employment_submissions").select("*").in("assignment_id", assignmentIds).order("submitted_at", { ascending: false }),
        db.from("employment_interviews").select("*").in("assignment_id", assignmentIds).order("scheduled_at", { ascending: true })
      ]);
      if (submissionResult.error || interviewResult.error) { host.innerHTML = panel(msg((submissionResult.error || interviewResult.error).message)); return; }
      submissions = submissionResult.data || [];
      interviews = interviewResult.data || [];
    }
    const submissionAttachmentHtmlById = new Map();
    await Promise.all(submissions.filter(sub => ["submitted","revision_requested"].includes(sub.status)).map(async sub => submissionAttachmentHtmlById.set(sub.id, await submissionAttachmentMarkup(sub.attachment_urls))));
    const interviewByAssignment = new Map(interviews.map(i => [i.assignment_id, i]));
    const { data: students, error: studentError } = await db.rpc("employer_student_names");
    if (studentError) { host.innerHTML = panel(msg(studentError.message)); return; }
    const studentNames = Object.fromEntries((students || []).map(s => [s.student_id, s.full_name]));
    const [{ data: certificates, error: certError }, { data: reviews, error: reviewError }] = await Promise.all([
      db.from("employment_certificates").select("*").eq("employer_id", currentUser.id),
      db.from("employment_reviews").select("assignment_id,reviewer_id").eq("reviewer_id", currentUser.id)
    ]);
    if (certError || reviewError) { host.innerHTML = panel(msg((certError || reviewError).message)); return; }
    const certificateByAssignment = new Map((certificates || []).map(cert => [cert.assignment_id, cert]));
    const reviewedAssignments = new Set((reviews || []).map(review => review.assignment_id));
    const completedRows = (assignments || []).filter(a => ["completed","approved"].includes(a.status)).map(a => {
      const cert = certificateByAssignment.get(a.id);
      return '<div class="cc-row"><div><b>' + safe(jobs.find(j => j.id === a.job_id)?.title || "Completed work") + '</b><p>Jobseeker: ' + safe(studentNames[a.student_id] || "Campus student") + ' · Completed</p><p>' + (cert ? 'Employer-issued certificate · ID: ' + safe(cert.certificate_code) : 'Certificate pending') + '</p>' +
        (cert ? '<div class="cc-actions">'+(cert.status === "active" ? '<button class="btn btn-primary btn-small" data-cc-certificate="' + cert.id + '">Preview / Print Certificate</button>' : '<span class="cc-muted">Certificate revoked — printing disabled.</span>')+'</div>' : '') +
        certificateDashboardMarkup(cert, "employer") +
        (!reviewedAssignments.has(a.id) ? '<button class="btn btn-quiet btn-small" data-cc-rate="' + a.id + '" data-review-role="employer">Rate Jobseeker</button>' : '<span class="cc-muted">Feedback submitted</span>') + '</div></div>';
    }).join("");
    host.innerHTML = panel('<h3>Applications</h3>' + ((apps || []).map(a => {
      const job = jobs.find(j => j.id === a.job_id);
      const actions = a.status === "submitted"
        ? '<button class="btn btn-quiet btn-small" data-cc-app-status="shortlisted" data-app="' + a.id + '">Shortlist</button><button class="btn btn-primary btn-small" data-cc-app-status="accepted" data-app="' + a.id + '">Accept</button><button class="btn btn-quiet btn-small" data-cc-app-status="declined" data-app="' + a.id + '">Decline</button>'
        : a.status === "shortlisted"
          ? '<button class="btn btn-primary btn-small" data-cc-app-status="accepted" data-app="' + a.id + '">Accept</button><button class="btn btn-quiet btn-small" data-cc-app-status="declined" data-app="' + a.id + '">Decline</button>'
          : "";
      const statusLabel = a.status === "accepted" ? "Assigned" : a.status === "declined" ? "Declined" : a.status === "withdrawn" ? "Withdrawn by Jobseeker" : a.status;
      return '<div class="cc-row"><div><b>' + safe(job?.title || "Job") + '</b><p>Jobseeker: ' + safe(studentNames[a.student_id] || "Campus student") + ' · ' + safe(statusLabel) + '</p><p>' + safe(a.cover_note || "No cover note") + '</p></div>' + (actions ? '<div class="cc-actions">' + actions + '</div>' : '') + '</div>';
    }).join("") || msg("No applications yet."))) +
      panel('<h3>Assigned Work & Optional Interview</h3><p class="cc-muted">Accepting an application creates the work assignment immediately. Interview is optional: the student can start work directly, or you can send an interview request if needed.</p>' + ((assignments || []).map(a => {
        const interview = interviewByAssignment.get(a.id);
        const statusText = interview ? ({proposed:"Waiting for student to accept",confirmed:"Jobseeker accepted · waiting to mark Done",declined:"Declined",completed:"Done",cancelled:"Cancelled"}[interview.status] || interview.status) : "Interview optional — assignment active";
        const action = !interview || ["declined","cancelled"].includes(interview.status)
          ? '<button class="btn btn-primary btn-small" data-cc-interview-schedule="' + a.id + '">Request Interview (Optional)</button>'
          : '<button class="btn btn-quiet btn-small" type="button" disabled>' + (interview.status === "completed" ? "Interview Done" : interview.status === "confirmed" ? "Accepted by Jobseeker" : "Request Sent") + '</button>';
        return '<div class="cc-row"><div><b>' + safe(jobs.find(j => j.id === a.job_id)?.title || "Assigned work") + '</b><p>Jobseeker: ' + safe(studentNames[a.student_id] || "Campus student") + ' · <b>' + safe(statusText) + '</b></p>' + (interview?.student_response ? '<p>' + safe(interview.student_response) + '</p>' : '') + action + '</div></div>';
      }).join("") || msg("Accept an application to create the assignment. Interview is optional and can be skipped entirely."))) +
      panel('<h3>Work submitted for review</h3>' + (submissions.filter(sub => ["submitted","revision_requested"].includes(sub.status)).map(sub => '<div class="cc-row"><div><b>Submission ' + safe(sub.id.slice(0, 8)) + '</b><p>Jobseeker: ' + safe(studentNames[sub.student_id] || "Campus student") + ' · ' + safe(sub.status) + '</p><p>' + safe(sub.message || "") + '</p><p>' + safe(sub.employer_feedback || "") + '</p>' + (submissionAttachmentHtmlById.get(sub.id) || '') + '</div><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-submission-review="approved" data-submission="' + sub.id + '" data-assignment="' + sub.assignment_id + '">Accept & Complete</button><button class="btn btn-quiet btn-small" data-cc-submission-review="revision_requested" data-submission="' + sub.id + '" data-assignment="' + sub.assignment_id + '">Request revision</button></div></div>').join("") || msg("No work awaiting review."))) +
      panel('<h3>Completed Work History</h3>' + (completedRows || msg("No completed assignments yet.")));
  }

  async function scheduleInterview(assignmentId) {
    const { data: assignment, error: assignmentError } = await db.from("employment_assignments").select("id,employer_id,student_id").eq("id", assignmentId).eq("employer_id", currentUser.id).maybeSingle();
    if (assignmentError || !assignment) { toast(assignmentError?.message || "Assignment not found.", true); return; }

    const suggested = new Date(Date.now() + 86400000);
    suggested.setHours(10, 0, 0, 0);
    const localDateTime = new Date(suggested.getTime() - suggested.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const dateInput = prompt("Interview date and time (YYYY-MM-DDTHH:mm, local time):", localDateTime);
    if (dateInput === null) return;
    const scheduledDate = new Date(dateInput);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateInput) || !Number.isFinite(scheduledDate.getTime()) || scheduledDate.getTime() <= Date.now()) {
      toast("Choose a valid future interview date and time.", true); return;
    }
    const modeInput = prompt("Interview mode: online, phone, or in_person", "online");
    if (modeInput === null) return;
    const interviewMode = modeInput.trim().toLowerCase();
    if (!["online", "phone", "in_person"].includes(interviewMode)) {
      toast("Interview mode must be online, phone, or in_person.", true); return;
    }
    const meetingDetails = prompt("Meeting link, phone details or venue (optional, maximum 2000 characters):", "") ;
    if (meetingDetails === null) return;
    if (meetingDetails.length > 2000) { toast("Meeting details must be 2000 characters or fewer.", true); return; }

    const now = new Date().toISOString();
    const payload = {
      assignment_id: assignment.id, employer_id: assignment.employer_id, student_id: assignment.student_id,
      scheduled_at: scheduledDate.toISOString(), interview_mode: interviewMode,
      meeting_details: meetingDetails.trim() || null,
      status: "proposed", student_response: null, updated_at: now
    };
    const { data: existing, error: lookupError } = await db.from("employment_interviews").select("id").eq("assignment_id", assignmentId).maybeSingle();
    if (lookupError) { toast(lookupError.message, true); return; }
    const result = existing
      ? await db.from("employment_interviews").update(payload).eq("id", existing.id)
      : await db.from("employment_interviews").insert(payload);
    if (result.error) { toast(result.error.message, true); return; }
    toast("Interview request sent with the selected date and time. The student can accept it from their dashboard.");
    loadEmployerApplicants();
  }

  async function respondToInterview(interviewId, status) {
    if (!["confirmed","declined","completed"].includes(status)) return;
    const { error } = await db.from("employment_interviews").update({ status, student_response: null, updated_at: new Date().toISOString() }).eq("id", interviewId).eq("student_id", currentUser.id);
    if (error) { toast(error.message, true); return; }
    toast(status === "confirmed" ? "Interview accepted." : status === "declined" ? "Interview invitation declined." : "Interview marked Done.");
    loadMyWork();
  }

  async function updateEmployerJobStatus(jobId, nextStatus) {
    const allowed = {
      published: ["paused","filled","cancelled"],
      paused: ["published","filled","cancelled"],
      draft: ["pending_review"],
      rejected: ["pending_review"]
    };
    if (!currentUser?.id) return;
    const { data: job, error: lookupError } = await db.from("employment_jobs").select("id,status").eq("id", jobId).eq("employer_id", currentUser.id).maybeSingle();
    if (lookupError || !job) { toast(lookupError?.message || "Your job listing was not found.", true); return; }
    if (!(allowed[job.status] || []).includes(nextStatus)) { toast("This job listing cannot be moved from its current status.", true); return; }
    const labels = {paused:"pause this listing",filled:"mark this vacancy as filled",cancelled:"cancel this listing",published:"resume this listing",pending_review:"resubmit this job for Admin review"};
    if (!confirm("Are you sure you want to " + labels[nextStatus] + "?")) return;
    const { error } = await db.from("employment_jobs").update({status:nextStatus,updated_at:new Date().toISOString()}).eq("id",jobId).eq("employer_id",currentUser.id);
    if (error) { toast(error.message, true); return; }
    toast(nextStatus === "pending_review" ? "Job resubmitted for Admin review." : "Job listing updated.");
    loadEmployerJobs();
  }

  async function decideApplication(appId, status) {
    if (!["shortlisted", "accepted", "declined"].includes(status)) return;
    if (status === "accepted") {
      const { error } = await db.rpc("employer_accept_application", { p_application_id: appId });
      if (error) { toast(error.message, true); return; }
    } else {
      const { error } = await db.from("employment_applications").update({ status }).eq("id", appId);
      if (error) { toast(error.message, true); return; }
    }
    toast("Application updated.");
    loadEmployerApplicants();
  }

  async function loadAdminReview() {
    const host = $("marketplaceadminContent");
    if (!host) return;
    host.innerHTML = msg("Loading employer registration requests and moderation queue…");
    // Independent requests ensure an invoice/job error cannot hide employer applications.
    const [employerResult, jobResult, invoiceResult] = await Promise.all([
      db.from("employer_profiles").select("*").eq("verification_status", "pending").order("created_at", { ascending: false }),
      db.from("employment_jobs").select("*").eq("status", "pending_review"),
      db.from("employer_invoices").select("*").order("issued_at", { ascending: false }).limit(100)
    ]);
    const employers = employerResult.data || [];
    let profiles = [], profileError = null;
    const ids = employers.map(x => x.user_id).filter(Boolean);
    if (ids.length) {
      const result = await db.from("profiles").select("id,full_name,email,username").in("id", ids);
      profiles = result.data || [];
      profileError = result.error;
    }
    const profileById = Object.fromEntries(profiles.map(p => [p.id, p]));
    const employerSection = employerResult.error
      ? panel('<h3>Employer Registration Requests</h3>' + msg("Requests could not be loaded: " + employerResult.error.message))
      : panel('<div class="toolbar"><div><h3>Employer Registration Requests</h3><p class="cc-muted">' + employers.length + ' pending request(s) awaiting Admin review.</p></div><button type="button" class="btn btn-quiet btn-small" data-cc-admin-refresh>Refresh</button></div>' +
        (profileError ? '<p class="cc-muted">Some account profile details could not be loaded; submitted business details are still shown.</p>' : '') +
        (employers.map(e => {
          const p = profileById[e.user_id] || {};
          return '<div class="cc-row"><div><b>' + safe(e.business_name || 'Business name not provided') + '</b><p>Contact: ' + safe(e.contact_name || p.full_name || '') + ' · Username: ' + safe(p.username || 'Not set') + '</p><p>Email: ' + safe(p.email || '') + ' · Mobile: ' + safe(e.contact_phone || '') + '</p><p>Type: ' + safe(e.business_type || '') + ' · Registration: ' + safe(e.registration_number || 'Not provided') + ' · GSTIN: ' + safe(e.gstin || 'Not provided') + '</p><p>Address: ' + safe(e.business_address || '') + ', ' + safe(e.city || '') + ', ' + safe(e.state || '') + ' - ' + safe(e.pincode || '') + '</p><p>Website: ' + safe(e.website || 'Not provided') + '</p><p>' + safe(e.description || '') + '</p></div><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-employer-review="verified" data-user="' + e.user_id + '">Verify & Approve</button><button class="btn btn-quiet btn-small" data-cc-employer-review="rejected" data-user="' + e.user_id + '">Reject</button></div></div>';
        }).join("") || msg("No pending employer registration requests.")));
    const jobSection = jobResult.error
      ? panel('<h3>Jobs awaiting moderation</h3>' + msg(jobResult.error.message))
      : panel('<h3>Jobs awaiting moderation</h3>' + ((jobResult.data || []).map(j => '<div class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + safe(j.category) + ' · ' + money(j.compensation_amount) + '</p><p>' + safe(j.description) + '</p></div><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-job-review="published" data-job="' + j.id + '">Publish</button><button class="btn btn-quiet btn-small" data-cc-job-review="rejected" data-job="' + j.id + '">Reject</button></div></div>').join("") || msg("No jobs awaiting review.")));
    const invoiceSection = invoiceResult.error
      ? panel('<h3>Employer invoices</h3>' + msg("Invoice list unavailable: " + invoiceResult.error.message))
      : panel('<h3>Employer invoices</h3>' + ((invoiceResult.data || []).map(i => '<div class="cc-row"><div><b>' + money(i.fee_amount) + '</b><p>' + safe(i.status) + ' · Employer ' + safe(String(i.employer_id || '').slice(0, 8)) + '</p></div></div>').join("") || msg("No invoices yet.")));
    host.innerHTML = employerSection + jobSection + invoiceSection;
  }


  let selectedResourceCategory = "all";
  const resourceCategories = {
    scholarship:"Scholarships", scheme:"Government Schemes", admission:"Admissions",
    admit_card:"Admit Cards", result:"Results", certificate:"Certificates",
    form:"Forms", education:"Education Updates"
  };
  const resourceDate = value => value ? new Date(value + "T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "Not specified";
  const safeExternalUrl = value => { try { const u = new URL(String(value||"")); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } };


  function resourceDetailDialog(){
    if($("ccResourceDetailDialog"))return $("ccResourceDetailDialog");
    const dialog=document.createElement("dialog");dialog.id="ccResourceDetailDialog";dialog.className="cc-resource-detail-dialog";
    dialog.innerHTML='<div class="cc-resource-detail-shell"><button type="button" class="cc-resource-detail-back">← Back</button><div id="ccResourceDetailBody"></div></div>';
    document.body.appendChild(dialog);dialog.querySelector("button").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});return dialog;
  }
  async function openResourceDetail(id){
    if(!id||!db)return;
    const dialog=resourceDetailDialog(),body=$("ccResourceDetailBody");
    body.innerHTML='<p class="cc-portal-empty">Loading complete information…</p>';dialog.showModal();
    const {data:r,error}=await db.from("student_portal_resources").select("*").eq("id",id).eq("status","published").maybeSingle();
    if(error||!r){body.innerHTML='<h2>Details unavailable</h2><p>This update may have been changed or unpublished. Refresh the list and try again.</p>';return;}
    const fmt=v=>v?new Date(v+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"long",year:"numeric"}):"Not specified";
    const section=(label,value)=>value?'<section class="cc-resource-detail-section"><h3>'+safe(label)+'</h3><p>'+safe(value)+'</p></section>':'';
    const pdfHref = await resourceDocumentHref(r.document_url);
    const links=[["Official Website",safeExternalUrl(r.official_url)],["View / Download PDF",pdfHref]].filter(x=>x[1]);
    body.innerHTML='<div class="cc-resource-detail-kicker">'+safe(resourceCategories[r.category]||r.category||"CampusConnect update")+'</div><h1>'+safe(localized(r,"title")||r.title)+'</h1><div class="cc-resource-detail-meta"><span>'+safe(localized(r,"organization")||r.organization||"Official information")+'</span><span>Start: '+safe(fmt(r.start_date))+'</span><span>Last date: '+safe(fmt(r.last_date))+'</span></div>'+
      section("Overview",localized(r,"summary")||r.summary)+section("Complete Details",localized(r,"details")||r.details)+section("Eligibility",localized(r,"eligibility")||r.eligibility)+
      '<div class="cc-resource-detail-actions">'+links.map(x=>'<a class="btn btn-primary btn-small" href="'+safe(safeExternalUrl(x[1]))+'" target="_blank" rel="noopener noreferrer">'+safe(x[0])+' ↗</a>').join("")+'</div>'+
      '<p class="cc-muted">Please verify dates, eligibility and instructions on the official website before applying.</p>';
  }
  document.addEventListener("click",e=>{if(e.target.closest("a,.cc-resource-detail-actions"))return;const trigger=e.target.closest("[data-resource-open]");if(trigger){e.preventDefault();e.stopPropagation();openResourceDetail(trigger.dataset.resourceOpen)}});
  document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches(".cc-portal-detail-card[data-resource-open]"))openResourceDetail(e.target.dataset.resourceOpen)});

  async function loadStudentPortalHome() {
    // Prevent duplicate public-ready/workspace-ready calls from starting the same
    // three large Supabase reads more than once. Reuse the rendered home briefly.
    if (window.__ccPortalHomeLoading) return window.__ccPortalHomeLoading;
    if (window.__ccPortalHomeLoadedAt && Date.now() - window.__ccPortalHomeLoadedAt < 45000 &&
        $("ccPortalLatest")?.dataset.ccLoaded === "1") return;
    window.__ccPortalHomeLoading = (async () => {
    const ids = ["ccPortalRecommended","ccPortalLatest","ccPortalStudentWork","ccPortalJobs","ccPortalEducation","ccPortalSchemes","ccPortalAdmitCards","ccPortalResults","ccPortalUpcoming","ccPortalForms","ccPortalCertificates","ccPortalQuickLinks","ccPortalLatestSchemes","ccPortalLatestJobs"];
    ids.forEach(id => { const el = $(id); if (el) el.innerHTML = '<p class="cc-portal-empty">Loading…</p>'; });
    const [jobsResult, resourcesResult, recruitmentResult] = await Promise.all([
      db.from("employment_jobs").select("id,title,description,category,skills_required,work_mode,city,compensation_amount,compensation_type,currency,application_deadline,created_at").eq("status","published").order("created_at",{ascending:false}).limit(40),
      db.from("student_portal_resources").select("id,category,title,organization,summary,eligibility,start_date,last_date,official_url,language,created_at,title_hi,organization_hi").eq("status","published").order("created_at",{ascending:false}).limit(80),
      db.from("job_recruitment_notices").select("id,job_type,title,organization,description,eligibility,qualification,salary,vacancies,location,last_date,notification_url,apply_url,official_url,created_at,application_mode,application_instructions,postal_address,title_hi,organization_hi,description_hi,eligibility_hi,qualification_hi,salary_hi,location_hi,application_instructions_hi,postal_address_hi").eq("status","published").order("created_at",{ascending:false}).limit(60)
    ]);
    const jobs = jobsResult.error ? [] : (jobsResult.data || []);
    const resources = resourcesResult.error ? [] : (resourcesResult.data || []).filter(r => {
      const language = r.language || "both";
      return language === "both" || (hindiMode() ? language === "hindi" : language === "english");
    });
    const today = new Date().toISOString().slice(0,10);
    const recruitment = recruitmentResult.error ? [] : (recruitmentResult.data || []).filter(r => !r.last_date || r.last_date >= today);
    const categoryLabels = {scholarship:"Scholarship",scheme:"Scheme",admission:"Admission",admit_card:"Admit Card",result:"Result",certificate:"Certificate",form:"Form",education:"Education"};
    const resourceTarget = r => ({scholarship:"scholarship",scheme:"scheme",admission:"admission",admit_card:"admit_card",result:"result",certificate:"certificate",form:"form",education:"education"}[r.category] || "all");
    const dateLabel = value => value ? new Date(value + (String(value).length===10?"T00:00:00":"")).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "";
    const linkRow = (title, meta, target, category, date, url) => {
      const safeUrl = safeExternalUrl(url);
      const action = safeUrl
        ? '<a class="cc-portal-item-link" href="' + safe(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + safe(title) + ' ↗</a>'
        : '<button class="cc-portal-item-link" type="button" data-view="' + safe(target) + '"' + (category ? ' data-resource-category="' + safe(category) + '"' : '') + '>' + safe(title) + '</button>';
      return '<article class="cc-portal-item"' + ((target === "marketplace" || target === "recruitment") ? ' data-job-listing="' + safe(target) + '"' : '') + '>' + action + (meta ? '<small>' + safe(meta) + '</small>' : '') + (date ? '<time>' + safe(date) + '</time>' : '') + '</article>';
    };
    const resourceRows = category => resources.filter(r => !category || r.category === category);
    const render = (id, rows, empty, makeRow) => {
      const el = $(id); if (!el) return;
      el.innerHTML = rows.length ? rows.slice(0,8).map(makeRow).join("") : '<p class="cc-portal-empty">' + safe(empty) + '</p>';
    };
    const resourceItem = r => '<article class="cc-portal-item cc-portal-resource-item" data-resource-open="' + safe(r.id) + '"><button class="cc-portal-item-link" type="button" data-resource-open="' + safe(r.id) + '">' + safe(localized(r,"title") || r.title) + '</button><small>' + safe(localized(r,"organization") || r.organization || categoryLabels[r.category] || "Jobseeker update") + '</small>' + (r.last_date ? '<time>Last date: ' + safe(dateLabel(r.last_date)) + '</time>' : (r.start_date ? '<time>Starts: ' + safe(dateLabel(r.start_date)) + '</time>' : '')) + '</article>';
    const recruitItem = r => '<article class="cc-portal-item" data-job-listing="recruitment" data-recruitment-id="' + safe(r.id) + '"><button class="cc-portal-item-link" type="button">' + safe(localized(r,"title") || r.title) + '</button><small>' + safe(localized(r,"organization") || r.organization || "Recruitment") + '</small>' + (r.last_date ? '<time>Last date: ' + safe(dateLabel(r.last_date)) + '</time>' : '<time>Check official notification</time>') + '</article>';
    const jobItem = j => linkRow(j.title, (j.category || "Private opportunity") + " · " + (j.work_mode || "Flexible") + (j.compensation_amount ? " · " + money(j.compensation_amount) : ""), "marketplace", "", j.application_deadline ? "Last date: " + dateLabel(j.application_deadline) : "", "");
    const allUpdates = [
      ...resources.map(r => ({created_at:r.created_at, render:()=>resourceItem(r)})),
      ...recruitment.map(r => ({created_at:r.created_at, render:()=>recruitItem(r)})),
      ...jobs.map(j => ({created_at:j.created_at, render:()=>jobItem(j)}))
    ].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
    const latestHtml = allUpdates.slice(0,10).map(x=>x.render()).join("");
    const preferences = readStudentPreferences();
    const preferenceTerms = [preferences.qualification,preferences.course,...preferences.interests].filter(Boolean).map(x=>x.toLowerCase());
    const stateTerm = (preferences.state||"").toLowerCase();
    const scoreOpportunity = (item) => {
      const row=item.data;
      const haystack=[row.title,row.description,row.eligibility,row.qualification,row.category,row.job_type,row.skills_required,row.location,row.city,row.organization].flat().filter(Boolean).join(" ").toLowerCase();
      let score=0;
      preferenceTerms.forEach(term=>{if(haystack.includes(term))score+=term===preferences.qualification?.toLowerCase()?5:3;});
      if(stateTerm && haystack.includes(stateTerm))score+=4;
      return score;
    };
    const featured = [
      ...recruitment.map(r=>({date:r.created_at,kind:"recruit",data:r})),
      ...jobs.map(j=>({date:j.created_at,kind:"job",data:j})),
      ...resources.filter(r=>r.category==="scholarship").map(r=>({date:r.created_at,kind:"resource",data:r}))
    ].map(item=>({...item,score:scoreOpportunity(item)}))
     .sort((a,b)=>(b.score-a.score)||new Date(b.date||0)-new Date(a.date||0)).slice(0,8)
     .map(x=>({html:x.kind==="recruit"?recruitItem(x.data):x.kind==="job"?jobItem(x.data):resourceItem(x.data)}));
    const setHtml = (id, html, empty) => { const el=$(id); if(el) el.innerHTML=html || '<p class="cc-portal-empty">' + safe(empty) + '</p>'; };
    setHtml("ccPortalRecommended",featured.map(x=>x.html).join(""),"No featured opportunities have been published yet.");
    setHtml("ccPortalLatest",latestHtml,"No updates have been published yet.");
    render("ccPortalStudentWork",jobs,"No student work or internship opportunities are published yet. Check back for new openings.",jobItem);
    const jobFeed = [
      ...recruitment.map(r=>({date:r.created_at,kind:"recruit",data:r})),
      ...jobs.map(j=>({date:j.created_at,kind:"job",data:j}))
    ].sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
    render("ccPortalJobs",jobFeed,"No published job notices yet.",x=>x.kind==="recruit" ? recruitItem(x.data) : jobItem(x.data));
    render("ccPortalEducation",resourceRows("education").concat(resourceRows("admission")).slice(0,8),"No education updates published yet.",resourceItem);
    render("ccPortalSchemes",resourceRows("scheme").concat(resourceRows("scholarship")).slice(0,8),"No schemes published yet.",resourceItem);
    render("ccPortalAdmitCards",resourceRows("admit_card"),"No admit card updates published yet.",resourceItem);
    render("ccPortalResults",resourceRows("result"),"No results published yet.",resourceItem);
    const upcomingResources = resources.filter(r=>r.start_date && r.start_date>=today).sort((a,b)=>a.start_date.localeCompare(b.start_date));
    const upcomingRecruitment = recruitment.filter(r=>r.last_date && r.last_date>=today).sort((a,b)=>a.last_date.localeCompare(b.last_date));
    const upcoming = [...upcomingResources.map(r=>({date:r.start_date,html:resourceItem(r)})),...upcomingRecruitment.map(r=>({date:r.last_date,html:recruitItem(r)}))].sort((a,b)=>a.date.localeCompare(b.date));
    setHtml("ccPortalUpcoming",upcoming.slice(0,8).map(x=>x.html).join(""),"No upcoming start dates or deadlines published yet.");
    render("ccPortalForms",resourceRows("form"),"No forms published yet.",resourceItem);
    render("ccPortalCertificates",resourceRows("certificate"),"No certificate updates published yet.",resourceItem);
    render("ccPortalQuickLinks",resourceRows("certificate").concat(resourceRows("form"),resourceRows("education")).slice(0,8),"No useful links published yet.",resourceItem);
    render("ccPortalLatestSchemes",resourceRows("scheme").concat(resourceRows("scholarship")).slice(0,6),"No scheme updates published yet.",resourceItem);
    render("ccPortalLatestJobs",jobFeed.slice(0,6),"No latest job updates published yet.",x=>x.kind==="recruit" ? recruitItem(x.data) : jobItem(x.data));
    loadSavedJobs();
    if (jobsResult.error || resourcesResult.error || recruitmentResult.error) {
      const errors=[jobsResult.error,resourcesResult.error,recruitmentResult.error].filter(Boolean).map(e=>e.message);
      const latest=$( "ccPortalLatest");
      if(latest) latest.insertAdjacentHTML("afterbegin",'<p class="cc-portal-warning">Some sections could not be loaded: '+safe(errors.join(" · "))+'</p>');
    }
    const latestHost = $("ccPortalLatest");
    if (latestHost) latestHost.dataset.ccLoaded = "1";
    })();
    try {
      await window.__ccPortalHomeLoading;
      window.__ccPortalHomeLoadedAt = Date.now();
    } finally {
      window.__ccPortalHomeLoading = null;
    }
  }

  async function loadStudentPortalSearch(query) {
    const host = $("studentsearchContent");
    if (!host) return;
    const term = String(query || "").trim().toLowerCase();
    if (!term) { host.innerHTML = panel(msg("Enter a keyword to search the student portal.")); return; }
    host.innerHTML = msg("Searching jobs, scholarships, schemes and education updates…");
    const [jobsResult, resourcesResult, recruitmentResult] = await Promise.all([
      db.from("employment_jobs").select("id,title,description,job_type,category,skills_required,work_mode,city,hours_per_week,compensation_amount,compensation_type,currency,application_deadline,status,created_at,updated_at").eq("status","published").order("created_at",{ascending:false}).limit(200),
      db.from("student_portal_resources").select("id,category,title,organization,summary,details,eligibility,start_date,last_date,official_url,document_url,status,language,created_at,updated_at").eq("status","published").order("created_at",{ascending:false}).limit(300),
      db.from("job_recruitment_notices").select("id,job_type,title,organization,description,eligibility,qualification,salary,vacancies,location,last_date,notification_url,apply_url,official_url,status,created_at,updated_at,application_mode,application_instructions,postal_address,title_hi,organization_hi,description_hi,eligibility_hi,qualification_hi,salary_hi,location_hi,application_instructions_hi,postal_address_hi").eq("status","published").order("created_at",{ascending:false}).limit(300)
    ]);
    const errors = [jobsResult.error,resourcesResult.error,recruitmentResult.error].filter(Boolean);
    if (errors.length) { host.innerHTML = panel(msg("Some search sources could not be loaded: "+errors.map(x=>x.message).join(" · "))); return; }
    const matches = rows => (rows||[]).filter(r => Object.entries(r).some(([k,v]) => typeof v === "string" && /title|name|category|description|summary|organization|qualification|eligibility|department|location/i.test(k) && v.toLowerCase().includes(term)));
    const jobs = matches(jobsResult.data);
    const resources = matches(resourcesResult.data).filter(r => (r.language||"both")==="both" || (hindiMode()?r.language==="hindi":r.language==="english"));
    const recruitment = matches(recruitmentResult.data);
    const count = jobs.length+resources.length+recruitment.length;
    const jobHtml = jobs.map(j=>'<article class="cc-row"><div><b>'+safe(j.title)+'</b><p>'+safe(j.category||"Jobseeker work")+' · '+safe(j.job_type||"Opportunity")+' · '+safe(j.work_mode||"")+'</p><p>'+safe(j.description||"")+'</p><p><b>'+money(j.compensation_amount)+'</b> · '+safe(j.compensation_type||"")+'</p></div><button class="btn btn-primary btn-small" data-view="marketplace">View opportunities</button></article>').join("");
    const resourceHtml = resources.map(r=>'<article class="cc-row"><div><b>'+safe(r.title)+'</b><p>'+safe(resourceCategories[r.category]||r.category)+' · '+safe(r.organization||"")+'</p><p>'+safe(r.summary||r.details||"")+'</p></div>'+(safeExternalUrl(r.official_url)?'<a class="btn btn-primary btn-small" href="'+safe(safeExternalUrl(r.official_url))+'" target="_blank" rel="noopener noreferrer">Official link ↗</a>':'')+'</article>').join("");
    const recruitHtml = recruitment.map(r=>'<article class="cc-row"><div><b>'+safe(localized(r,"title")||r.title||"Recruitment notice")+'</b><p>'+safe(r.organization||r.department||r.category||"Government recruitment")+'</p><p>'+safe(localized(r,"description")||r.description||r.qualification||"")+'</p>'+(r.last_date?'<p class="cc-muted">Last date: '+safe(r.last_date)+'</p>':'')+'</div><button class="btn btn-light btn-small" data-view="recruitment">View recruitment</button></article>').join("");
    host.innerHTML = '<div class="cc-panel"><h3>Search results for “'+safe(query)+'”</h3><p class="cc-muted">'+count+' matching records found.</p></div>' +
      (jobs.length?panel('<h3>Jobseeker Work & Private Opportunities ('+jobs.length+')</h3>'+jobHtml):"") +
      (recruitment.length?panel('<h3>Government Recruitment ('+recruitment.length+')</h3>'+recruitHtml):"") +
      (resources.length?panel('<h3>Scholarships, Schemes & Education ('+resources.length+')</h3>'+resourceHtml):"") +
      (!count?panel(msg("No matching updates found. Try a different keyword.")):"");
  }

  async function loadPortalResources(category) {
    if (category) selectedResourceCategory = category;
    const host = $("portalresourcesContent");
    if (!host) return;
    host.innerHTML = msg("Loading student resources…");
    let query = db.from("student_portal_resources").select("id,category,title,organization,summary,details,eligibility,start_date,last_date,official_url,document_url,status,language,created_at,updated_at").eq("status","published").order("last_date",{ascending:true}).limit(200);
    if (selectedResourceCategory !== "all") query = query.eq("category",selectedResourceCategory);
    const {data,error} = await query;
    if (error) { host.innerHTML = panel(msg("Jobseeker resources could not load: " + error.message)); return; }
    const rows = (data || []).filter(r => {
      const language = r.language || "both";
      return language === "both" || (hindiMode() ? language === "hindi" : language === "english");
    });
    const now = new Date();
    const today = [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
    const tabs = '<div class="cc-resource-tabs"><button type="button" data-resource-filter="all" class="' + (selectedResourceCategory==="all"?"active":"") + '">All</button>' +
      Object.entries(resourceCategories).map(([key,label])=>'<button type="button" data-resource-filter="'+key+'" class="'+(selectedResourceCategory===key?"active":"")+'">'+label+'</button>').join("") + '</div>';
    const cards = (await Promise.all(rows.map(async r => {
      const expired = r.last_date && r.last_date < today;
      const details = r.details ? '<details class="cc-resource-details"><summary>Read full details</summary><div>'+safe(r.details).replace(/\n/g,"<br>")+'</div></details>' : '';
      const pdfHref = await resourceDocumentHref(r.document_url);
      return '<article class="cc-resource-card"><div class="cc-resource-meta"><span>'+safe(resourceCategories[r.category]||r.category)+'</span><span>'+(expired?'<b>Deadline passed</b>':(r.last_date?'Last date: '+safe(resourceDate(r.last_date)):'No deadline listed'))+'</span></div><h3>'+safe(r.title)+'</h3><p class="cc-resource-org">'+safe(r.organization||"Official update")+'</p>'+(r.start_date?'<p class="cc-muted">Opens: '+safe(resourceDate(r.start_date))+'</p>':'')+'<p>'+safe(r.summary||"Open the official link for complete information.")+'</p>'+details+(r.eligibility?'<p><b>Eligibility:</b> '+safe(r.eligibility)+'</p>':'')+'<div class="cc-resource-actions">'+(safeExternalUrl(r.official_url)?'<a class="btn btn-primary btn-small" href="'+safe(safeExternalUrl(r.official_url))+'" target="_blank" rel="noopener noreferrer">Official website ↗</a>':'')+(pdfHref?'<a class="btn btn-light btn-small" href="'+safe(pdfHref)+'" target="_blank" rel="noopener noreferrer">View / Download PDF</a>':'')+'</div></article>';
    }))).join("");
    host.innerHTML = tabs + (rows.length ? '<div class="cc-resource-grid">'+cards+'</div>' : panel(msg("No published updates in this category yet. Please check again later.")));
  }

  async function loadPortalResourcesAdmin() {
    const host = $("portalresourcesadminContent");
    if (!host) return;
    host.innerHTML = msg("Loading resource manager…");
    const {data,error} = await db.from("student_portal_resources").select("*").order("created_at",{ascending:false}).limit(300);
    if (error) { host.innerHTML = panel(msg("Resource manager could not load: " + error.message)); return; }
    const rows = data || [];
    const today = new Date();
    const todayKey = [today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
    const expired = r => r.status === "published" && r.last_date && r.last_date < todayKey;
    const counts = {
      total: rows.length,
      published: rows.filter(r=>r.status==="published"&&!expired(r)).length,
      draft: rows.filter(r=>r.status==="draft").length,
      closed: rows.filter(r=>r.status==="closed").length,
      expired: rows.filter(expired).length
    };
    const categoryCounts = Object.entries(resourceCategories).map(([key,label]) => ({key,label,count:rows.filter(r=>r.category===key).length}));
    const statusLabel = r => expired(r) ? "EXPIRED · PUBLISHED" : String(r.status||"draft").toUpperCase();
    const statusClass = r => expired(r) ? "expired" : (r.status||"draft");
    host.innerHTML =
      '<div class="cc-panel"><h3>Jobseeker Portal Publishing Dashboard</h3><p class="cc-muted">Manage all student-facing notices from one place. Expired notices are identified from their last date; they are not automatically deleted or changed.</p><div class="stats-grid">' +
      '<article class="stat-card"><span>Total records</span><strong>'+counts.total+'</strong></article>' +
      '<article class="stat-card"><span>Published & active</span><strong>'+counts.published+'</strong></article>' +
      '<article class="stat-card"><span>Drafts</span><strong>'+counts.draft+'</strong></article>' +
      '<article class="stat-card"><span>Closed</span><strong>'+counts.closed+'</strong></article>' +
      '<article class="stat-card"><span>Expired</span><strong>'+counts.expired+'</strong></article></div><div class="cc-resource-category-summary">' +
      categoryCounts.map(c=>'<span class="cc-resource-category-count"><b>'+safe(c.count)+'</b> '+safe(c.label)+'</span>').join("") +
      '</div></div>' +
      '<div class="cc-panel"><h3>Publish a student update</h3><p class="cc-muted">Add verified information and link directly to the official organisation website. Save as draft until it is checked.</p><form id="ccResourceForm" class="cc-resource-form"><input type="hidden" id="ccResourceId"><label>Category<select id="ccResourceCategory" required>'+Object.entries(resourceCategories).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join("")+'</select></label><label>Title<input id="ccResourceTitle" maxlength="220" required placeholder="Official notice title"></label><label>Organisation<input id="ccResourceOrg" maxlength="180" placeholder="Department / University / Board"></label><label>Short summary<textarea id="ccResourceSummary" maxlength="1200" rows="2" placeholder="Brief student-friendly summary"></textarea></label><label>Full details<textarea id="ccResourceDetails" maxlength="8000" rows="4" placeholder="Important details, instructions and steps"></textarea></label><label>Eligibility<input id="ccResourceEligibility" maxlength="1200" placeholder="Eligibility / qualification"></label><div class="cc-resource-date-row"><label>Start date<input id="ccResourceStart" type="date"></label><label>Last date<input id="ccResourceLast" type="date"></label></div><label>Official website URL<input id="ccResourceOfficial" type="url" placeholder="https://..."></label><label>Upload PDF file<input id="ccResourcePdfFile" type="file" accept="application/pdf,.pdf"><small class="cc-muted">PDF only · Maximum 50 MB.</small><span id="ccResourcePdfStatus" class="cc-muted" aria-live="polite">No PDF selected.</span></label><label>External PDF URL (optional)<input id="ccResourceDocument" type="url" placeholder="https://..."></label><label>Language<select id="ccResourceLanguage"><option value="both">Hindi + English</option><option value="hindi">Hindi</option><option value="english">English</option></select></label><label>Publish status<select id="ccResourceStatus"><option value="draft">Save as draft</option><option value="published">Publish now</option><option value="closed">Closed</option></select></label><div class="cc-resource-actions"><button class="btn btn-primary" type="submit">Save update</button><button class="btn btn-light" type="button" data-resource-reset>Clear form</button></div></form></div>' +
      '<div class="cc-panel"><h3>Manage published and saved updates</h3><div class="cc-resource-admin-filters"><input id="ccResourceAdminSearch" type="search" placeholder="Search title, organisation or details"><select id="ccResourceAdminCategory"><option value="">All categories</option>'+Object.entries(resourceCategories).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join("")+'</select><select id="ccResourceAdminStatus"><option value="">All statuses</option><option value="published">Published & active</option><option value="draft">Draft</option><option value="closed">Closed</option><option value="expired">Expired</option></select></div><p class="cc-muted" id="ccResourceAdminCount" aria-live="polite"></p><div id="ccResourceAdminRows">'+(rows.map(r=>'<div class="cc-resource-admin-row" data-resource-admin-row data-category="'+safe(r.category)+'" data-status="'+safe(r.status)+'" data-expired="'+(expired(r)?"yes":"no")+'" data-search="'+safe([r.title,r.organization,r.summary,r.details,r.eligibility].join(" "))+'"><div><b>'+safe(r.title)+'</b><p class="cc-muted">'+safe(resourceCategories[r.category]||r.category)+' · '+safe(r.organization||"")+' · '+statusLabel(r)+'</p><p class="cc-muted">Start: '+safe(resourceDate(r.start_date))+' · Last date: '+safe(resourceDate(r.last_date))+' · Language: '+safe(r.language||"both")+'</p>'+(r.document_url?'<p class="cc-muted">📄 PDF / document attached</p>':'<p class="cc-muted">No PDF attached</p>')+'</div><div class="cc-resource-actions"><button class="btn btn-light btn-small" type="button" data-resource-edit="'+r.id+'">Edit</button>'+(r.status!=="published"?'<button class="btn btn-primary btn-small" type="button" data-resource-status="published" data-resource-id="'+r.id+'">Publish</button>':'<button class="btn btn-light btn-small" type="button" data-resource-status="draft" data-resource-id="'+r.id+'">Unpublish</button>')+(r.status!=="closed"?'<button class="btn btn-light btn-small" type="button" data-resource-status="closed" data-resource-id="'+r.id+'">Close</button>':'')+'<button class="btn btn-light btn-small" type="button" data-resource-delete="'+r.id+'">Delete</button></div></div>').join("")||msg("No student resources have been added yet."))+'</div></div>';
    window.__ccPortalResourceRows = rows;
    const filterRows = () => {
      const q = ($("ccResourceAdminSearch")?.value||"").trim().toLowerCase();
      const category = $("ccResourceAdminCategory")?.value||"";
      const status = $("ccResourceAdminStatus")?.value||"";
      let visible = 0;
      host.querySelectorAll("[data-resource-admin-row]").forEach(row => {
        const statusMatch = !status || (status==="expired" ? row.dataset.expired==="yes" : row.dataset.status===status && row.dataset.expired!=="yes");
        const show = (!q || row.dataset.search.toLowerCase().includes(q)) && (!category || row.dataset.category===category) && statusMatch;
        row.hidden = !show;
        if (show) visible++;
      });
      const count = $("ccResourceAdminCount");
      if (count) count.textContent = "Showing "+visible+" of "+rows.length+" records.";
    };
    ["ccResourceAdminSearch","ccResourceAdminCategory","ccResourceAdminStatus"].forEach(id => $(id)?.addEventListener(id==="ccResourceAdminSearch"?"input":"change",filterRows));
    filterRows();
  }

  function resetPortalResourceForm() {
    $("ccResourceForm")?.reset();
    if ($("ccResourcePdfStatus")) $("ccResourcePdfStatus").textContent = "No PDF selected.";
    if ($("ccResourceId")) $("ccResourceId").value = "";
    if ($("ccResourceStatus")) $("ccResourceStatus").value = "draft";
  }

  async function savePortalResource(event) {
    event.preventDefault();
    if (profile?.role !== "admin") { toast("Only Admin can publish student resources.",true); return; }
    const id = $("ccResourceId").value;
    const officialUrl = $("ccResourceOfficial").value.trim();
    const documentUrl = $("ccResourceDocument").value.trim();
    const selectedFile = $("ccResourcePdfFile")?.files?.[0] || null;
    if ((officialUrl && !safeExternalUrl(officialUrl)) || (documentUrl && !safeExternalUrl(documentUrl))) { toast("Use a valid http or https URL for official links.",true); return; }
    if (selectedFile) {
      if (selectedFile.size > 50 * 1024 * 1024 || !/\.pdf$/i.test(selectedFile.name)) { toast("Choose a PDF file no larger than 50 MB.",true); return; }
      if (await selectedFile.slice(0,5).text() !== "%PDF-") { toast("The selected file is not a valid PDF.",true); return; }
    }
    const status = $("ccResourceStatus").value;
    const startDate = $("ccResourceStart").value;
    const lastDate = $("ccResourceLast").value;
    if (status === "published" && !officialUrl) { toast("Add the official organisation website before publishing.",true); return; }
    if (startDate && lastDate && lastDate < startDate) { toast("Last date cannot be earlier than the start date.",true); return; }
    const payload = {
      category:$("ccResourceCategory").value, title:$("ccResourceTitle").value.trim(),
      organization:$("ccResourceOrg").value.trim(), summary:$("ccResourceSummary").value.trim(),
      details:$("ccResourceDetails").value.trim(), eligibility:$("ccResourceEligibility").value.trim(),
      start_date:$("ccResourceStart").value||null, last_date:$("ccResourceLast").value||null,
      official_url:officialUrl||null,
      language:$("ccResourceLanguage").value, status, updated_at:new Date().toISOString()
    };
    const previous = (window.__ccPortalResourceRows||[]).find(row=>row.id===id);
    let uploadedPath = null;
    if (selectedFile) {
      const cleanName = selectedFile.name.replace(/[^A-Za-z0-9._-]+/g,"-").slice(-100) || "document.pdf";
      uploadedPath = "portal-pdfs/" + crypto.randomUUID() + "-" + cleanName;
      const {error:uploadError} = await db.storage.from(PORTAL_PDF_BUCKET).upload(uploadedPath,selectedFile,{contentType:"application/pdf",cacheControl:"3600",upsert:false});
      if (uploadError) { toast("PDF upload failed: "+uploadError.message,true); return; }
      payload.document_url = PORTAL_PDF_PREFIX + uploadedPath;
    } else {
      payload.document_url = documentUrl || previous?.document_url || null;
    }
    const result = id ? await db.from("student_portal_resources").update(payload).eq("id",id) : await db.from("student_portal_resources").insert(payload);
    if (result.error) {
      if (uploadedPath) await db.storage.from(PORTAL_PDF_BUCKET).remove([uploadedPath]);
      toast(result.error.message,true); return;
    }
    const previousPath = previous?.document_url?.startsWith(PORTAL_PDF_PREFIX) ? previous.document_url.slice(PORTAL_PDF_PREFIX.length) : null;
    if (previousPath && (uploadedPath || documentUrl)) await db.storage.from(PORTAL_PDF_BUCKET).remove([previousPath]);
    toast(id?"Jobseeker update saved.":"Jobseeker update added.");
    resetPortalResourceForm();
    loadPortalResourcesAdmin();
  }

  async function changePortalResourceStatus(id,status) {
    const {error} = await db.from("student_portal_resources").update({status,updated_at:new Date().toISOString()}).eq("id",id);
    if (error) { toast(error.message,true); return; }
    toast("Resource status updated.");
    loadPortalResourcesAdmin();
  }

  async function deletePortalResource(id) {
    if (!confirm("Delete this student resource permanently?")) return;
    const previous = (window.__ccPortalResourceRows||[]).find(row=>row.id===id);
    const {error} = await db.from("student_portal_resources").delete().eq("id",id);
    if (error) { toast(error.message,true); return; }
    if (previous?.document_url?.startsWith(PORTAL_PDF_PREFIX)) await db.storage.from(PORTAL_PDF_BUCKET).remove([previous.document_url.slice(PORTAL_PDF_PREFIX.length)]);
    toast("Jobseeker resource deleted.");
    loadPortalResourcesAdmin();
  }

  function editPortalResource(id) {
    const r = (window.__ccPortalResourceRows||[]).find(x=>x.id===id);
    if (!r) return;
    $("ccResourceId").value=r.id; $("ccResourceCategory").value=r.category; $("ccResourceTitle").value=r.title||"";
    $("ccResourceOrg").value=r.organization||""; $("ccResourceSummary").value=r.summary||"";
    $("ccResourceDetails").value=r.details||""; $("ccResourceEligibility").value=r.eligibility||"";
    $("ccResourceStart").value=r.start_date||""; $("ccResourceLast").value=r.last_date||"";
    $("ccResourceOfficial").value=r.official_url||"";
    $("ccResourceDocument").value=r.document_url?.startsWith(PORTAL_PDF_PREFIX) ? "" : (r.document_url||"");
    if ($("ccResourcePdfFile")) $("ccResourcePdfFile").value="";
    if ($("ccResourcePdfStatus")) $("ccResourcePdfStatus").textContent = r.document_url?.startsWith(PORTAL_PDF_PREFIX) ? "Current PDF is attached. Select another PDF to replace it." : (r.document_url ? "External PDF link saved." : "No PDF attached.");
    $("ccResourceLanguage").value=r.language||"both"; $("ccResourceStatus").value=r.status||"draft";
    $("ccResourceForm").scrollIntoView({behavior:"smooth",block:"start"});
  }


  async function loadDedicatedRecruitment(view) {
    const host = $(view + "Content");
    if (!host) return;
    host.innerHTML = msg("Loading verified recruitment notices…");
    const kind = view === "governmentjobs" ? "government" : "private";
    const {data,error} = await db.from("job_recruitment_notices").select("id,job_type,title,organization,description,eligibility,qualification,salary,vacancies,location,last_date,notification_url,apply_url,official_url,status,created_at,updated_at,application_mode,application_instructions,postal_address,title_hi,organization_hi,description_hi,eligibility_hi,qualification_hi,salary_hi,location_hi,application_instructions_hi,postal_address_hi").eq("status","published").eq("job_type",kind).order("last_date",{ascending:true}).limit(200);
    if (error) { host.innerHTML = panel("<h3>Recruitment notices could not load</h3>" + msg(error.message)); return; }
    const today = new Date().toISOString().slice(0,10);
    const rows = (data || []).filter(n => !n.last_date || n.last_date >= today);
    const card = n => '<article class="cc-portal-detail-card cc-recruitment-list-row" data-job-listing="' + safe(view) + '" data-recruitment-id="' + safe(n.id) + '" tabindex="0"><div class="cc-portal-detail-meta"><span>' + (kind === "government" ? "GOVERNMENT RECRUITMENT" : "PRIVATE VACANCY") + '</span><span>' + (n.last_date ? "Last date: " + safe(resourceDate(n.last_date)) : "Deadline not specified") + '</span></div><h2>' + safe(localized(n,"title")) + '</h2><p class="cc-portal-org">' + safe(localized(n,"organization") || "Organisation not specified") + '</p><div class="cc-portal-facts"><span><b>Location</b>' + safe(localized(n,"location") || "Not specified") + '</span><span><b>Qualification</b>' + safe(localized(n,"qualification") || "See notification") + '</span><span><b>Vacancies</b>' + safe(n.vacancies || "Not specified") + '</span></div><p class="cc-muted">Open full details, eligibility, important dates and official application links ›</p></article>';
    host.innerHTML = '<div class="cc-portal-listing-intro"><p>Published notices only. Check the official notification for eligibility, fees, dates and application instructions before applying.</p><input id="' + view + 'Search" type="search" placeholder="Search title, organisation, qualification or location" aria-label="Search ' + kind + ' jobs"></div><div id="' + view + 'Results" class="cc-portal-detail-list">' + (rows.length ? rows.map(card).join("") : '<p class="cc-portal-empty">No active ' + kind + ' recruitment notices have been published yet.</p>') + '</div>';
    const search = $(view + "Search"), results = $(view + "Results");
    search?.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      const filtered = rows.filter(n => [n.title,n.title_hi,n.organization,n.organization_hi,n.description,n.qualification,n.eligibility,n.location,n.location_hi].some(v => String(v || "").toLowerCase().includes(q)));
      results.innerHTML = filtered.length ? filtered.map(card).join("") : '<p class="cc-portal-empty">No matching notices. Try another keyword.</p>';
    });
  }

  async function loadDedicatedResources(view, category) {
    const host = $(view + "Content");
    if (!host) return;
    host.innerHTML = msg("Loading published student updates…");
    let query = db.from("student_portal_resources").select("id,category,title,organization,summary,details,eligibility,start_date,last_date,official_url,document_url,status,language,created_at,updated_at").eq("status","published");
    query = view === "schemes" ? query.in("category",["scheme","scholarship"]) : query.eq("category",category);
    query = query.order("created_at",{ascending:false}).limit(200);
    const {data,error} = await query;
    if (error) { host.innerHTML = panel("<h3>Updates could not load</h3>" + msg(error.message)); return; }
    const rows = (data || []).filter(r => {
      const language = r.language || "both";
      return language === "both" || (hindiMode() ? language === "hindi" : language === "english");
    });
    const card = async r => {
      const pdfHref = await resourceDocumentHref(r.document_url);
      return '<article class="cc-portal-detail-card" data-resource-open="' + safe(r.id) + '" tabindex="0"><div class="cc-portal-detail-meta"><span>' + safe(resourceCategories[r.category] || r.category) + '</span><span>' + (r.last_date ? "Last date: " + safe(resourceDate(r.last_date)) : "No deadline listed") + '</span></div><h2>' + safe(localized(r,"title") || r.title) + '</h2><p class="cc-portal-org">' + safe(localized(r,"organization") || r.organization || "Official update") + '</p>' + (r.start_date ? '<p class="cc-muted">Opening date: ' + safe(resourceDate(r.start_date)) + '</p>' : '') + '<p>' + safe(localized(r,"summary") || r.summary || "Open the official link for complete information.") + '</p>' + (r.eligibility ? '<p><b>Eligibility:</b> ' + safe(r.eligibility) + '</p>' : '') + (r.details ? '<details class="cc-resource-details"><summary>Read complete details</summary><div>' + safe(r.details).replace(/\n/g,"<br>") + '</div></details>' : '') + '<div class="cc-actions">' + (safeExternalUrl(r.official_url) ? '<a class="btn btn-primary btn-small" href="' + safe(safeExternalUrl(r.official_url)) + '" target="_blank" rel="noopener noreferrer">Official Website ↗</a>' : '') + (pdfHref ? '<a class="btn btn-quiet btn-small" href="' + safe(pdfHref) + '" target="_blank" rel="noopener noreferrer">View PDF / Document ↗</a>' : '') + '</div></article>';
    };
    const cards = await Promise.all(rows.map(card));
    host.innerHTML = '<div class="cc-portal-listing-intro"><p>Information published by CampusConnect Admin. Confirm the latest instructions on the official organisation website.</p><input id="' + view + 'Search" type="search" placeholder="Search title, department or eligibility" aria-label="Search updates"></div><div id="' + view + 'Results" class="cc-portal-detail-list">' + (cards.length ? cards.join("") : '<p class="cc-portal-empty">No published updates in this section yet.</p>') + '</div>';
    const search = $(view + "Search"), results = $(view + "Results");
    search?.addEventListener("input", async () => {
      const q = search.value.trim().toLowerCase();
      const filtered = rows.filter(r => [r.title,r.title_hi,r.organization,r.organization_hi,r.summary,r.details,r.eligibility].some(v => String(v || "").toLowerCase().includes(q)));
      results.innerHTML = filtered.length ? (await Promise.all(filtered.map(card))).join("") : '<p class="cc-portal-empty">No matching updates. Try another keyword.</p>';
    });
  }


  async function loadDedicatedUpcoming() {
    const host = $("upcomingContent");
    if (!host) return;
    host.innerHTML = msg("Loading upcoming dates…");
    const [resourcesResult, noticesResult] = await Promise.all([
      db.from("student_portal_resources").select("id,category,title,organization,summary,start_date,last_date,language,created_at").eq("status","published").order("last_date",{ascending:true}).limit(300),
      db.from("job_recruitment_notices").select("id,job_type,title,organization,last_date,location,qualification,created_at").eq("status","published").not("last_date","is",null).order("last_date",{ascending:true}).limit(300)
    ]);
    if (resourcesResult.error && noticesResult.error) { host.innerHTML = panel(msg("Upcoming dates could not load: " + resourcesResult.error.message + " · " + noticesResult.error.message)); return; }
    const today = new Date().toISOString().slice(0,10);
    const resources = (resourcesResult.data||[]).filter(r => {
      const lang=r.language||"both";
      return ((r.start_date&&r.start_date>=today)||(r.last_date&&r.last_date>=today)) && (lang==="both"||(hindiMode()?lang==="hindi":lang==="english"));
    }).map(r=>({kind:"resource",id:r.id,title:localized(r,"title")||r.title,org:localized(r,"organization")||r.organization||resourceCategories[r.category]||"CampusConnect update",category:resourceCategories[r.category]||"Update",date:r.last_date||r.start_date,source:r}));
    const notices = (noticesResult.data||[]).filter(n=>n.last_date&&n.last_date>=today).map(n=>({kind:"recruitment",id:n.id,title:localized(n,"title")||n.title,org:localized(n,"organization")||n.organization||"Recruitment",category:n.job_type==="government"?"Government Job":"Private Job",date:n.last_date,source:n}));
    const rows=[...resources,...notices].sort((a,b)=>a.date.localeCompare(b.date));
    const dateLabel=value=>value?new Date(value+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"";
    const card=r=>'<article class="cc-portal-detail-card cc-deadline-row" '+(r.kind==="resource"?'data-resource-open="'+safe(r.id)+'"':'data-job-listing="recruitment"')+' tabindex="0"><div class="cc-portal-detail-meta"><span>'+safe(r.category)+'</span><span>Last date / event: '+safe(dateLabel(r.date))+'</span></div><h2>'+safe(r.title)+'</h2><p class="cc-portal-org">'+safe(r.org)+'</p><p class="cc-muted">Open complete details and official links ›</p></article>';
    host.innerHTML='<div class="cc-portal-listing-intro"><p>Search published recruitment, scheme, scholarship and education dates. Always confirm the deadline on the official notice.</p><input id="upcomingSearch" type="search" placeholder="Search title, department or category" aria-label="Search upcoming dates"></div><div class="cc-deadline-filters"><label>From <input id="upcomingFrom" type="date"></label><label>To <input id="upcomingTo" type="date"></label><div class="cc-actions"><button type="button" class="btn btn-quiet btn-small" data-deadline-range="today">Today</button><button type="button" class="btn btn-quiet btn-small" data-deadline-range="tomorrow">Tomorrow</button><button type="button" class="btn btn-quiet btn-small" data-deadline-range="week">This Week</button><button type="button" class="btn btn-quiet btn-small" data-deadline-range="month">This Month</button><button type="button" class="btn btn-quiet btn-small" data-deadline-range="reset">Reset</button></div></div><p id="upcomingCount" class="cc-muted"></p><div id="upcomingResults" class="cc-portal-detail-list"></div>';
    const search=$("upcomingSearch"),from=$("upcomingFrom"),to=$("upcomingTo"),results=$("upcomingResults"),count=$("upcomingCount");
    const render=()=>{
      const q=(search.value||"").trim().toLowerCase(),lo=from.value||"",hi=to.value||"";
      const filtered=rows.filter(r=>(!q||[r.title,r.org,r.category].some(v=>String(v||"").toLowerCase().includes(q)))&&(!lo||r.date>=lo)&&(!hi||r.date<=hi));
      results.innerHTML=filtered.length?filtered.map(card).join(""):'<p class="cc-portal-empty">No dates match these filters. Try another date range.</p>';
      count.textContent=filtered.length+" upcoming update(s)";
    };
    [search,from,to].forEach(el=>el?.addEventListener("input",render));
    host.querySelectorAll("[data-deadline-range]").forEach(button=>button.addEventListener("click",()=>{
      const now=new Date(),key=button.dataset.deadlineRange;
      const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
      if(key==="reset"){from.value="";to.value="";}
      else if(key==="today"){from.value=iso(now);to.value=iso(now);}
      else if(key==="tomorrow"){const d=new Date(now);d.setDate(d.getDate()+1);from.value=iso(d);to.value=iso(d);}
      else if(key==="week"){const d=new Date(now),end=new Date(now);end.setDate(end.getDate()+7);from.value=iso(d);to.value=iso(end);}
      else if(key==="month"){const d=new Date(now.getFullYear(),now.getMonth()+1,0);from.value=iso(now);to.value=iso(d);}
      render();
    }));
    render();
  }

  async function loadRecruitment() {
    const host = $("recruitmentContent");
    host.innerHTML = msg("Loading current recruitment notices…");
    const { data, error } = await db.from("job_recruitment_notices").select("id,job_type,title,organization,description,eligibility,qualification,salary,vacancies,location,last_date,notification_url,apply_url,official_url,status,created_at,updated_at,application_mode,application_instructions,postal_address,title_hi,organization_hi,description_hi,eligibility_hi,qualification_hi,salary_hi,location_hi,application_instructions_hi,postal_address_hi").eq("status", "published").order("last_date", { ascending: true }).limit(200);
    if (error) { host.innerHTML = panel(msg("Recruitment service could not load: " + error.message)); return; }
    const notices = (data || []).filter(n => !n.last_date || n.last_date >= new Date().toISOString().slice(0, 10));
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const newCount = notices.filter(n => new Date(n.created_at).getTime() >= sevenDaysAgo).length;
    const soonNotices = notices.filter(n => n.last_date && new Date(n.last_date + "T23:59:59").getTime() >= Date.now() && Math.ceil((new Date(n.last_date + "T23:59:59").getTime() - Date.now()) / 86400000) <= 7);
    const daysLeft = date => Math.max(0, Math.ceil((new Date(date + "T23:59:59").getTime() - Date.now()) / 86400000));
    const qualificationMatch = (n, level) => {
      if (!level) return false;
      const text = [n.qualification,n.eligibility,n.title,n.description,n.qualification_hi,n.eligibility_hi,n.title_hi,n.description_hi].join(" ").toLowerCase();
      const groups = {"10th":["10th","matric","secondary"],"12th":["12th","10+2","higher secondary","intermediate"],"diploma":["diploma","polytechnic"],"bachelor":["bachelor","graduate","graduation","b.e.","b.tech","btech","b.sc","bca","degree"],"computer":["computer science","computer engineering","information technology","software","computer applications","mca","m.sc"],"postgraduate":["master","postgraduate","m.tech","mba","mca","m.sc","ph.d","post graduate"]};
      return groups[level].some(term => text.includes(term));
    };
    const navItem = document.querySelector('[data-cc-view="recruitment"]');
    if (navItem) navItem.innerHTML = '<span>▸</span> Govt & Private Jobs' + (newCount ? ' <span class="cc-notice-count" title="New notices in the last 7 days">' + newCount + ' new</span>' : '');
    const card = n => '<article class="cc-row"><div style="min-width:0;flex:1"><span class="cc-muted">' + (n.job_type === "government" ? "GOVERNMENT JOB" : "PRIVATE JOB") + ' · ' + safe(({online:"ONLINE",offline:"OFFLINE",both:"ONLINE + OFFLINE","walk-in":"WALK-IN"}[n.application_mode || "online"]) || "ONLINE") + ' APPLICATION</span>' + (new Date(n.created_at).getTime() >= sevenDaysAgo ? ' <span class="cc-notice-count">NEW</span>' : '') + '<h3>' + safe(localized(n,"title")) + '</h3><p><b>' + safe(localized(n,"organization")) + '</b> · ' + safe(localized(n,"location") || "Location not specified") + '</p><p>' + safe(localized(n,"description")) + '</p><p><b>Eligibility:</b> ' + safe(localized(n,"eligibility") || "See official notification") + '</p><p><b>Qualification:</b> ' + safe(localized(n,"qualification") || "See official notification") + ' · <b>Salary:</b> ' + safe(localized(n,"salary") || "As per organisation") + '</p><p><b>Vacancies:</b> ' + safe(n.vacancies || "Not specified") + ' · <b>Last date:</b> ' + safe(n.last_date || "Check official site") + '</p>' + (localized(n,"application_instructions") ? '<p><b>How to apply:</b> ' + safe(localized(n,"application_instructions")) + '</p>' : '') + (localized(n,"postal_address") ? '<p><b>Send application to:</b> ' + safe(localized(n,"postal_address")) + '</p>' : '') + '<div class="cc-actions">' + (n.notification_url ? '<a class="btn btn-quiet btn-small" href="' + safe(n.notification_url) + '" target="_blank" rel="noopener">Read Notification / PDF ↗</a>' : '') + (n.application_form_url ? '<a class="btn btn-quiet btn-small" href="' + safe(n.application_form_url) + '" target="_blank" rel="noopener">Download Application Form ↗</a>' : '') + ((n.application_mode === "online" || n.application_mode === "both") && n.apply_url ? '<a class="btn btn-primary btn-small" href="' + safe(n.apply_url) + '" target="_blank" rel="noopener">Apply Online ↗</a>' : n.application_mode === "walk-in" ? '<a class="btn btn-primary btn-small" href="' + safe(n.official_url || n.notification_url || "#") + '" target="_blank" rel="noopener">Walk-in Details ↗</a>' : '') + (n.official_url ? '<a class="btn btn-quiet btn-small" href="' + safe(n.official_url) + '" target="_blank" rel="noopener">Official Website ↗</a>' : '') + '</div></div></article>';
    const uniqueValues = key => [...new Set(notices.map(n => String(n[key] || "").trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b));
    const optionList = values => values.map(v => '<option value="' + safe(v) + '">' + safe(v) + '</option>').join("");
    host.innerHTML = '<div class="cc-panel"><h3>Latest Government & Private Vacancies</h3><p class="cc-muted">Check eligibility and dates in the official notification before applying. Applications are completed on the organisation’s official website; CampusConnect does not collect application fees.</p>' + (newCount ? '<p class="cc-notice-banner" role="status">🔔 ' + newCount + ' new recruitment notice' + (newCount === 1 ? '' : 's') + ' added in the last 7 days.</p>' : '') + '<p class="cc-muted">Always verify the final deadline and application link on the official website.</p><p class="cc-notice-banner" id="recruitmentDeadlineAlert" role="alert" hidden></p><label for="recruitmentMyQualification"><b>Find jobs matching my education</b></label><select id="recruitmentMyQualification" style="width:100%;padding:10px;margin:6px 0 12px"><option value="">Choose your qualification (optional)</option><option value="10th">Class 10th</option><option value="12th">Class 12th</option><option value="diploma">Diploma / Polytechnic</option><option value="bachelor">Bachelor / Graduation / B.Tech</option><option value="computer">Computer Science / IT / MCA</option><option value="postgraduate">Postgraduate / Master’s</option></select><p class="cc-muted" id="recruitmentRecommendation"></p><label for="recruitmentPreferredLocation"><b>My preferred city / location</b></label><input id="recruitmentPreferredLocation" type="text" maxlength="80" placeholder="e.g. Indore, Bhopal, Bengaluru" style="width:100%;padding:10px;margin:6px 0 12px"><p class="cc-muted">Your preferred location is saved only in this browser and used to filter vacancies.</p>' + '<input id="recruitmentSearch" type="search" placeholder="Search vacancies, departments or locations" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:9px;margin:12px 0"><div class="cc-actions"><button class="btn btn-quiet btn-small" data-recruit-filter="all">All (' + notices.length + ')</button><button class="btn btn-quiet btn-small" data-recruit-filter="government">Government</button><button class="btn btn-quiet btn-small" data-recruit-filter="private">Private</button></div><div class="cc-actions" style="margin:10px 0"><select id="recruitmentQualification" aria-label="Filter by qualification"><option value="">All qualifications</option>' + optionList(uniqueValues("qualification")) + '</select><select id="recruitmentLocation" aria-label="Filter by location"><option value="">All locations</option>' + optionList(uniqueValues("location")) + '</select><button class="btn btn-quiet btn-small" id="recruitmentClearFilters" type="button">Clear filters</button></div><p class="cc-muted" id="recruitmentResultCount"></p><div id="recruitmentList">' + (notices.map(card).join("") || msg("No recruitment notices have been published yet. Check again soon.")) + '</div></div>';
    if (soonNotices.length) {
      $("recruitmentDeadlineAlert").hidden = false;
      $("recruitmentDeadlineAlert").textContent = "Deadline alert: " + soonNotices.length + " vacancy/vacancies close within 7 days — " + soonNotices.map(n => n.title + " (" + daysLeft(n.last_date) + " days left)").join(" · ");
    }
    let selectedType = "all";
    const preferredLocationKey = "cc_recruitment_location_" + (currentUser?.id || "guest");
    let preferredLocation = "";
    try { preferredLocation = localStorage.getItem(preferredLocationKey) || ""; } catch (_) {}
    $("recruitmentPreferredLocation").value = preferredLocation;
    const renderFiltered = () => {
      const term = ($("recruitmentSearch")?.value || "").trim().toLowerCase();
      const qualification = $("recruitmentQualification")?.value || "";
      const location = $("recruitmentLocation")?.value || "";
      const myQualification = $("recruitmentMyQualification")?.value || "";
      const preferred = ($("recruitmentPreferredLocation")?.value || "").trim().toLowerCase();
      const filtered = notices.filter(n => (selectedType === "all" || n.job_type === selectedType) &&
        (!qualification || String(n.qualification || "").trim() === qualification) &&
        (!location || String(n.location || "").trim() === location) &&
        (!preferred || String(n.location || "").toLowerCase().includes(preferred)) &&
        (!myQualification || qualificationMatch(n, myQualification)) &&
        [n.title,n.organization,n.location,n.qualification,n.eligibility,n.description,n.title_hi,n.organization_hi,n.location_hi,n.qualification_hi,n.eligibility_hi,n.description_hi].some(v => String(v || "").toLowerCase().includes(term)))
        .sort((a, b) => {
          if (!a.last_date && !b.last_date) return 0;
          if (!a.last_date) return 1;
          if (!b.last_date) return -1;
          return a.last_date.localeCompare(b.last_date);
        });
      $("recruitmentList").innerHTML = filtered.map(card).join("") || msg("No matching active vacancies. Try clearing one or more filters.");
      $("recruitmentResultCount").textContent = "Showing " + filtered.length + " of " + notices.length + " active vacancies";
      $("recruitmentRecommendation").textContent = myQualification ? (filtered.length ? filtered.length + " possible match(es) based on the qualification selected. Confirm every eligibility condition in the official notification." : "No obvious match found for this education level. Try another option; eligibility may vary by post.") : "Select your education level to see possible matches. This is a keyword-based guide, not an eligibility decision.";
    };
    host.querySelectorAll("[data-recruit-filter]").forEach(b => b.addEventListener("click", () => {
      selectedType = b.dataset.recruitFilter;
      renderFiltered();
    }));
    ["recruitmentSearch","recruitmentQualification","recruitmentLocation","recruitmentMyQualification"].forEach(id => $(id)?.addEventListener(id === "recruitmentSearch" ? "input" : "change", renderFiltered));
    $("recruitmentPreferredLocation")?.addEventListener("input", () => {
      preferredLocation = $("recruitmentPreferredLocation").value.trim();
      try { localStorage.setItem(preferredLocationKey, preferredLocation); } catch (_) {}
      renderFiltered();
    });
    $("recruitmentClearFilters")?.addEventListener("click", () => {
      $("recruitmentSearch").value = "";
      $("recruitmentPreferredLocation").value = "";
      try { localStorage.removeItem(preferredLocationKey); } catch (_) {}
      preferredLocation = "";
      $("recruitmentQualification").value = "";
      $("recruitmentLocation").value = "";
      $("recruitmentMyQualification").value = "";
      selectedType = "all";
      renderFiltered();
    });
    renderFiltered();
  }

  async function loadRecruitmentAdmin() {
    const host = $("recruitmentadminContent");
    host.innerHTML = msg("Loading recruitment manager…");
    const { data, error } = await db.from("job_recruitment_notices").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) { host.innerHTML = panel(msg(error.message)); return; }
    const rows = data || [];
    const types = [
      { key: "government", label: "Government", match: n => n.job_type === "government" },
      { key: "private", label: "Private", match: n => n.job_type === "private" },
      { key: "internship", label: "Internship", match: n => n.job_type === "internship" },
      { key: "other", label: "Other", match: n => !["government", "private", "internship"].includes(String(n.job_type || "").toLowerCase()) }
    ];
    const count = key => rows.filter(n => key === "all" ? true : types.find(t => t.key === key).match(n)).length;
    const activeCount = rows.filter(n => n.status === "published").length;
    const draftCount = rows.filter(n => n.status === "draft").length;
    const closedCount = rows.filter(n => n.status === "closed").length;
    const formHtml = panel('<h3 id="ccRecruitFormHeading">Publish recruitment</h3><form id="ccRecruitmentForm" class="cc-form"><input id="ccRecruitId" type="hidden"><select id="ccRecruitType"><option value="government">Government Job</option><option value="private">Private Job</option><option value="internship">Internship</option><option value="other">Other</option></select><input id="ccRecruitTitle" required maxlength="180" placeholder="Job / vacancy title"><input id="ccRecruitTitleHi" maxlength="180" placeholder="नौकरी / रिक्ति का हिंदी शीर्षक (वैकल्पिक)"><input id="ccRecruitOrg" required maxlength="180" placeholder="Department / organisation name"><input id="ccRecruitOrgHi" maxlength="180" placeholder="विभाग / संस्था का हिंदी नाम (वैकल्पिक)"><textarea id="ccRecruitDesc" required maxlength="5000" placeholder="Vacancy details and important information"></textarea><textarea id="ccRecruitDescHi" maxlength="5000" placeholder="रिक्ति का विवरण हिंदी में (वैकल्पिक)"></textarea><input id="ccRecruitEligibility" maxlength="1000" placeholder="Eligibility / age limit"><input id="ccRecruitEligibilityHi" maxlength="1000" placeholder="पात्रता / आयु सीमा हिंदी में"><input id="ccRecruitQualification" maxlength="500" placeholder="Required qualification"><input id="ccRecruitQualificationHi" maxlength="500" placeholder="आवश्यक योग्यता हिंदी में"><input id="ccRecruitSalary" maxlength="200" placeholder="Salary / pay scale"><input id="ccRecruitSalaryHi" maxlength="200" placeholder="वेतनमान हिंदी में"><input id="ccRecruitVacancies" maxlength="100" placeholder="Number of vacancies"><input id="ccRecruitLocation" maxlength="180" placeholder="Job location"><input id="ccRecruitLocationHi" maxlength="180" placeholder="नौकरी का स्थान हिंदी में"><label>Last date to apply</label><input id="ccRecruitLastDate" type="date"><input id="ccRecruitPDF" type="url" placeholder="Official notification PDF URL (optional)"><input id="ccRecruitApply" type="url" placeholder="Official online application URL (required for Online/Both)"><input id="ccRecruitOfficial" type="url" placeholder="Official department / company website"><select id="ccRecruitMode"><option value="online">Online application</option><option value="offline">Offline / postal application</option><option value="both">Online and offline</option><option value="walk-in">Walk-in interview</option></select><input id="ccRecruitFormURL" type="url" placeholder="Official application form PDF URL (optional)"><textarea id="ccRecruitInstructions" maxlength="3000" placeholder="Application instructions / submission steps"></textarea><textarea id="ccRecruitInstructionsHi" maxlength="3000" placeholder="आवेदन के निर्देश हिंदी में"></textarea><textarea id="ccRecruitAddress" maxlength="1000" placeholder="Postal address for offline applications"></textarea><textarea id="ccRecruitAddressHi" maxlength="1000" placeholder="डाक पता हिंदी में"></textarea><select id="ccRecruitStatus"><option value="draft">Save as draft</option><option value="published">Publish to students</option></select><div class="cc-actions"><button class="btn btn-primary" id="ccRecruitSave" type="submit">Publish recruitment</button><button class="btn btn-quiet" id="ccRecruitCancel" type="button">Clear form</button></div></form>');
    const tabs = '<div class="cc-recruit-tabs" role="tablist" aria-label="Recruitment categories"><button type="button" class="active" data-recruit-tab="publish">＋ Publish Recruitment</button>' +
      types.map(t => '<button type="button" data-recruit-tab="' + t.key + '">' + t.label + ' <span>' + count(t.key) + '</span></button>').join("") +
      '</div>';
    const listHtml = types.map(t => {
      const categoryRows = rows.filter(t.match);
      const cards = categoryRows.map(n => '<article class="cc-recruit-admin-card" data-recruit-row data-status="' + safe(n.status) + '" data-type="' + safe(n.job_type) + '" data-search="' + safe([n.title,n.organization,n.location].join(" ")) + '"><div class="cc-recruit-admin-main"><b>' + safe(n.title) + '</b><small>' + safe(n.organization || "Organisation not specified") + ' · ' + safe(String(n.status || "draft").toUpperCase()) + ' · Last date: ' + safe(n.last_date || "Not set") + '</small></div><div class="cc-actions"><button class="btn btn-light btn-small" type="button" data-recruit-edit="' + n.id + '">Edit</button>' +
        (n.status !== "published" ? '<button class="btn btn-primary btn-small" type="button" data-recruit-status="published" data-recruit-id="' + n.id + '">Publish</button>' : '') +
        (n.status !== "draft" ? '<button class="btn btn-light btn-small" type="button" data-recruit-status="draft" data-recruit-id="' + n.id + '">Draft</button>' : '') +
        (n.status !== "closed" ? '<button class="btn btn-light btn-small" type="button" data-recruit-status="closed" data-recruit-id="' + n.id + '">Close</button>' : '') +
        '<button class="btn btn-light btn-small" type="button" data-recruit-history="' + n.id + '">History</button></div></article>').join("");
      return '<section class="cc-recruit-category-panel" data-recruit-panel="' + t.key + '" hidden><div class="cc-recruit-list-head"><h3>' + t.label + ' notices</h3><input type="search" data-recruit-category-search="' + t.key + '" placeholder="Search ' + t.label.toLowerCase() + ' notices"></div><div class="cc-recruit-category-list">' + (cards || msg("No " + t.label.toLowerCase() + " notices yet.")) + '</div></section>';
    }).join("");
    host.innerHTML = '<section class="cc-recruit-summary"><span><b>' + activeCount + '</b> Published</span><span><b>' + draftCount + '</b> Drafts</span><span><b>' + closedCount + '</b> Closed</span></section>' +
      tabs + '<section data-recruit-panel="publish">' + formHtml + '</section>' + listHtml +
      '<section class="cc-recruit-history-panel" id="ccRecruitHistoryPanel" hidden><h3>Notice history</h3><div id="ccRecruitHistory">' + msg("Select History on a notice to view its changes.") + '</div></section>';
    const showTab = key => {
      host.querySelectorAll("[data-recruit-tab]").forEach(b => b.classList.toggle("active", b.dataset.recruitTab === key));
      host.querySelectorAll("[data-recruit-panel]").forEach(p => p.hidden = p.dataset.recruitPanel !== key && !(key !== "publish" && p.dataset.recruitPanel === "history"));
      const history = $("ccRecruitHistoryPanel");
      if (history) history.hidden = true;
    };
    host.querySelectorAll("[data-recruit-tab]").forEach(b => b.addEventListener("click", () => showTab(b.dataset.recruitTab)));
    host.querySelectorAll("[data-recruit-category-search]").forEach(input => input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      const section = input.closest("[data-recruit-panel]");
      section.querySelectorAll("[data-recruit-row]").forEach(row => row.hidden = !!q && !row.dataset.search.toLowerCase().includes(q));
    }));
    $("ccRecruitmentForm").addEventListener("submit", createRecruitmentNotice);
    $("ccRecruitCancel").addEventListener("click", () => { $("ccRecruitmentForm").reset(); $("ccRecruitId").value = ""; $("ccRecruitSave").textContent = "Publish recruitment"; $("ccRecruitFormHeading").textContent = "Publish recruitment"; });
    host.querySelectorAll("[data-recruit-history]").forEach(b => b.addEventListener("click", async () => {
      const history = $("ccRecruitHistoryPanel");
      history.hidden = false;
      await loadRecruitmentHistory(b.dataset.recruitHistory);
      history.scrollIntoView({behavior:"smooth",block:"nearest"});
    }));
    host.querySelectorAll("[data-recruit-edit]").forEach(b => b.addEventListener("click", () => {
      const n = rows.find(x => String(x.id) === b.dataset.recruitEdit);
      if (!n) return;
      showTab("publish");
      $("ccRecruitId").value = n.id; $("ccRecruitType").value = n.job_type;
      $("ccRecruitTitle").value = n.title; $("ccRecruitTitleHi").value = n.title_hi || ""; $("ccRecruitOrg").value = n.organization; $("ccRecruitOrgHi").value = n.organization_hi || "";
      $("ccRecruitDesc").value = n.description; $("ccRecruitDescHi").value = n.description_hi || ""; $("ccRecruitEligibility").value = n.eligibility || ""; $("ccRecruitEligibilityHi").value = n.eligibility_hi || "";
      $("ccRecruitQualification").value = n.qualification || ""; $("ccRecruitQualificationHi").value = n.qualification_hi || ""; $("ccRecruitSalary").value = n.salary || ""; $("ccRecruitSalaryHi").value = n.salary_hi || "";
      $("ccRecruitVacancies").value = n.vacancies || ""; $("ccRecruitLocation").value = n.location || ""; $("ccRecruitLocationHi").value = n.location_hi || "";
      $("ccRecruitLastDate").value = n.last_date || ""; $("ccRecruitPDF").value = n.notification_url || "";
      $("ccRecruitApply").value = n.apply_url || ""; $("ccRecruitOfficial").value = n.official_url || ""; $("ccRecruitMode").value = n.application_mode || "online"; $("ccRecruitFormURL").value = n.application_form_url || ""; $("ccRecruitInstructions").value = n.application_instructions || ""; $("ccRecruitInstructionsHi").value = n.application_instructions_hi || ""; $("ccRecruitAddress").value = n.postal_address || ""; $("ccRecruitAddressHi").value = n.postal_address_hi || "";
      $("ccRecruitStatus").value = n.status; $("ccRecruitSave").textContent = "Update recruitment"; $("ccRecruitFormHeading").textContent = "Edit recruitment";
      $("ccRecruitmentForm").scrollIntoView({behavior:"smooth",block:"start"});
    }));
    showTab("publish");
  }
  async function createRecruitmentNotice(event) {
    event.preventDefault();
    const row = {
      job_type: $("ccRecruitType").value, title: $("ccRecruitTitle").value.trim(),
      organization: $("ccRecruitOrg").value.trim(), organization_hi: $("ccRecruitOrgHi").value.trim() || null, title_hi: $("ccRecruitTitleHi").value.trim() || null, description: $("ccRecruitDesc").value.trim(), description_hi: $("ccRecruitDescHi").value.trim() || null,
      eligibility: $("ccRecruitEligibility").value.trim() || null, eligibility_hi: $("ccRecruitEligibilityHi").value.trim() || null,
      qualification: $("ccRecruitQualification").value.trim() || null, qualification_hi: $("ccRecruitQualificationHi").value.trim() || null,
      salary: $("ccRecruitSalary").value.trim() || null, salary_hi: $("ccRecruitSalaryHi").value.trim() || null,
      vacancies: $("ccRecruitVacancies").value.trim() || null,
      location: $("ccRecruitLocation").value.trim() || null, location_hi: $("ccRecruitLocationHi").value.trim() || null,
      last_date: $("ccRecruitLastDate").value || null,
      notification_url: $("ccRecruitPDF").value.trim() || null,
      apply_url: $("ccRecruitApply").value.trim() || null,
      official_url: $("ccRecruitOfficial").value.trim() || null,
      application_mode: $("ccRecruitMode").value,
      application_form_url: $("ccRecruitFormURL").value.trim() || null,
      application_instructions: $("ccRecruitInstructions").value.trim() || null, application_instructions_hi: $("ccRecruitInstructionsHi").value.trim() || null,
      postal_address: $("ccRecruitAddress").value.trim() || null, postal_address_hi: $("ccRecruitAddressHi").value.trim() || null,
      status: $("ccRecruitStatus").value, created_by: currentUser.id
    };
    for (const id of ["ccRecruitPDF","ccRecruitApply","ccRecruitOfficial","ccRecruitFormURL"]) {
      const value = $(id).value.trim();
      if (id === "ccRecruitApply" && !$("ccRecruitApply").value.trim() && $("ccRecruitMode").value === "offline") continue;
      if (!value && id === "ccRecruitApply" && ["online","both"].includes($("ccRecruitMode").value)) { toast("Official online application URL is required for this application mode.", true); return; }
      if (value) {
        try { if (new URL(value).protocol !== "https:") throw new Error("HTTPS required"); }
        catch { toast("Enter a valid secure HTTPS link for official resources.", true); return; }
      }
    }
    const noticeId = $("ccRecruitId").value;
    let duplicateQuery = db.from("job_recruitment_notices").select("id,title,organization,status").ilike("title", row.title).ilike("organization", row.organization);
    if (noticeId) duplicateQuery = duplicateQuery.neq("id", noticeId);
    const { data: duplicates, error: duplicateError } = await duplicateQuery.limit(5);
    if (duplicateError) { toast("Could not check duplicate notices: " + duplicateError.message, true); return; }
    if (duplicates?.length) {
      const existing = duplicates.map(d => d.title + " (" + d.organization + ", " + d.status + ")").join("\\n");
      if (!confirm("A notice with the same title and organisation already exists:\\n" + existing + "\\n\\nSave this as a separate notice anyway?")) return;
    }
    const result = noticeId
      ? await db.from("job_recruitment_notices").update({...row, created_by: undefined, updated_at: new Date().toISOString()}).eq("id", noticeId)
      : await db.from("job_recruitment_notices").insert(row);
    if (result.error) { toast(result.error.message, true); return; }
    toast(noticeId ? "Recruitment notice updated." : row.status === "published" ? "Recruitment notice published to students." : "Recruitment notice saved as draft.");
    loadRecruitmentAdmin();
  }

  async function loadRecruitmentHistory(noticeId) {
    const host = $("ccRecruitHistory");
    if (!host) return;
    host.innerHTML = msg("Loading notice history…");
    const { data, error } = await db.from("job_recruitment_notice_history").select("action,changed_at,changed_by,old_record,new_record").eq("notice_id", noticeId).order("changed_at", { ascending: false }).limit(30);
    if (error) { host.innerHTML = msg("Could not load history: " + error.message); return; }
    const fields = ["title","organization","status","last_date","application_mode","qualification","location"];
    const rows = (data || []).map(h => {
      const before = h.old_record || {};
      const after = h.new_record || {};
      const changes = h.action === "INSERT" ? fields.filter(k => after[k] != null).map(k => k + ": " + after[k]) :
        h.action === "DELETE" ? ["Notice deleted"] :
        fields.filter(k => String(before[k] ?? "") !== String(after[k] ?? "")).map(k => k + ": " + (before[k] ?? "—") + " → " + (after[k] ?? "—"));
      return '<div class="cc-row"><div><b>' + safe(h.action) + '</b><p>' + safe(new Date(h.changed_at).toLocaleString()) + ' · Admin ID ' + safe(String(h.changed_by || "system").slice(0, 8)) + '</p><p class="cc-muted">' + safe(changes.join(" · ") || "No tracked field changes") + '</p></div></div>';
    });
    host.innerHTML = rows.join("") || msg("No changes have been recorded for this notice yet.");
    host.scrollIntoView({behavior:"smooth",block:"nearest"});
  }

  async function closeExpiredRecruitmentNotices() {
    const today = new Date();
    const todayKey = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
    const { data, error } = await db.from("job_recruitment_notices").select("id,title,last_date").eq("status", "published").not("last_date", "is", null).lt("last_date", todayKey);
    if (error) { toast("Could not check expired notices: " + error.message, true); return; }
    const ids = (data || []).map(n => n.id);
    if (!ids.length) { toast("No expired published notices found."); loadRecruitmentAdmin(); return; }
    if (!confirm("Close " + ids.length + " notice(s) whose recorded last date has passed? Notices without a last date will remain published.")) return;
    const { error: updateError } = await db.from("job_recruitment_notices").update({ status: "closed", updated_at: new Date().toISOString() }).in("id", ids).eq("status", "published");
    if (updateError) { toast("Could not close expired notices: " + updateError.message, true); return; }
    toast(ids.length + " expired recruitment notice(s) closed.");
    loadRecruitmentAdmin();
  }

  async function exportRecruitmentCSV(selectedOnly = false) {
    const selectedIds = selectedOnly ? Array.from(host.querySelectorAll("[data-recruit-select]:checked")).map(el => el.dataset.recruitSelect) : [];
    if (selectedOnly && !selectedIds.length) { toast("Select at least one notice to export.", true); return; }
    const { data, error } = await db.from("job_recruitment_notices").select("id,job_type,title,organization,description,eligibility,qualification,salary,vacancies,location,last_date,application_mode,application_instructions,postal_address,notification_url,application_form_url,apply_url,official_url,status,created_at,updated_at").order("created_at", { ascending: false }).limit(1000);
    if (error) { toast("Could not export recruitment notices: " + error.message, true); return; }
    const exportRows = selectedOnly ? (data || []).filter(row => selectedIds.includes(row.id)) : (data || []);
    const columns = ["job_type","title","organization","description","eligibility","qualification","salary","vacancies","location","last_date","application_mode","application_instructions","postal_address","notification_url","application_form_url","apply_url","official_url","status","created_at","updated_at"];
    const csvCell = (value) => { let cell = String(value ?? ""); if (/^\s*[=+\-@]/.test(cell)) cell = "'" + cell; return '"' + cell.replace(/"/g, '""') + '"'; };
    const csv = "\uFEFF" + [columns.join(","), ...exportRows.map(row => columns.map(key => csvCell(row[key])).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "campusconnect-recruitment-" + (selectedOnly ? "selected-" : "") + "notices-" + new Date().toISOString().slice(0,10) + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast(exportRows.length + " recruitment notice(s) exported.");
  }

  async function bulkUpdateRecruitment(status) {
    if (!["published", "draft", "closed"].includes(status)) return;
    const ids = Array.from(document.querySelectorAll("[data-recruit-select]:checked")).map(el => el.dataset.recruitSelect);
    if (!ids.length) { toast("Select at least one notice first.", true); return; }
    const label = status === "published" ? "publish" : status === "draft" ? "move to draft" : "close";
    if (!confirm(label.charAt(0).toUpperCase() + label.slice(1) + " " + ids.length + " selected notice(s)?")) return;
    const { error } = await db.from("job_recruitment_notices").update({ status, updated_at: new Date().toISOString() }).in("id", ids);
    if (error) { toast("Bulk update failed: " + error.message, true); return; }
    toast(ids.length + " notice(s) updated.");
    loadRecruitmentAdmin();
  }

  async function updateRecruitmentStatus(id, status) {
    if (!["published", "closed", "draft"].includes(status)) return;
    const { error } = await db.from("job_recruitment_notices").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast(error.message, true); return; }
    toast(status === "published" ? "Notice published." : status === "closed" ? "Vacancy marked closed." : "Notice moved back to draft.");
    loadRecruitmentAdmin();
  }

  async function reviewSubmission(submissionId, assignmentId, status) {
    const feedback = prompt(status === "approved" ? "Optional completion feedback:" : "Describe the required revision:") || "";
    if (status === "approved") {
      const { error } = await db.rpc("employer_accept_work_submission", { target_submission_id: submissionId, feedback });
      if (error) { toast(error.message, true); return; }
      toast("Work marked Completed. Certificate issued and both users notified.");
    } else {
      const { error } = await db.rpc("employer_request_work_revision", {
        target_submission_id: submissionId,
        feedback
      });
      if (error) { toast(error.message, true); return; }
      toast("Revision requested. The submission and assignment status were updated together.");
    }
    loadEmployerApplicants();
  }

  async function approveEmployerRole(email) {
    if (!email) return;
    const { error } = await db.rpc("admin_set_user_role", { target_email: email, new_role: "employer" });
    if (error) { toast(error.message, true); return; }
    toast("Employer access approved. The user can now submit business details.");
    loadAdminReview();
  }

  async function reviewEmployer(userId, status) {
    const { data, error } = await db.functions.invoke("employer-auth", { body: { action: "review_employer", user_id: userId, decision: status } });
    if (error) { let message = error.message; try { const body = await error.context?.json(); if (body?.error) message = body.error; } catch {} toast(message, true); return; }
    if (data?.error) { toast(data.error, true); return; }
    toast(data?.message || ("Employer " + status + "."));
    loadAdminReview();
  }

  async function reviewJob(jobId, status) {
    const { error } = await db.from("employment_jobs").update({ status }).eq("id", jobId);
    if (error) { toast(error.message, true); return; }
    toast("Job " + status + ".");
    loadAdminReview();
  }

  $("studentHomeSearchForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const query = $("studentHomeSearch")?.value?.trim() || "";
    if (!query) { toast("Enter a keyword to search."); $("studentHomeSearch")?.focus(); return; }
    const topSearch = $("studentPortalSearch");
    if (topSearch) topSearch.value = query;
    if (typeof goView === "function") goView("studentsearch");
    document.dispatchEvent(new CustomEvent("campusconnect:student-search", {detail:{query}}));
  });
  // Reliable Admin navigation fallback: route protected tabs during capture.
  document.addEventListener("click", event => {
    const button = event.target?.closest?.("[data-cc-view]");
    if (!button || profile?.role !== "admin") return;
    const view = button.dataset.ccView;
    if (!["marketplaceadmin", "recruitmentadmin", "portalresourcesadmin", "certificatesadmin"].includes(view)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (typeof goView === "function") goView(view);
  }, true);

  document.addEventListener("campusconnect:workspace-ready", install);
  document.addEventListener("campusconnect:ensure-workspace-pages", install);
  document.addEventListener("campusconnect:public-ready", () => { installPublicPages(); if(typeof db!=="undefined"&&db&&typeof loadStudentPortalHome==="function") loadStudentPortalHome(); });
  document.addEventListener("campusconnect:ensure-public-pages", () => installPublicPages());
  document.addEventListener("campusconnect:resource-category", event => { selectedResourceCategory = event.detail?.category || "all"; });
  document.addEventListener("click", event => { const filter = event.target.closest("[data-resource-filter]"); if(filter){ selectedResourceCategory = filter.dataset.resourceFilter || "all"; loadPortalResources(selectedResourceCategory); } });
  document.addEventListener("campusconnect:student-search", event => loadStudentPortalSearch(event.detail?.query || ""));
  document.addEventListener("campusconnect:employment-view", (event) => {
    activeView = event.detail?.view || activeView;
    // Admin pages must never remain as empty "Preparing" placeholders. Rebuild
    // the page shell synchronously when the router opens an Admin view.
    if (profile?.role === "admin" && ["marketplaceadmin","recruitmentadmin","portalresourcesadmin","certificatesadmin"].includes(activeView)) {
      const info = views[activeView];
      if (info) page(activeView, info[1], "CampusConnect Admin Control Panel");
      const host = $(activeView + "Content");
      if (host && /Preparing (the|this|your) section|Preparing your workspace/i.test(host.textContent || "")) {
        host.innerHTML = msg("Loading " + info[1] + "…");
      }
    }
    if (views[activeView]?.[1] && $("pageTitle")) $("pageTitle").textContent = views[activeView][1];
    if (activeView === "governmentjobs" || activeView === "privatejobs") loadDedicatedRecruitment(activeView);
    if (activeView === "schemes") loadDedicatedResources("schemes","scheme");
    if (activeView === "education") loadDedicatedResources("education","education");
    if (activeView === "admitcards") loadDedicatedResources("admitcards","admit_card");
    if (activeView === "results") loadDedicatedResources("results","result");
    if (activeView === "forms") loadDedicatedResources("forms","form");
    if (activeView === "certificates") loadDedicatedResources("certificates","certificate");
    if (activeView === "upcoming") loadDedicatedUpcoming();
    if (activeView === "marketplace") loadJobs();
    if (activeView === "recruitment") loadRecruitment();
    if (activeView === "portalresources") loadPortalResources();
    if (activeView === "mywork") loadMyWork();
    if (activeView === "employerhome") loadEmployerProfile();
    if (activeView === "employerjobs") loadEmployerProfile().then(loadEmployerJobs);
    if (activeView === "employerapplicants") loadEmployerApplicants();
    if (activeView === "employercertificates") loadEmployerCertificates();
    if (activeView === "employerseal") loadEmployerSeal();
    if (activeView === "marketplaceadmin") loadAdminReview().catch(error => { const host=$("marketplaceadminContent"); if(host)host.innerHTML=panel(msg("Marketplace Review failed to load: "+(error?.message||error))); console.error("Admin Marketplace Review:",error); });
    if (activeView === "recruitmentadmin") loadRecruitmentAdmin().catch(error => { const host=$("recruitmentadminContent"); if(host)host.innerHTML=panel(msg("Recruitment Manager failed to load: "+(error?.message||error))); console.error("Admin Recruitment Manager:",error); });
    if (activeView === "portalresourcesadmin") loadPortalResourcesAdmin().catch(error => { const host=$("portalresourcesadminContent"); if(host)host.innerHTML=panel(msg("Resource Manager failed to load: "+(error?.message||error))); console.error("Admin Resource Manager:",error); });
    if (activeView === "certificatesadmin") loadAdminCertificates().catch(error => { const host=$("certificatesadminContent"); if(host)host.innerHTML=panel(msg("Certificate Oversight failed to load: "+(error?.message||error))); console.error("Admin Certificate Oversight:",error); });
  });
  function filterEmployerCertificateRows() {
    const query = ($("ccEmployerCertificateSearch")?.value || "").trim().toLowerCase();
    const type = $("ccEmployerCertificateType")?.value || "";
    let visible = 0;
    document.querySelectorAll("[data-certificate-search]").forEach(row => {
      const textMatch = !query || row.dataset.certificateSearch.includes(query);
      const typeMatch = !type || row.querySelector(".cc-muted")?.textContent?.trim().toLowerCase() === type.toLowerCase();
      const match = textMatch && typeMatch;
      row.hidden = !match;
      if (match) visible++;
    });
    const empty = $("ccEmployerCertificateEmpty");
    if (empty) empty.hidden = visible !== 0;
  }
  document.addEventListener("input", (event) => {
    if (event.target.id === "ccEmployerCertificateSearch") filterEmployerCertificateRows();
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "ccEmployerCertificateType") filterEmployerCertificateRows();
    if (event.target.matches("[data-recruit-select]")) updateRecruitSelectionSummary();
  });
  document.addEventListener("submit", (event) => { if (event.target.id === "ccResourceForm") savePortalResource(event); });
  document.addEventListener("change", event => {
    if (event.target.id === "ccResourcePdfFile") {
      const file=event.target.files?.[0], status=$("ccResourcePdfStatus");
      if(status) status.textContent=file ? file.name+" · "+(file.size/1024/1024).toFixed(2)+" MB selected." : "No PDF selected.";
    }
  });
  document.addEventListener("click", event => { if (event.target.closest("[data-cc-admin-refresh]")) { loadAdminReview(); return; } });
  document.addEventListener("click", (event) => {
    if(event.target.closest("#ccDownloadEmployerSeal")){downloadEmployerSeal();return;}
    if(event.target.closest("#ccResetEmployerSeal")){try{localStorage.removeItem(employerSealStorageKey());}catch{}loadEmployerSeal();return;}

    if (event.target.id === "ccRecruitSelectAll") {
      document.querySelectorAll("[data-recruit-row]:not([hidden]) [data-recruit-select]").forEach(el => { el.checked = event.target.checked; });
      updateRecruitSelectionSummary();
    }
    const resourceFilter = event.target.closest("[data-resource-filter]");
    if (resourceFilter) { loadPortalResources(resourceFilter.dataset.resourceFilter); return; }
    const resourceEdit = event.target.closest("[data-resource-edit]");
    if (resourceEdit) { editPortalResource(resourceEdit.dataset.resourceEdit); return; }
    const resourceStatus = event.target.closest("[data-resource-status]");
    if (resourceStatus) { changePortalResourceStatus(resourceStatus.dataset.resourceId,resourceStatus.dataset.resourceStatus); return; }
    const resourceDelete = event.target.closest("[data-resource-delete]");
    if (resourceDelete) { deletePortalResource(resourceDelete.dataset.resourceDelete); return; }
    if (event.target.closest("[data-resource-reset]")) { resetPortalResourceForm(); return; }
    const resourceCategoryCard = event.target.closest("[data-resource-category]");
    if (resourceCategoryCard) { loadPortalResources(resourceCategoryCard.dataset.resourceCategory); }
    const closeExpired = event.target.closest("[data-recruit-close-expired]");
    if (closeExpired) { closeExpiredRecruitmentNotices(); return; }
    const exportRecruit = event.target.closest("[data-recruit-export]");
    if (exportRecruit) { exportRecruitmentCSV(); return; }
    const exportSelectedRecruit = event.target.closest("[data-recruit-export-selected]");
    if (exportSelectedRecruit) { exportRecruitmentCSV(true); return; }
    const bulkRecruit = event.target.closest("[data-recruit-bulk]");
    if (bulkRecruit) { bulkUpdateRecruitment(bulkRecruit.dataset.recruitBulk); return; }
    const recruitStatus = event.target.closest("[data-recruit-status]");
    if (recruitStatus) { updateRecruitmentStatus(recruitStatus.dataset.recruitId, recruitStatus.dataset.recruitStatus); return; }
    const roleApprove = event.target.closest("[data-cc-role-approve]");
    if (roleApprove) { approveEmployerRole(roleApprove.dataset.ccRoleApprove); return; }
    const saveJobButton=event.target.closest("[data-cc-save-job]");
    if(saveJobButton){saveJob(saveJobButton.dataset.ccSaveJob);return;}
    const removeJobButton=event.target.closest("[data-cc-remove-job]");
    if(removeJobButton){removeSavedJob(removeJobButton.dataset.ccRemoveJob);return;}
    const apply = event.target.closest("[data-cc-apply]");
    if (apply) { applyToJob(apply.dataset.ccApply); return; }
    const certificate = event.target.closest("[data-cc-certificate]");
    if (certificate) { openEmploymentCertificate(certificate.dataset.ccCertificate); return; }
    const reissueCertificate = event.target.closest("[data-cc-reissue-certificate]");
    if (reissueCertificate) { reissueEmploymentCertificate(reissueCertificate.dataset.ccReissueCertificate); return; }
    const revokeCertificate = event.target.closest("[data-cc-revoke-certificate]");
    if (revokeCertificate) { revokeEmploymentCertificate(revokeCertificate.dataset.ccRevokeCertificate); return; }
    const refreshCertificate = event.target.closest("[data-cc-refresh-cert]");
    if (refreshCertificate) {
      if (refreshCertificate.dataset.ccRefreshCert === "student") loadMyWork();
      else if (refreshCertificate.dataset.ccRefreshCert === "employer") loadEmployerApplicants();
      return;
    }
    const rate = event.target.closest("[data-cc-rate]");
    if (rate) { submitEmploymentReview(rate.dataset.ccRate, rate.dataset.reviewRole); return; }
    const employerJobStatus = event.target.closest("[data-cc-employer-job-status]");
    if (employerJobStatus) { updateEmployerJobStatus(employerJobStatus.dataset.job, employerJobStatus.dataset.ccEmployerJobStatus); return; }
    const decision = event.target.closest("[data-cc-app-status]");
    if (decision) { decideApplication(decision.dataset.app, decision.dataset.ccAppStatus); return; }
    const interviewSchedule = event.target.closest("[data-cc-interview-schedule]");
    if (interviewSchedule) { scheduleInterview(interviewSchedule.dataset.ccInterviewSchedule); return; }
    const interviewResponse = event.target.closest("[data-cc-interview-response]");
    if (interviewResponse) { respondToInterview(interviewResponse.dataset.interview, interviewResponse.dataset.ccInterviewResponse); return; }
    const submission = event.target.closest("[data-cc-submission-review]");
    if (submission) { reviewSubmission(submission.dataset.submission, submission.dataset.assignment, submission.dataset.ccSubmissionReview); return; }
    const employer = event.target.closest("[data-cc-employer-review]");
    if (employer) { reviewEmployer(employer.dataset.user, employer.dataset.ccEmployerReview); return; }
    const job = event.target.closest("[data-cc-job-review]");
    if (job) { reviewJob(job.dataset.job, job.dataset.ccJobReview); return; }
  });
  document.addEventListener("submit", event => {
    const form = event.target?.closest?.("[data-cc-work-form]");
    if (!form) return;
    event.preventDefault();
    submitWork(form.dataset.ccWorkForm, form);
  });
  // Direct entry point for the authentication router.
  window.CampusConnectOpenEmployerDashboard = async function () {
    if (profile?.role !== "employer" || !currentUser?.id) throw new Error("Employer account details are not ready.");
    install();
    const host = $("employerhomeContent");
    if (!host) throw new Error("Employer dashboard container could not be created.");
    host.innerHTML = panel("<h3>Opening your business dashboard…</h3>" + msg("Loading verified business details and account activity."));
    await loadEmployerProfile();
    await loadEmployerStats();
    return true;
  };

})();
