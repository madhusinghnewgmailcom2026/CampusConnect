/* CampusConnect job detail view: open full job information when a listing is selected. */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => typeof window.esc === "function" ? window.esc(v ?? "") : String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const url = (v) => { try { const u = new URL(String(v || "")); return ["https:","http:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } };
  const money = (v) => v == null || v === "" ? "Not specified" : "₹" + Number(v).toLocaleString("en-IN");
  let lastFocus = null;
  function ensureDialog() {
    if ($("ccJobDetailDialog")) return;
    const d = document.createElement("dialog");
    d.id = "ccJobDetailDialog";
    d.className = "cc-job-detail-dialog";
    d.innerHTML = '<div class="cc-job-detail-shell"><button type="button" class="cc-job-detail-close" aria-label="Close job details">← Back to jobs</button><div id="ccJobDetailBody"></div></div>';
    document.body.appendChild(d);
    d.querySelector(".cc-job-detail-close").addEventListener("click", () => d.close());
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => { if (lastFocus?.isConnected) lastFocus.focus(); });
  }
  function section(label, value) {
    if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "";
    const val = Array.isArray(value) ? value.join(", ") : String(value);
    return '<section class="cc-job-detail-section"><h3>' + esc(label) + '</h3><p>' + esc(val).replace(/\n/g,"<br>") + '</p></section>';
  }
  function actions(row, recruitment) {
    const links = recruitment
      ? [["Official Notification",row.notification_url],["Application Form",row.application_form_url],["Apply Online",row.apply_url],["Official Website",row.official_url]]
      : [["Employer / Application Link",row.application_url],["Job Website",row.official_url]];
    return '<div class="cc-job-detail-actions">' + links.filter(x=>url(x[1])).map(x=>'<a class="btn btn-primary btn-small" target="_blank" rel="noopener noreferrer" href="' + esc(url(x[1])) + '">' + esc(x[0]) + ' ↗</a>').join("") + '</div>';
  }
  function renderRecruitment(n) {
    const title=n.title||"Job opportunity";
    $("ccJobDetailBody").innerHTML = '<div class="cc-job-detail-kicker">' + esc(n.job_type==="government"?"GOVERNMENT JOB":"PRIVATE JOB") + '</div><h1>' + esc(title) + '</h1><p class="cc-job-detail-org">' + esc(n.organization||"Organisation not specified") + '</p><div class="cc-job-detail-facts">' +
      [['Location',n.location],['Qualification',n.qualification],['Salary',n.salary],['Vacancies',n.vacancies],['Last date',n.last_date],['Application mode',n.application_mode]].filter(x=>x[1]).map(x=>'<div><small>'+esc(x[0])+'</small><b>'+esc(x[1])+'</b></div>').join("") + '</div>' +
      section("Job Description",n.description)+section("Eligibility Criteria",n.eligibility)+section("How to Apply",n.application_instructions)+section("Postal Address",n.postal_address)+actions(n,true);
  }
  function renderEmployment(j, employer) {
    $("ccJobDetailBody").innerHTML = '<div class="cc-job-detail-kicker">CAMPUSCONNECT OPPORTUNITY</div><h1>' + esc(j.title||"Job opportunity") + '</h1><p class="cc-job-detail-org">' + esc(employer?.business_name||j.category||"Employer") + '</p><div class="cc-job-detail-facts">' +
      [['Category',j.category],['Work type',j.job_type],['Work mode',j.work_mode],['Location',[j.city,j.state].filter(Boolean).join(", ")],['Compensation',money(j.compensation_amount)+(j.compensation_type?" · "+j.compensation_type:"")],['Hours per week',j.hours_per_week],['Application deadline',j.application_deadline]].filter(x=>x[1]).map(x=>'<div><small>'+esc(x[0])+'</small><b>'+esc(x[1])+'</b></div>').join("") + '</div>' +
      section("About this opportunity",j.description)+section("Required skills",j.skills_required)+section("Responsibilities",j.responsibilities)+section("Requirements",j.requirements)+section("Additional information",j.additional_information) +
      '<div class="cc-job-detail-actions"><span class="cc-muted">Sign in as a student to apply for this opportunity.</span></div>';
  }
  async function openRecruitmentById(id, focus) {
    if (!id || !window.db) return;
    ensureDialog(); lastFocus=focus;
    $("ccJobDetailBody").innerHTML='<p class="cc-job-detail-loading">Loading complete job details…</p>';
    $("ccJobDetailDialog").showModal();
    const {data,error}=await db.from("job_recruitment_notices").select("*").eq("id",id).eq("status","published").maybeSingle();
    if(error||!data){$("ccJobDetailBody").innerHTML='<h2>Job details unavailable</h2><p>This notice may have been updated or unpublished. Refresh the list and try again.</p>';return;}
    renderRecruitment(data);
  }
  async function openByTitle(title, focus) {
    if (!title || !window.db) return;
    ensureDialog(); lastFocus=focus;
    $("ccJobDetailBody").innerHTML='<p class="cc-job-detail-loading">Loading complete job details…</p>';
    $("ccJobDetailDialog").showModal();
    const context = focus?.closest("[id*=governmentjobs i],[id*=privatejobs i],[id*=recruitment i],[id*=marketplace i]");
    const contextId = context?.id || "";
    const isEmployerListing = /marketplace/i.test(contextId);
    let recruitQuery = db.from("job_recruitment_notices").select("*").eq("title",title).eq("status","published");
    if (/governmentjobs/i.test(contextId)) recruitQuery = recruitQuery.eq("job_type","government");
    if (/privatejobs/i.test(contextId)) recruitQuery = recruitQuery.eq("job_type","private");
    const [recruit, jobs] = await Promise.all([
      recruitQuery.limit(1),
      db.from("employment_jobs").select("*").eq("title",title).eq("status","published").limit(1)
    ]);
    if (isEmployerListing && jobs.data?.[0]) {
      const employer = jobs.data[0].employer_id ? await db.from("employer_profiles").select("business_name").eq("user_id",jobs.data[0].employer_id).maybeSingle() : {data:null};
      renderEmployment(jobs.data[0],employer.data);
    } else if (recruit.data?.[0]) renderRecruitment(recruit.data[0]);
    else if (jobs.data?.[0]) {
      const employer = jobs.data[0].employer_id ? await db.from("employer_profiles").select("business_name").eq("user_id",jobs.data[0].employer_id).maybeSingle() : {data:null};
      renderEmployment(jobs.data[0],employer.data);
    } else {
      $("ccJobDetailBody").innerHTML='<h2>Job details unavailable</h2><p>This listing may have been updated or removed. Please refresh the jobs list and try again.</p>';
    }
  }
  function makeListingsAccessible(root) {
    root.querySelectorAll?.("[data-job-listing],.cc-portal-detail-card,.cc-row,.cc-portal-item,.cc-saved-row,.cc-job-card,.job-card,.opportunity-card").forEach(card => {
      if (card.dataset.jobListing !== undefined || card.closest("[id*=job i],[id*=recruit i],[id*=marketplace i],[id*=opportunit i],[id*=saved i],#ccPortalJobs,#ccPortalLatestJobs,#ccPortalStudentWork,#studentsearchContent")) {
        if (!card.hasAttribute("tabindex")) card.tabIndex = 0;
        card.setAttribute("role","button");
        card.style.cursor = "pointer";
      }
    });
  }
  makeListingsAccessible(document);
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === 1) makeListingsAccessible(node);
  }))).observe(document.documentElement,{childList:true,subtree:true});
  document.addEventListener("click", e => {
    const clickedLink=e.target.closest("a");
    if (clickedLink && !clickedLink.classList.contains("cc-portal-item-link")) return;
    const card=e.target.closest("[data-job-listing],.cc-portal-detail-card,.cc-row,.cc-portal-item,.cc-saved-row,.cc-job-card,.job-card,.opportunity-card");
    const control=e.target.closest("button,input,select,textarea,summary");
    if (control && !(control.matches("button.cc-portal-item-link") && card?.dataset.jobListing !== undefined)) return;
    if (!card) return;
    const heading=card.querySelector("h2,h3,b");
    if (!heading) return;
    const title=heading.textContent.trim();
    if (!title || /^(government job|private job|student opportunity)$/i.test(title)) return;
    if (card.dataset.jobListing !== undefined || card.closest("[id*=job i],[id*=recruit i],[id*=marketplace i],[id*=opportunit i],[id*=saved i],#ccPortalJobs,#ccPortalLatestJobs,#ccPortalStudentWork,#studentsearchContent")) {
      e.preventDefault(); if(card.dataset.recruitmentId)openRecruitmentById(card.dataset.recruitmentId,card); else openByTitle(title,card);
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key==="Enter" && e.target.matches("[data-job-listing],.cc-portal-detail-card,.cc-row,.cc-portal-item,.cc-saved-row,.cc-job-card,.job-card,.opportunity-card")) e.target.click();
  });
})();