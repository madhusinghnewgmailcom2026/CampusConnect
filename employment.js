/* CampusConnect Employment Marketplace UI. Requires employment_marketplace_v1.sql. */
(function () {
  const $ = (id) => document.getElementById(id);
  const views = {
    marketplace: ["student", "Find Work"],
    mywork: ["student", "My Work"],
    employerhome: ["employer", "Business Profile"],
    employerjobs: ["employer", "Post & Manage Jobs"],
    employerapplicants: ["employer", "Applicants & Work"],
    marketplaceadmin: ["admin", "Marketplace Review"]
  };
  let activeView = "marketplace";
  let employerProfile = null;

  const safe = (value) => typeof esc === "function" ? esc(value ?? "") : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = (value) => "₹" + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const page = (id, title, subtitle) => {
    if ($(id + "Page")) return;
    const el = document.createElement("section");
    el.id = id + "Page";
    el.className = "page hidden";
    el.innerHTML = '<div class="toolbar"><div><h3>' + title + '</h3><p class="muted">' + subtitle + '</p></div></div><div id="' + id + 'Content"></div>';
    document.querySelector(".content")?.appendChild(el);
  };
  const nav = (id, label) => {
    if (document.querySelector('[data-cc-view="' + id + '"]')) return;
    const el = document.createElement("button");
    el.className = "nav-item";
    el.dataset.ccView = id;
    el.innerHTML = '<span>▸</span> ' + label;
    document.querySelector(".sidebar nav")?.appendChild(el);
  };
  const panel = (html) => '<div class="cc-panel">' + html + '</div>';
  const msg = (text) => '<p class="cc-muted">' + safe(text) + '</p>';

  function install() {
    if (typeof db === "undefined" || !profile) return;
    Object.entries(views).forEach(([id, info]) => {
      if (info[0] === profile.role) {
        nav(id, info[1]);
        page(id, info[1], "CampusConnect Student Employment Marketplace");
      }
    });
    if (profile.role === "student" || profile.role === "employer" || profile.role === "admin") {
      document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
      $("overviewPage")?.classList.remove("hidden");
    }
    if (profile.role === "employer") {
      $("overviewPage")?.classList.add("hidden");
      $("employerhomePage")?.classList.remove("hidden");
      activeView = "employerhome";
      loadEmployerProfile();
    } else if (profile.role === "admin") {
      activeView = "overview";
      loadAdminReview();
    } else if (profile.role === "student" && profile.requested_role === "employer") {
      // Employer access is not granted until an Admin approves the request.
      const host = $("overviewPage");
      if (host && !$("employerRequestNotice")) {
        const notice = document.createElement("div");
        notice.id = "employerRequestNotice";
        notice.className = "cc-panel";
        notice.innerHTML = "<h3>Employer account request pending</h3><p class='cc-muted'>Your account remains a Student account until an administrator approves your Employer request.</p>";
        host.appendChild(notice);
      }
    }
  }

  async function loadJobs() {
    const host = $("marketplaceContent");
    if (!host) return;
    host.innerHTML = msg("Loading available work…");
    const { data, error } = await db.from("employment_jobs").select("*").eq("status", "published").order("created_at", { ascending: false }).limit(100);
    if (error) { host.innerHTML = panel("<h3>Employment database setup required</h3>" + msg(error.message + " Run the reviewed employment marketplace migration first.")); return; }
    const jobs = data || [];
    host.innerHTML = panel('<h3>Available work</h3><p class="cc-muted">No student registration fee. Compensation shown is the employer-proposed amount.</p>' +
      (jobs.length ? jobs.map(j => '<article class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + safe(j.category) + ' · ' + safe(j.job_type) + ' · ' + safe(j.work_mode) + '</p><p>' + money(j.compensation_amount) + ' · ' + safe(j.compensation_type) + (j.hours_per_week ? ' · ' + j.hours_per_week + ' hrs/week' : '') + '</p><p>' + safe(j.description) + '</p></div><button class="btn btn-primary btn-small" data-cc-apply="' + j.id + '">Apply</button></article>').join("") : msg("No published jobs yet. Check again soon.")) +
      '<p class="cc-muted">Confirm the work scope, deadlines and payment terms with the employer before accepting an assignment.</p></div>');
  }

  async function applyToJob(jobId) {
    const cover_note = prompt("Briefly describe why you are suitable for this work (optional):") || "";
    const { error } = await db.from("employment_applications").insert({ job_id: jobId, student_id: currentUser.id, cover_note });
    if (error) { toast(error.message, true); return; }
    toast("Application submitted.");
    loadJobs();
  }

  async function loadMyWork() {
    const host = $("myworkContent");
    host.innerHTML = msg("Loading your work history…");
    const [{ data: apps, error: appError }, { data: assignments, error: assignError }, { data: certificates, error: certError }, { data: reviews, error: reviewError }] = await Promise.all([
      db.from("employment_applications").select("id,status,created_at,employment_jobs(title,compensation_amount,compensation_type)").eq("student_id", currentUser.id).order("created_at", { ascending: false }),
      db.from("employment_assignments").select("*,employment_jobs(title)").eq("student_id", currentUser.id).order("created_at", { ascending: false }),
      db.from("employment_certificates").select("*").eq("student_id", currentUser.id).order("completed_at", { ascending: false }),
      db.from("employment_reviews").select("assignment_id,reviewer_id").eq("reviewer_id", currentUser.id)
    ]);
    if (appError || assignError || certError || reviewError) { host.innerHTML = panel(msg((appError || assignError || certError || reviewError).message)); return; }
    const done = (assignments || []).filter(a => a.status === "completed");
    const certificateByAssignment = Object.fromEntries((certificates || []).map(c => [c.assignment_id, c]));
    const reviewed = new Set((reviews || []).map(r => r.assignment_id));
    const workRows = (assignments || []).map(a => {
      const title = a.employment_jobs?.title || "Work assignment";
      if (a.status === "completed") {
        const cert = certificateByAssignment[a.id];
        return '<div class="cc-row"><div><b>' + safe(title) + '</b><p>Status: <strong>Completed</strong></p><p>' + (cert ? 'Certificate ID: ' + safe(cert.certificate_code) : 'Certificate is being prepared.') + '</p><div class="cc-actions">' +
          (cert ? '<button class="btn btn-primary btn-small" data-cc-certificate="' + cert.id + '">View / Print Certificate</button>' : '') +
          (!reviewed.has(a.id) ? '<button class="btn btn-quiet btn-small" data-cc-rate="' + a.id + '" data-review-role="student">Rate Employer</button>' : '<span class="cc-muted">Feedback submitted</span>') +
          '</div></div></div>';
      }
      return '<div class="cc-row"><div><b>' + safe(title) + '</b><p>' + money(a.agreed_amount) + ' · ' + safe(a.status) + '</p>' +
        (a.status === "in_progress" || a.status === "revision_requested" ? '<button class="btn btn-primary btn-small" data-cc-submit-work="' + a.id + '">Submit work</button>' : '<span class="cc-muted">Awaiting employer review</span>') + '</div></div>';
    }).join("");
    host.innerHTML = panel('<h3>My Applications</h3>' + ((apps || []).map(a => '<div class="cc-row"><div><b>' + safe(a.employment_jobs?.title || "Job") + '</b><p>Status: ' + safe(a.status) + ' · ' + money(a.employment_jobs?.compensation_amount) + '</p></div></div>').join("") || msg("You have not applied to any jobs yet."))) +
      panel('<h3>My Work & Experience</h3>' + (workRows || msg("No work has been assigned to you yet.")) + '<p class="cc-muted">Completed work is saved in your experience history. Keep your certificate ID for your resume.</p>');
  }

  async function openCertificate(id) {
    const { data: cert, error } = await db.from("employment_certificates").select("*").eq("id", id).single();
    if (error || !cert) { toast(error?.message || "Certificate not found.", true); return; }
    const w = window.open("", "_blank");
    if (!w) { toast("Allow pop-ups to view your certificate.", true); return; }
    const esc = value => safe(value);
    w.document.write('<!doctype html><html><head><title>Work Completion Certificate</title><style>body{font-family:Georgia,serif;background:#f5f5f5;padding:32px;color:#182536}.certificate{max-width:850px;margin:30px auto;background:white;border:10px double #24476b;padding:55px;text-align:center}.muted{color:#596779}.id{font-family:monospace;font-size:14px;margin-top:30px}h1{letter-spacing:3px;color:#24476b}h2{font-size:30px;margin:28px}</style></head><body><main class="certificate"><p class="muted">CAMPUSCONNECT · STUDENT EMPLOYMENT</p><h1>WORK COMPLETION CERTIFICATE</h1><p>This certificate is proudly presented to</p><h2>' + esc(cert.student_name) + '</h2><p>for successfully completing the work assignment</p><h2>' + esc(cert.work_title) + '</h2><p>provided by <b>' + esc(cert.employer_name) + '</b></p><p>Completion Date: ' + new Date(cert.completed_at).toLocaleDateString() + '</p><p class="id">Certificate ID: ' + esc(cert.certificate_code) + '</p><p class="muted">Digitally issued by CampusConnect</p><button onclick="window.print()">Print / Save as PDF</button></main></body></html>');
    w.document.close();
  }

  async function submitWorkReview(assignmentId, reviewerRole) {
    const ratingText = prompt("Give a rating from 1 to 5:");
    if (ratingText === null) return;
    const rating = Number(ratingText);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { toast("Rating must be a whole number from 1 to 5.", true); return; }
    const feedback = prompt("Optional feedback (maximum 1000 characters):") || "";
    const { data: assignment, error } = await db.from("employment_assignments").select("student_id,employer_id,status").eq("id", assignmentId).single();
    if (error || !assignment) { toast(error?.message || "Work record not found.", true); return; }
    if (assignment.status !== "completed") { toast("Feedback is available after work completion.", true); return; }
    const revieweeId = reviewerRole === "student" ? assignment.employer_id : assignment.student_id;
    const result = await db.from("employment_reviews").insert({ assignment_id: assignmentId, reviewer_id: currentUser.id, reviewee_id: revieweeId, reviewer_role: reviewerRole, rating, feedback: feedback.trim() || null });
    if (result.error) { toast(result.error.message, true); return; }
    toast("Rating and feedback submitted.");
    if (reviewerRole === "student") loadMyWork(); else loadEmployerApplicants();
  }

  async function submitWork(id) {
    const message = prompt("Describe the completed work. Do not include passwords or sensitive information:");
    if (!message || !message.trim()) return;
    const { error } = await db.from("employment_submissions").insert({ assignment_id: id, student_id: currentUser.id, message: message.trim() });
    if (error) { toast(error.message, true); return; }
    toast("Work submitted for employer review.");
    loadMyWork();
  }

  async function loadEmployerProfile() {
    const host = $("employerhomeContent");
    host.innerHTML = msg("Loading business profile…");
    const { data, error } = await db.from("employer_profiles").select("*").eq("user_id", currentUser.id).maybeSingle();
    if (error) { host.innerHTML = panel("<h3>Employment database setup required</h3>" + msg(error.message)); return; }
    employerProfile = data;
    if (!data) {
      host.innerHTML = panel('<h3>Create your business profile</h3><p class="cc-muted">Employer access is available only after Admin approval. Business details are reviewed before jobs can be posted.</p><form id="ccEmployerProfileForm" class="cc-form"><input id="ccBusinessName" required maxlength="160" placeholder="Business / organisation name"><input id="ccBusinessType" maxlength="100" placeholder="Business type"><input id="ccContactName" maxlength="100" placeholder="Contact person"><input id="ccContactPhone" maxlength="30" placeholder="Contact phone"><input id="ccBusinessWebsite" type="url" placeholder="Website (optional)"><input id="ccBusinessCity" maxlength="100" value="Bhopal" placeholder="City"><textarea id="ccBusinessDescription" maxlength="2000" placeholder="Brief business description"></textarea><button class="btn btn-primary">Submit for verification</button></form>');
      $("ccEmployerProfileForm").addEventListener("submit", createEmployerProfile);
    } else if (data.verification_status !== "verified") {
      host.innerHTML = panel('<h3>' + safe(data.business_name) + '</h3><p>Verification status: <b>' + safe(data.verification_status) + '</b></p>' + msg("You can publish jobs after CampusConnect verifies your business profile."));
    } else {
      host.innerHTML = panel('<h3>' + safe(data.business_name) + '</h3><p>Verified Employer · ' + safe(data.city) + '</p><p class="cc-muted">You can now post paid tasks, part-time work and internships. The student compensation is separate from the CampusConnect employer fee.</p>');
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
      city: $("ccBusinessCity").value.trim() || "Bhopal",
      description: $("ccBusinessDescription").value.trim() || null,
      verification_status: "pending"
    };
    const { error } = await db.from("employer_profiles").insert(row);
    if (error) { toast(error.message, true); return; }
    toast("Business profile submitted for verification.");
    loadEmployerProfile();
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
    host.innerHTML = panel('<h3>Post a new opportunity</h3><form id="ccJobForm" class="cc-form"><input id="ccJobTitle" required minlength="5" maxlength="140" placeholder="Job title"><textarea id="ccJobDescription" required minlength="20" maxlength="8000" placeholder="Describe tasks, deliverables and expectations"></textarea><input id="ccJobCategory" required maxlength="100" placeholder="Category (e.g. Data Entry, Design)"><select id="ccJobType"><option value="project">Project / Gig</option><option value="part_time">Part-time</option><option value="internship">Internship</option><option value="remote_task">Remote task</option></select><select id="ccJobMode"><option value="remote">Remote</option><option value="onsite">On-site</option><option value="hybrid">Hybrid</option></select><input id="ccJobCity" maxlength="100" placeholder="City / location"><input id="ccJobHours" type="number" min="1" max="40" placeholder="Hours per week (optional)"><input id="ccJobAmount" type="number" min="1" step="0.01" required placeholder="Student compensation (INR)"><select id="ccJobCompType"><option value="fixed">Fixed project amount</option><option value="hourly">Hourly</option><option value="monthly">Monthly</option></select><input id="ccJobDeadline" type="date"><button class="btn btn-primary">Submit job for review</button></form>') +
      '<h3>Your job listings</h3>' + ((data || []).map(j => '<div class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + money(j.compensation_amount) + ' · ' + safe(j.status) + '</p></div></div>').join("") || msg("You have not posted any jobs yet.")));
    $("ccJobForm").addEventListener("submit", createJob);
  }

  async function createJob(event) {
    event.preventDefault();
    const row = {
      employer_id: currentUser.id,
      title: $("ccJobTitle").value.trim(),
      description: $("ccJobDescription").value.trim(),
      category: $("ccJobCategory").value.trim(),
      job_type: $("ccJobType").value,
      work_mode: $("ccJobMode").value,
      city: $("ccJobCity").value.trim() || null,
      hours_per_week: $("ccJobHours").value ? Number($("ccJobHours").value) : null,
      compensation_amount: Number($("ccJobAmount").value),
      compensation_type: $("ccJobCompType").value,
      application_deadline: $("ccJobDeadline").value || null,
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
    if (assignmentIds.length) {
      const result = await db.from("employment_submissions").select("*").in("assignment_id", assignmentIds).order("submitted_at", { ascending: false });
      if (result.error) { host.innerHTML = panel(msg(result.error.message)); return; }
      submissions = result.data || [];
    }
    const [{ data: certificates, error: certError }, { data: reviews, error: reviewError }, { data: people, error: peopleError }] = await Promise.all([
      db.from("employment_certificates").select("*").eq("employer_id", currentUser.id),
      db.from("employment_reviews").select("assignment_id,reviewer_id").eq("reviewer_id", currentUser.id),
      db.from("profiles").select("id,full_name").in("id", (assignments || []).map(a => a.student_id))
    ]);
    if (certError || reviewError || peopleError) { host.innerHTML = panel(msg((certError || reviewError || peopleError).message)); return; }
    const certMap = Object.fromEntries((certificates || []).map(x => [x.assignment_id, x]));
    const reviewed = new Set((reviews || []).map(x => x.assignment_id));
    const nameMap = Object.fromEntries((people || []).map(x => [x.id, x.full_name]));
    const completedRows = (assignments || []).filter(a => a.status === "completed").map(a => {
      const cert = certMap[a.id];
      return '<div class="cc-row"><div><b>' + safe(jobs.find(j => j.id === a.job_id)?.title || "Completed work") + '</b><p>Student: ' + safe(nameMap[a.student_id] || a.student_id.slice(0,8)) + ' · Completed</p><p>' + (cert ? 'Certificate ID: ' + safe(cert.certificate_code) : 'Certificate pending') + '</p><div class="cc-actions">' +
        (!reviewed.has(a.id) ? '<button class="btn btn-quiet btn-small" data-cc-rate="' + a.id + '" data-review-role="employer">Rate Student</button>' : '<span class="cc-muted">Feedback submitted</span>') + '</div></div></div>';
    }).join("");
    host.innerHTML = panel('<h3>Applications</h3>' + ((apps || []).map(a => {
      const job = jobs.find(j => j.id === a.job_id);
      return '<div class="cc-row"><div><b>' + safe(job?.title || "Job") + '</b><p>Student: ' + safe(a.student_id.slice(0, 8)) + ' · ' + safe(a.status) + '</p><p>' + safe(a.cover_note || "No cover note") + '</p></div><div class="cc-actions"><button class="btn btn-quiet btn-small" data-cc-app-status="shortlisted" data-app="' + a.id + '">Shortlist</button><button class="btn btn-primary btn-small" data-cc-app-status="accepted" data-app="' + a.id + '">Accept</button><button class="btn btn-quiet btn-small" data-cc-app-status="declined" data-app="' + a.id + '">Decline</button></div></div>';
    }).join("") || msg("No applications yet."))) +
      panel('<h3>Work submitted for review</h3>' + (submissions.filter(s => s.status === "submitted" || s.status === "revision_requested").map(sub => '<div class="cc-row"><div><b>Submission ' + safe(sub.id.slice(0, 8)) + '</b><p>Student: ' + safe(sub.student_id.slice(0, 8)) + ' · ' + safe(sub.status) + '</p><p>' + safe(sub.message || "") + '</p><p>' + safe(sub.employer_feedback || "") + '</p><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-submission-review="approved" data-submission="' + sub.id + '" data-assignment="' + sub.assignment_id + '">Accept & Complete</button><button class="btn btn-quiet btn-small" data-cc-submission-review="revision_requested" data-submission="' + sub.id + '" data-assignment="' + sub.assignment_id + '">Request revision</button></div></div></div>').join("") || msg("No work awaiting review."))) +
      panel('<h3>Completed Work History</h3>' + (completedRows || msg("No completed assignments yet.")));
  }

  async function decideApplication(appId, status) {
    const { data: app, error } = await db.from("employment_applications").select("*").eq("id", appId).single();
    if (error) { toast(error.message, true); return; }
    const { data: job, error: jobError } = await db.from("employment_jobs").select("*").eq("id", app.job_id).single();
    if (jobError) { toast(jobError.message, true); return; }
    const update = await db.from("employment_applications").update({ status }).eq("id", appId);
    if (update.error) { toast(update.error.message, true); return; }
    if (status === "accepted") {
      const { error: assignmentError } = await db.from("employment_assignments").insert({
        job_id: job.id, application_id: app.id, student_id: app.student_id,
        employer_id: currentUser.id, agreed_amount: job.compensation_amount
      });
      if (assignmentError) { toast("Application accepted, but assignment creation failed: " + assignmentError.message, true); return; }
    }
    toast("Application updated.");
    loadEmployerApplicants();
  }

  async function loadAdminReview() {
    const host = $("marketplaceadminContent");
    host.innerHTML = msg("Loading pending employer and job reviews…");
    const [{ data: employers, error: employerError }, { data: jobs, error: jobError }, { data: invoices, error: invoiceError }] = await Promise.all([
      db.from("employer_profiles").select("*").eq("verification_status", "pending"),
      db.from("employment_jobs").select("*").eq("status", "pending_review"),
      db.from("employer_invoices").select("*").order("issued_at", { ascending: false }).limit(100)
    ]);
    if (employerError || jobError || invoiceError) { host.innerHTML = panel(msg((employerError || jobError || invoiceError).message)); return; }
    host.innerHTML = panel('<h3>Employer verification</h3>' + ((employers || []).map(e => '<div class="cc-row"><div><b>' + safe(e.business_name) + '</b><p>' + safe(e.business_type) + ' · ' + safe(e.city) + ' · ' + safe(e.contact_phone) + '</p></div><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-employer-review="verified" data-user="' + e.user_id + '">Verify</button><button class="btn btn-quiet btn-small" data-cc-employer-review="rejected" data-user="' + e.user_id + '">Reject</button></div></div>').join("") || msg("No pending employer profiles."))) +
      panel('<h3>Jobs awaiting moderation</h3>' + ((jobs || []).map(j => '<div class="cc-row"><div><b>' + safe(j.title) + '</b><p>' + safe(j.category) + ' · ' + money(j.compensation_amount) + '</p><p>' + safe(j.description) + '</p></div><div class="cc-actions"><button class="btn btn-primary btn-small" data-cc-job-review="published" data-job="' + j.id + '">Publish</button><button class="btn btn-quiet btn-small" data-cc-job-review="rejected" data-job="' + j.id + '">Reject</button></div></div>').join("") || msg("No jobs awaiting review."))) +
      panel('<h3>Employer invoices</h3>' + ((invoices || []).map(i => '<div class="cc-row"><div><b>' + money(i.fee_amount) + '</b><p>' + safe(i.status) + ' · Employer ' + safe(i.employer_id.slice(0, 8)) + '</p></div></div>').join("") || msg("No invoices yet. Invoice creation and reconciliation will be added in the next finance stage.")));
  }

  async function reviewSubmission(submissionId, assignmentId, status) {
    const feedback = prompt(status === "approved" ? "Optional completion feedback:" : "Describe the required revision:") || "";
    if (status === "approved") {
      const { error } = await db.rpc("employer_accept_work_submission", { target_submission_id: submissionId, feedback });
      if (error) { toast(error.message, true); return; }
      toast("Work marked Completed. Certificate issued and both users notified.");
    } else {
      const { error } = await db.from("employment_submissions").update({ status, employer_feedback: feedback }).eq("id", submissionId);
      if (error) { toast(error.message, true); return; }
      const assignmentUpdate = await db.from("employment_assignments").update({ status: "revision_requested" }).eq("id", assignmentId);
      if (assignmentUpdate.error) { toast(assignmentUpdate.error.message, true); return; }
      toast("Revision requested.");
    }
    loadEmployerApplicants();
  }

  async function reviewEmployer(userId, status) {
    const patch = { verification_status: status, verified_at: status === "verified" ? new Date().toISOString() : null };
    const { error } = await db.from("employer_profiles").update(patch).eq("user_id", userId);
    if (error) { toast(error.message, true); return; }
    toast("Employer profile " + status + ".");
    loadAdminReview();
  }

  async function reviewJob(jobId, status) {
    const { error } = await db.from("employment_jobs").update({ status }).eq("id", jobId);
    if (error) { toast(error.message, true); return; }
    toast("Job " + status + ".");
    loadAdminReview();
  }

  document.addEventListener("campusconnect:workspace-ready", install);
  document.addEventListener("campusconnect:employment-view", (event) => {
    activeView = event.detail?.view || activeView;
    if (activeView === "marketplace") loadJobs();
    if (activeView === "mywork") loadMyWork();
    if (activeView === "employerhome") loadEmployerProfile();
    if (activeView === "employerjobs") loadEmployerProfile().then(loadEmployerJobs);
    if (activeView === "employerapplicants") loadEmployerApplicants();
    if (activeView === "marketplaceadmin") loadAdminReview();
  });
  document.addEventListener("click", (event) => {
    const apply = event.target.closest("[data-cc-apply]");
    if (apply) { applyToJob(apply.dataset.ccApply); return; }
    const submit = event.target.closest("[data-cc-submit-work]");
    if (submit) { submitWork(submit.dataset.ccSubmitWork); return; }
    const certificate = event.target.closest("[data-cc-certificate]");
    if (certificate) { openCertificate(certificate.dataset.ccCertificate); return; }
    const rate = event.target.closest("[data-cc-rate]");
    if (rate) { submitWorkReview(rate.dataset.ccRate, rate.dataset.reviewRole); return; }
    const decision = event.target.closest("[data-cc-app-status]");
    if (decision) { decideApplication(decision.dataset.app, decision.dataset.ccAppStatus); return; }
    const submission = event.target.closest("[data-cc-submission-review]");
    if (submission) { reviewSubmission(submission.dataset.submission, submission.dataset.assignment, submission.dataset.ccSubmissionReview); return; }
    const employer = event.target.closest("[data-cc-employer-review]");
    if (employer) { reviewEmployer(employer.dataset.user, employer.dataset.ccEmployerReview); return; }
    const job = event.target.closest("[data-cc-job-review]");
    if (job) { reviewJob(job.dataset.job, job.dataset.ccJobReview); return; }
  });
})();
