/* CampusConnect roadmap enhancements: Features 2-13. */
(() => {
  const cc = { ready:false, eventsBound:false, hooksBound:false, notifications:[], notes:[], canned:[], dark:false, interval:null, channel:null };
  const roleStaff = () => ["staff","admin"].includes(profile?.role);
  const active = t => !["Resolved","Closed"].includes(t.status);
  const hours = p => p==="High"||p==="Critical"?4:p==="Low"?72:24;
  const remaining = d => { if(!d)return "SLA pending"; const ms=new Date(d)-Date.now(); if(ms<=0)return "Overdue"; const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000); return h? h+"h "+m+"m left":m+"m left"; };
  const dateTime = d => d?new Date(d).toLocaleString():"—";
  const notify = (title,message) => { if(typeof toast==="function")toast(title+": "+message); };
  const style = document.createElement("style");
  style.textContent = `
    .cc-settings-toggle{width:100%;display:flex;align-items:center;gap:10px;margin:10px 0 8px;text-align:left;background:#202d43;border:1px solid #3a4961;color:#f4f6fb;border-radius:10px;padding:12px 13px;font-size:13px}
    .cc-settings-toggle>span:first-child{font-size:19px}.cc-settings-chevron{margin-left:auto;transition:transform .18s}.cc-settings-toggle[aria-expanded="true"] .cc-settings-chevron{transform:rotate(180deg)}
    .cc-settings-menu{display:grid;gap:4px;max-height:48vh;overflow-y:auto;padding:8px;margin:0 0 10px;border:1px solid #35445b;border-radius:12px;background:#172338}
    .cc-settings-menu.hidden{display:none!important}.cc-settings-menu .nav-item{width:100%;text-align:left}
    .cc-settings-tools{display:flex;flex-wrap:wrap;gap:7px;padding:4px 2px 12px;margin-bottom:7px;border-bottom:1px solid #35445b}
    .cc-settings-heading{width:100%;font-size:9px;letter-spacing:.13em;color:#9eabc0;font-weight:800;padding:2px 4px}
    .cc-settings-tools .cc-bell,.cc-settings-tools .cc-status-wrap{min-height:36px;display:inline-flex;align-items:center}
    .cc-settings-tools .cc-status-wrap select{max-width:105px}
    .sidebar-bottom{gap:8px}
    @media(max-width:720px){.cc-settings-menu{max-height:42vh}.cc-settings-tools .cc-bell{flex:1;justify-content:center}}
    .cc-nav{margin:12px 0 4px;padding:12px 10px 4px;border-top:1px solid #293348;color:#8794aa;font-size:9px;letter-spacing:.14em;font-weight:800}
    .cc-bell{position:relative;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:9px;padding:8px 11px;font-size:12px;cursor:pointer}
    .cc-count{display:inline-grid;place-items:center;min-width:17px;height:17px;margin-left:4px;border-radius:50%;background:#d94e59;color:white;font-size:9px}
    .cc-panel{background:#fff;border:1px solid var(--line);border-radius:12px;padding:18px;margin:16px 0}
    .cc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .cc-card{border:1px solid var(--line);border-radius:10px;padding:14px;background:var(--paper,#fff)}
    .cc-card b{display:block;font-size:13px}.cc-card small{display:block;color:var(--muted);margin-top:5px;font-size:10px}
    .cc-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
    .cc-row:first-child{border-top:0}.cc-row p{margin:4px 0 0;font-size:11px;color:var(--muted)}
    .cc-tag{display:inline-flex;border-radius:20px;padding:4px 8px;font-size:10px;font-weight:800;background:#fff1e9;color:#b65d35}
    .cc-overdue{color:#b42335;font-weight:800}.cc-muted{color:var(--muted);font-size:11px}
    .cc-form{display:grid;gap:9px;margin:12px 0}.cc-form input,.cc-form textarea,.cc-form select{width:100%;border:1px solid var(--line);border-radius:8px;padding:10px;background:#fff;color:#263449}
    .cc-form textarea{min-height:75px;resize:vertical}.cc-actions{display:flex;gap:8px;flex-wrap:wrap}
    .cc-notice{border-left:3px solid #7778e9;padding:12px 14px;background:#f8f8ff;border-radius:8px;margin:9px 0}
    .cc-notice.urgent{border-left-color:#d34c4c;background:#fff7f7}
    .cc-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0}
    .cc-toolbar input,.cc-toolbar select{border:1px solid var(--line);border-radius:8px;padding:9px;background:white;color:#263449}
    body.cc-dark{background:#101827;color:#e6ebf4}body.cc-dark .main-area,body.cc-dark .topbar,body.cc-dark .panel,body.cc-dark .stat-card,body.cc-dark .cc-panel,body.cc-dark .cc-card,body.cc-dark .service-card,body.cc-dark .kb-card{background:#172338;color:#e6ebf4;border-color:#2b3a52}
    body.cc-dark .topbar{border-color:#2b3a52}body.cc-dark .content,body.cc-dark td,body.cc-dark td b{color:#dce4ef}body.cc-dark th{background:#1d2b41;color:#aab7ca}
    body.cc-dark .cc-form input,body.cc-dark .cc-form textarea,body.cc-dark .cc-form select,body.cc-dark .cc-toolbar input,body.cc-dark .cc-toolbar select{background:#101827;color:#e6ebf4;border-color:#34445e}
    body.cc-dark .cc-notice{background:#202943;color:#e6ebf4}body.cc-dark .detail-description,body.cc-dark .detail-meta div{background:#202d43;color:#e6ebf4}
    @media(max-width:720px){.cc-grid{grid-template-columns:1fr 1fr}.cc-row{align-items:flex-start;flex-direction:column}}
    @media(max-width:460px){.cc-grid{grid-template-columns:1fr}}
    .cc-reference-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .cc-reference-card{background:var(--paper,#fff);border:1px solid var(--line);border-radius:12px;padding:16px}
    .cc-reference-card h3{font-size:15px;margin:0 0 8px}
    .cc-reference-list{display:grid;gap:7px;margin-top:12px}
    .cc-reference-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px;border-top:1px solid var(--line);font-size:11px}
    .cc-reference-item small{display:block;color:var(--muted);margin-top:3px}
    .cc-reference-item button{flex:none}
    @media(max-width:650px){.cc-reference-grid{grid-template-columns:1fr}}

  `;
  document.head.appendChild(style);

  function addPage(id,title,subtitle) {
    if($(id+"Page")) return;
    const page=document.createElement("section"); page.id=id+"Page";page.className="page hidden";
    page.innerHTML='<div class="toolbar"><div><h3>'+title+'</h3><p class="muted">'+subtitle+'</p></div></div><div id="'+id+'Content"></div>';
    document.querySelector(".content").appendChild(page);
  }
  function addNav(id,label,icon) {
    if(document.querySelector('[data-cc-view="'+id+'"]'))return;
    const b=document.createElement("button");b.className="nav-item";b.dataset.ccView=id;b.innerHTML='<span>'+icon+'</span> '+label;
    document.querySelector(".sidebar nav").appendChild(b);
  }
  function addWorkspace() {
    addNav("performance","Staff performance","▥");
    addNav("analytics","Analytics","◫");
    addNav("lostfound","Lost & Found","⌕");
    addNav("notices","Notice board","▣");
    addNav("emergency","Emergency queue","⚠");
    addNav("statuspage","Service status","●");
    addNav("datatools","Data tools","⇩");
    addPage("performance","Staff performance","Workload, resolution speed and service quality.");
    addPage("analytics","Admin analytics","Campus service trends and exportable ticket data.");
    addPage("lostfound","Campus Lost & Found","Report or browse lost and found belongings.");
    addPage("notices","Notice board","Campus announcements and service updates.");
    addPage("emergency","Emergency queue","Immediate safety and campus incidents requiring attention.");
    addPage("statuspage","Campus service status","Live operational status of campus services.");
    addPage("datatools","Data export and import","Administrator backup and historical ticket import tools.");
    const managementGrid=document.querySelector("#managementPage .management-grid");
    if(managementGrid&&!$("ccReferenceAdmin")){
      const box=document.createElement("article");box.id="ccReferenceAdmin";box.className="cc-panel admin-only";
      box.innerHTML="<h3>Ticket setup</h3><p class=\"cc-muted\">Manage ticket categories, subcategories and campus locations.</p>";
      managementGrid.after(box);
    }
    const top=document.querySelector(".top-actions");
    if(top&&!$("ccNotificationBell")){const bell=document.createElement("button");bell.id="ccNotificationBell";bell.className="cc-bell";bell.type="button";bell.innerHTML='Notifications <span id="ccNotificationCount" class="cc-count">0</span>';top.insertBefore(bell,top.firstChild);}
    if(top&&!$("ccThemeToggle")){const b=document.createElement("button");b.id="ccThemeToggle";b.className="cc-bell";b.type="button";b.textContent="◐ Theme";top.insertBefore(b,top.firstChild);}
    if(top&&!$("ccStaffStatus")){
      const wrap=document.createElement("label");wrap.className="cc-status-wrap staff-only";
      wrap.innerHTML='<span class="cc-muted">Availability</span><select id="ccStaffStatus" aria-label="Set staff availability"><option value="available">Available</option><option value="busy">Busy</option><option value="on_leave">On leave</option></select>';
      top.insertBefore(wrap,top.firstChild);
    }
    if(managementGrid&&!$("ccAvailabilityAdmin")){const panel=document.createElement("div");panel.id="ccAvailabilityAdmin";panel.className="admin-only";managementGrid.after(panel);}
    if(!$("ccScheduleAdmin")){const panel=document.createElement("div");panel.id="ccScheduleAdmin";panel.className="admin-only";$("ccAvailabilityAdmin")?.after(panel);}
    if(!$("ccTemplateAdmin")){const panel=document.createElement("div");panel.id="ccTemplateAdmin";panel.className="admin-only";$("ccScheduleAdmin")?.after(panel);}
    if(!$("ccRecurringIssues")){const panel=document.createElement("div");panel.id="ccRecurringIssues";panel.className="admin-only";$("ccTemplateAdmin")?.after(panel);}
    mountSettingsMenu();
    syncRoleNavigation();
  }

  function mountSettingsMenu(){
    const sidebar=$("sidebar"),nav=sidebar?.querySelector("nav"),bottom=sidebar?.querySelector(".sidebar-bottom"),user=bottom?.querySelector(".user-mini"),top=$("ccLanguageToggle")?.parentElement;
    if(!sidebar||!nav||!bottom||!user)return;
    let toggle=$("ccSettingsToggle"),tools=$("ccSettingsTools");
    if(!toggle){
      toggle=document.createElement("button");toggle.id="ccSettingsToggle";toggle.type="button";toggle.className="nav-item cc-settings-toggle";toggle.setAttribute("aria-expanded","false");toggle.innerHTML='<span aria-hidden="true">⚙</span> Settings <span class="cc-settings-chevron">⌄</span>';
      bottom.insertBefore(toggle,user);
    }
    nav.classList.add("cc-settings-menu");
    nav.setAttribute("aria-label","Workspace tabs and settings");
    if(!tools){tools=document.createElement("div");tools.id="ccSettingsTools";tools.className="cc-settings-tools";tools.innerHTML='<div class="cc-settings-heading">PREFERENCES</div>';nav.insertBefore(tools,nav.firstChild);}
    ["ccNotificationBell","ccThemeToggle","ccLanguageToggle","ccStartTour"].forEach(id=>{
      const el=$(id);if(el){el.classList.remove("hidden");el.removeAttribute("aria-hidden");el.tabIndex=0;tools.appendChild(el);}
    });
    if(top){top.querySelectorAll(".cc-status-wrap").forEach(el=>tools.appendChild(el));}
    bottom.insertBefore(nav,user);
    // Do not collapse the menu during role-sync or page navigation.
    if(nav.dataset.settingsReady!=="true"){
      nav.classList.add("hidden");
      nav.dataset.settingsReady="true";
    }
    const isOpen=!nav.classList.contains("hidden");
    toggle.setAttribute("aria-expanded",String(isOpen));
    toggle.classList.toggle("active",isOpen);
    if(toggle.dataset.settingsBound!=="true"){
      toggle.onclick=()=>{
        const open=nav.classList.toggle("hidden")===false;
        toggle.setAttribute("aria-expanded",String(open));
        toggle.classList.toggle("active",open);
      };
      toggle.dataset.settingsBound="true";
    }
  }

  // F1/F2 reference data is loaded once per signed-in workspace.
  let ccCategories=[],ccLocations=[];
  const safeText=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const locationLabel=x=>[x.building,x.floor,x.room,x.label].filter(Boolean).join(" · ");
  async function loadReferenceData(){
    const [{data:cats,error:catError},{data:locs,error:locError}]=await Promise.all([
      db.from("ticket_categories").select("id,name,parent_id,department_id,is_active").order("name"),
      db.from("campus_locations").select("id,building,floor,room,label,is_active").order("building")
    ]);
    if(catError)throw catError;if(locError)throw locError;
    ccCategories=cats||[];ccLocations=locs||[];
    renderTicketReferenceSelects();if(profile.role==="admin")renderReferenceAdmin();
  }
  function filterLocationOptions(term){
    const select=$("ticketLocation");if(!select)return;const value=select.value,q=(term||"").toLowerCase();
    select.innerHTML='<option value="">Select building / floor / room</option>'+ccLocations.filter(l=>l.is_active&&locationLabel(l).toLowerCase().includes(q)).map(l=>'<option value="'+l.id+'">'+safeText(locationLabel(l))+'</option>').join("")+'<option value="__other__">Other / not listed</option>';
    if(value&&[...select.options].some(o=>o.value===value))select.value=value;
  }
  function renderTicketReferenceSelects(){
    const parent=$("ticketCategory"),sub=$("ticketSubcategory"),loc=$("ticketLocation");if(!parent||!sub||!loc)return;
    const roots=ccCategories.filter(c=>!c.parent_id&&c.is_active);
    parent.innerHTML='<option value="">Select category</option>'+roots.map(c=>'<option value="'+c.id+'">'+safeText(c.name)+'</option>').join("");
    sub.innerHTML='<option value="">Choose a category first</option>';sub.disabled=true;
    loc.innerHTML='<option value="">Select building / floor / room</option>'+ccLocations.filter(l=>l.is_active).map(l=>'<option value="'+l.id+'">'+safeText(locationLabel(l))+'</option>').join("")+'<option value="__other__">Other / not listed</option>';
    $("ticketLocationOther")?.classList.add("hidden");
    parent.onchange=()=>{const root=roots.find(c=>c.id===parent.value),children=ccCategories.filter(c=>c.is_active&&c.parent_id===parent.value);sub.innerHTML='<option value="">'+(children.length?"Select subcategory (optional)":"No subcategories configured")+'</option>'+children.map(c=>'<option value="'+c.id+'">'+safeText(c.name)+'</option>').join("");sub.disabled=!root||!children.length;if(root?.department_id)$("ticketDepartment").value=root.department_id;};
    sub.onchange=()=>{const selected=ccCategories.find(c=>c.id===sub.value);if(selected?.department_id)$("ticketDepartment").value=selected.department_id;};
    loc.onchange=()=>{$("ticketLocationOther")?.classList.toggle("hidden",loc.value!=="__other__");};
  }
  function renderReferenceAdmin(){
    const host=$("ccReferenceAdmin");if(!host||profile.role!=="admin")return;
    const roots=ccCategories.filter(c=>!c.parent_id&&c.is_active);
    host.innerHTML='<div class="cc-reference-grid">'+
      '<section class="cc-reference-card"><h3>Ticket categories & subcategories</h3><form id="ccCategoryForm" class="cc-form"><input id="ccCategoryName" maxlength="100" required placeholder="Category / subcategory name"><select id="ccCategoryParent"><option value="">Top-level category</option>'+roots.map(c=>'<option value="'+c.id+'">Subcategory of '+safeText(c.name)+'</option>').join("")+'</select><select id="ccCategoryDepartment"><option value="">No linked department</option>'+departments.map(d=>'<option value="'+d.id+'">'+safeText(d.name)+'</option>').join("")+'</select><button class="btn btn-primary">Add category</button></form><div class="cc-reference-list">'+ccCategories.map(c=>'<div class="cc-reference-item"><span>'+safeText(c.name)+'<small>'+(c.parent_id?'Subcategory':'Main category')+(c.is_active?' · Active':' · Inactive')+'</small></span><button class="table-action" data-cc-category-toggle="'+c.id+'">'+(c.is_active?'Deactivate':'Activate')+'</button></div>').join("")+'</div></section>'+
      '<section class="cc-reference-card"><h3>Campus locations</h3><form id="ccLocationForm" class="cc-form"><input id="ccLocationBuilding" maxlength="120" required placeholder="Building / block"><input id="ccLocationFloor" maxlength="60" placeholder="Floor (optional)"><input id="ccLocationRoom" maxlength="60" placeholder="Room / lab (optional)"><input id="ccLocationLabel" maxlength="120" placeholder="Extra description (optional)"><button class="btn btn-primary">Add location</button></form><div class="cc-reference-list">'+ccLocations.map(l=>'<div class="cc-reference-item"><span>'+safeText(locationLabel(l))+(l.is_active?' · Active':' · Inactive')+'</span><button class="table-action" data-cc-location-toggle="'+l.id+'">'+(l.is_active?'Deactivate':'Activate')+'</button></div>').join("")+'</div></section></div>';
    $("ccCategoryForm").addEventListener("submit",async ev=>{ev.preventDefault();const name=$("ccCategoryName").value.trim(),parent_id=$("ccCategoryParent").value||null,department_id=$("ccCategoryDepartment").value||null;const {error}=await db.from("ticket_categories").insert({name,parent_id,department_id});if(error){toast(error.message,true);return}toast("Category added.");await loadReferenceData();});
    $("ccLocationForm").addEventListener("submit",async ev=>{ev.preventDefault();const building=$("ccLocationBuilding").value.trim(),floor=$("ccLocationFloor").value.trim()||null,room=$("ccLocationRoom").value.trim()||null,label=$("ccLocationLabel").value.trim()||null;const {error}=await db.from("campus_locations").insert({building,floor,room,label});if(error){toast(error.message,true);return}toast("Campus location added.");await loadReferenceData();});
  }
  async function toggleReference(table,id,active){
    const {error}=await db.from(table).update({is_active:!active}).eq("id",id);if(error){toast(error.message,true);return}toast(active?"Item deactivated.":"Item activated.");await loadReferenceData();
  }
  async function loadMyStaffStatus(){
    if(profile?.role!=="staff")return;
    const {data,error}=await db.from("staff_status").select("status").eq("user_id",currentUser.id).maybeSingle();
    if(error){console.warn("Staff availability:",error.message);return}
    const top=$("ccStaffStatus");if(top)top.value=data?.status||"available";
  }
  async function saveMyStaffStatus(status){
    if(!["available","busy","on_leave"].includes(status))return;
    const {error}=await db.from("staff_status").upsert({user_id:currentUser.id,status,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    if(error){toast(error.message,true);return}toast("Availability updated: "+status.replace("_"," ")+".");
  }
  async function renderAvailabilityAdmin(){
    const host=$("ccAvailabilityAdmin");if(!host||profile?.role!=="admin")return;
    const [{data:staff,error:staffError},{data:statuses,error:statusError}]=await Promise.all([
      db.from("profiles").select("id,full_name,email").eq("role","staff").order("full_name"),
      db.from("staff_status").select("user_id,status,updated_at")
    ]);
    if(staffError||statusError){host.innerHTML='<p class="cc-muted">Availability data unavailable.</p>';return}
    const map=new Map((statuses||[]).map(x=>[x.user_id,x]));
    host.innerHTML='<div class="cc-panel"><h3>Staff availability</h3>'+((staff||[]).map(s=>{const st=map.get(s.id);return '<div class="cc-row"><div><b>'+esc(s.full_name||s.email||"Staff")+'</b><small class="cc-muted">'+esc(s.email||"")+'</small></div><span class="cc-tag">'+esc(st?.status||"available")+'</span></div>'}).join("")||'<p class="cc-muted">No staff accounts found.</p>')+'</div>';
  }
  async function renderScheduleAdmin(){
    const host=$("ccScheduleAdmin");if(!host||profile?.role!=="admin")return;
    const [{data:staff,error:staffError},{data:schedules,error:scheduleError}]=await Promise.all([
      db.from("profiles").select("id,full_name,email").eq("role","staff").order("full_name"),
      db.from("staff_schedule").select("*").order("day_of_week").order("start_time")
    ]);
    if(staffError||scheduleError){host.innerHTML='<p class="cc-muted">Working-hour schedules unavailable.</p>';return}
    const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    host.innerHTML='<div class="cc-panel"><h3>Staff working hours</h3><form id="ccScheduleForm" class="cc-form"><select id="ccScheduleStaff" required><option value="">Select staff member</option>'+(staff||[]).map(s=>'<option value="'+s.id+'">'+esc(s.full_name||s.email||"Staff")+'</option>').join("")+'</select><select id="ccScheduleDay">'+days.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join("")+'</select><div class="cc-actions"><input id="ccScheduleStart" type="time" value="09:00" required><input id="ccScheduleEnd" type="time" value="17:00" required></div><button class="btn btn-primary">Save working hours</button></form>'+((schedules||[]).map(s=>{const who=(staff||[]).find(x=>x.id===s.user_id);return '<div class="cc-row"><div><b>'+esc(who?.full_name||who?.email||"Staff")+'</b><small class="cc-muted">'+days[s.day_of_week]+' · '+String(s.start_time).slice(0,5)+'–'+String(s.end_time).slice(0,5)+'</small></div><button class="table-action" data-cc-schedule-delete="'+s.id+'">Remove</button></div>'}).join("")||'<p class="cc-muted">No staff schedules configured.</p>')+'</div>';
    $("ccScheduleForm").addEventListener("submit",async ev=>{ev.preventDefault();const user_id=$("ccScheduleStaff").value,day_of_week=Number($("ccScheduleDay").value),start_time=$("ccScheduleStart").value,end_time=$("ccScheduleEnd").value;if(start_time>=end_time){toast("End time must be later than start time.",true);return}const {error}=await db.from("staff_schedule").upsert({user_id,day_of_week,start_time,end_time},{onConflict:"user_id,day_of_week"});if(error){toast(error.message,true);return}toast("Working hours saved.");await renderScheduleAdmin();});
  }
  async function deleteStaffSchedule(id){const {error}=await db.from("staff_schedule").delete().eq("id",id);if(error){toast(error.message,true);return}toast("Working hours removed.");await renderScheduleAdmin();}
  function renderEmergencyQueue(){
    const host=$("emergencyContent");if(!host)return;
    const list=(tickets||[]).filter(t=>t.is_emergency&&!["Resolved","Closed"].includes(t.status));
    host.innerHTML='<div class="cc-panel"><h3>Active emergency tickets</h3>'+ (list.map(t=>'<div class="cc-notice urgent" data-ticket="'+t.id+'"><b>'+esc(t.ticket_no)+' · '+esc(t.title)+'</b><p>'+esc(t.description)+'</p><small>'+esc(t.location||"Location not specified")+' · '+esc(t.status)+' · '+dateTime(t.created_at)+'</small></div>').join("")||'<p class="cc-muted">No active emergency tickets.</p>')+'</div>';
  }
  let ccTicketTemplates=[];
  async function loadTicketTemplates(){
    const {data,error}=await db.from("ticket_templates").select("*").eq("is_active",true).order("title");
    const select=$("ticketTemplate");
    if(error){console.error("Ticket templates could not load:",error.message);if(select)select.innerHTML='<option value="">Templates unavailable — contact admin</option>';return}
    ccTicketTemplates=data||[];
    if(select)select.innerHTML='<option value="">'+(ccTicketTemplates.length?"Choose a common issue template":"No templates available — ask Admin to add templates")+'</option>'+ccTicketTemplates.map(t=>'<option value="'+t.id+'">'+esc(t.title)+'</option>').join("");
    if(profile.role==="admin")renderTicketTemplateAdmin();
  }
  function applyTicketTemplate(id){
    const item=ccTicketTemplates.find(x=>x.id===id);if(!item)return;
    const p=item.prefill_json||{};$("ticketTitle").value=p.title||item.title;$("ticketDescription").value=p.description||"";
    if(p.category_id){const cat=ccCategories.find(x=>x.id===p.category_id);if(cat){const root=cat.parent_id?ccCategories.find(x=>x.id===cat.parent_id):cat;$("ticketCategory").value=root?.id||"";$("ticketCategory").dispatchEvent(new Event("change"));if(cat.parent_id)$("ticketSubcategory").value=cat.id;}}
    if(p.department_id)$("ticketDepartment").value=p.department_id;if(p.priority)$("ticketUrgency").value=p.priority;
    updateFaqSuggestions();
  }
  function renderTicketTemplateAdmin(){
    const host=$("ccTemplateAdmin");if(!host||profile.role!=="admin")return;
    host.innerHTML='<div class="cc-panel"><h3>Student ticket templates</h3><form id="ccTemplateForm" class="cc-form"><input id="ccTemplateTitle" maxlength="100" required placeholder="Template name"><select id="ccTemplateCategory"><option value="">No category preset</option>'+ccCategories.filter(c=>c.is_active).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join("")+'</select><input id="ccTemplatePrefillTitle" maxlength="120" placeholder="Prefilled ticket title"><textarea id="ccTemplateDescription" maxlength="3000" placeholder="Prefilled description"></textarea><button class="btn btn-primary">Add template</button></form>'+ccTicketTemplates.map(t=>'<div class="cc-row"><b>'+esc(t.title)+'</b><button class="table-action" data-cc-template-toggle="'+t.id+'">Deactivate</button></div>').join("")+'</div>';
    $("ccTemplateForm").addEventListener("submit",async ev=>{ev.preventDefault();const title=$("ccTemplateTitle").value.trim(),category_id=$("ccTemplateCategory").value||null,prefill_json={title:$("ccTemplatePrefillTitle").value.trim(),description:$("ccTemplateDescription").value.trim(),category_id};const {error}=await db.from("ticket_templates").insert({title,category_id,prefill_json,created_by:currentUser.id});if(error){toast(error.message,true);return}toast("Ticket template added.");await loadTicketTemplates();});
  }
  async function toggleTicketTemplate(id){const {error}=await db.from("ticket_templates").update({is_active:false}).eq("id",id);if(error){toast(error.message,true);return}toast("Template deactivated.");await loadTicketTemplates();}
  function updateFaqSuggestions(){
    const host=$("ccFaqSuggestions");if(!host)return;const q=($("ticketTitle").value+" "+$("ticketDescription").value).trim().toLowerCase();
    if(q.length<5){host.classList.add("hidden");host.innerHTML="";return}
    const matches=(knowledge||[]).map(k=>({title:k[0],body:k[2],score:(q.split(/\s+/).filter(w=>w.length>2&&((k[0]+" "+k[2]).toLowerCase().includes(w))).length)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
    host.innerHTML=matches.length?'<b>Shayad aapka solution yahan hai</b>'+matches.map(x=>'<div class="cc-faq-item"><b>'+esc(x.title)+'</b><p>'+esc(x.body)+'</p></div>').join(""):"";
    host.classList.toggle("hidden",!matches.length);
  }
  function startVoiceInput(lang){
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Speech){toast("Voice typing is not supported in this browser. Try Chrome.",true);return}
    const recognition=new Speech();recognition.lang=lang;recognition.interimResults=false;recognition.maxAlternatives=1;
    const button=document.querySelector('[data-voice-lang="'+lang+'"]');if(button){button.disabled=true;button.textContent="Listening…"}
    recognition.onresult=event=>{const text=event.results?.[0]?.[0]?.transcript||"";if(text){const box=$("ticketDescription");box.value=(box.value?box.value+" ":"")+text;box.dispatchEvent(new Event("input"));}};
    recognition.onerror=event=>toast("Voice input: "+event.error,true);
    recognition.onend=()=>{if(button){button.disabled=false;button.textContent=lang==="hi-IN"?"🎙 Hindi voice":"🎙 English voice"}};
    recognition.start();
  }
  async function loadRecurringIssues(){
    const host=$("ccRecurringIssues");if(!host||profile?.role!=="admin")return;
    const {data,error}=await db.from("campusconnect_recurring_issues").select("*").limit(20);
    if(error){host.innerHTML='<p class="cc-muted">Recurring issue analysis unavailable: '+esc(error.message)+'</p>';return}
    host.innerHTML='<div class="cc-panel"><h3>Recurring campus issues</h3>'+((data||[]).map(x=>'<div class="cc-row"><div><b>'+esc(x.category||"Uncategorised")+'</b><small class="cc-muted">'+esc(x.location||"Location not recorded")+' · '+esc(x.department||"No department")+'</small></div><span class="cc-tag">'+x.ticket_count+' tickets / 30 days</span></div>').join("")||'<p class="cc-muted">No recurring issues detected in the last 30 days.</p>')+'</div>';
  }
  async function mergeSelectedTicket(){
    const source=selectedTicket?.id,target=$("ccMergeTarget")?.value;if(!source||!target||source===target){toast("Choose another ticket to merge into.",true);return}
    const {error}=await db.rpc("campusconnect_merge_ticket",{source_ticket_id:source,target_ticket_id:target});
    if(error){toast(error.message,true);return}toast("Ticket merged successfully.");$("detailModal").classList.add("hidden");await loadTickets();
  }
  function downloadBlob(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
  async function exportCampusData(format){
    if(profile?.role!=="admin"){toast("Administrator access required.",true);return}
    const tables=["profiles","departments","tickets","ticket_comments","audit_logs","ticket_activity","ticket_categories","campus_locations","announcements","announcement_reads","service_status"];
    const bundle={exported_at:new Date().toISOString(),project:"CampusConnect",tables:{}};
    for(const table of tables){const {data,error}=await db.from(table).select("*").limit(10000);if(error){toast("Export stopped at "+table+": "+error.message,true);return}bundle.tables[table]=data||[];}
    if(format==="json"){downloadBlob("campusconnect-backup-"+new Date().toISOString().slice(0,10)+".json",JSON.stringify(bundle,null,2),"application/json");toast("JSON data export prepared.");return}
    const rows=bundle.tables.tickets||[];if(!rows.length){toast("No tickets to export.",true);return}
    const cols=Object.keys(rows[0]);const csv=[cols.join(","),...rows.map(row=>cols.map(k=>'"'+String(row[k]??"").replace(/"/g,'""')+'"').join(","))].join("\r\n");
    downloadBlob("campusconnect-tickets-"+new Date().toISOString().slice(0,10)+".csv",csv,"text/csv;charset=utf-8");toast("Ticket CSV export prepared.");
  }
  function parseCsv(text){
    const rows=[];let row=[],cell="",quoted=false;
    for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];if(ch==='"'&&quoted&&next==='"'){cell+='"';i++}else if(ch==='"'){quoted=!quoted}else if(ch===','&&!quoted){row.push(cell);cell=""}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&next==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell=""}else cell+=ch;}
    row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
    if(rows.length<2)return [];
    const headers=rows.shift().map(x=>x.trim().toLowerCase());
    return rows.map(values=>Object.fromEntries(headers.map((key,i)=>[key,(values[i]||"").trim()])));
  }
  async function importTicketCsv(file){
    if(!file)return;if(profile?.role!=="admin"){toast("Administrator access required.",true);return}
    const textData=await file.text(),rows=parseCsv(textData);
    if(!rows.length){toast("CSV is empty or invalid.",true);return}
    const required=["title","description","category"];const missing=required.filter(k=>!Object.prototype.hasOwnProperty.call(rows[0],k));
    if(missing.length){toast("CSV must include: "+required.join(", "),true);return}
    const button=$("ccImportTickets");button.disabled=true;
    try{const {data,error}=await db.rpc("campusconnect_admin_import_tickets",{import_rows:rows});if(error)throw error;toast("Imported "+data+" ticket(s).");await loadTickets();}
    catch(err){toast(err.message||"CSV import failed.",true)}finally{button.disabled=false;$("ccImportCsv").value="";}
  }
  async function loadAdminLogs(){
    const host=$("datatoolsContent");if(!host||profile?.role!=="admin")return;
    const [{data:audit,error:auditError},{data:errors,error:errorError}]=await Promise.all([
      db.from("audit_log").select("*").order("created_at",{ascending:false}).limit(100),
      db.from("error_logs").select("*").order("created_at",{ascending:false}).limit(100)
    ]);
    const auditHtml=auditError?'<p class="cc-muted">Audit log unavailable: '+esc(auditError.message)+'</p>':(audit||[]).map(x=>'<div class="cc-row"><div><b>'+esc(x.action)+'</b><small class="cc-muted">'+esc(x.table_name)+' · '+esc(x.record_id||"")+' · '+dateTime(x.created_at)+'</small></div></div>').join("")||'<p class="cc-muted">No audit events yet.</p>';
    const errorHtml=errorError?'<p class="cc-muted">Error log unavailable: '+esc(errorError.message)+'</p>':(errors||[]).map(x=>'<div class="cc-row"><div><b>'+esc(x.error)+'</b><small class="cc-muted">'+esc(x.url||"")+' · '+dateTime(x.created_at)+'</small><p>'+esc(x.stack||"")+'</p></div></div>').join("")||'<p class="cc-muted">No client errors logged.</p>';
    let box=$("ccAdminLogs");if(!box){box=document.createElement("div");box.id="ccAdminLogs";host.appendChild(box);}
    box.innerHTML='<div class="cc-panel"><h3>Audit log (latest 100)</h3>'+auditHtml+'</div><div class="cc-panel"><h3>Client error log (latest 100)</h3>'+errorHtml+'</div>';
  }
  function renderDataTools(){
    const host=$("datatoolsContent");if(!host||profile?.role!=="admin")return;
    host.innerHTML='<div class="cc-panel"><h3>Export campus data</h3><p class="cc-muted">JSON includes the main campus tables; CSV exports ticket records.</p><div class="cc-actions"><button class="btn btn-primary" id="ccExportJson" type="button">Export all data (JSON)</button><button class="btn btn-quiet" id="ccExportAllCsv" type="button">Export tickets (CSV)</button></div></div><div class="cc-panel"><h3>Import historical tickets</h3><p class="cc-muted">CSV columns: title, description, category; optional: student_email, priority, status, location, department_id.</p><input id="ccImportCsv" type="file" accept=".csv,text/csv"><button class="btn btn-primary" id="ccImportTickets" type="button">Import CSV tickets</button></div>';
  }
  async function loadCsatAnalytics(){
    const host=$("analyticsContent");if(!host||profile?.role!=="admin")return;
    const {data,error}=await db.from("feedback_details").select("speed_rating,behavior_rating,quality_rating");
    if(error){host.insertAdjacentHTML("beforeend",'<div class="cc-panel"><p class="cc-muted">CSAT survey analytics unavailable: '+esc(error.message)+'</p></div>');return}
    const rows=data||[],avg=rows.length?rows.reduce((sum,x)=>sum+(x.speed_rating+x.behavior_rating+x.quality_rating)/3,0)/rows.length:0;
    host.insertAdjacentHTML("beforeend",'<div class="cc-panel"><h3>Customer Satisfaction (CSAT)</h3><div class="cc-grid"><div class="cc-card"><b>'+avg.toFixed(2)+'/5</b><small>Average detailed CSAT</small></div><div class="cc-card"><b>'+rows.length+'</b><small>Completed surveys</small></div></div><p class="cc-muted">Average of resolution speed, staff behavior and solution quality.</p></div>');
  }
  let currentLanguage=localStorage.getItem("campusconnect-language")||"en",languageDictionary={};
  async function applyLanguage(lang){
    try{const response=await fetch("./i18n/"+lang+".json");if(!response.ok)throw new Error("Translation file not found");languageDictionary=await response.json();currentLanguage=lang;localStorage.setItem("campusconnect-language",lang);document.documentElement.lang=lang;
      const navLabels={"Overview":"Overview","My Complaints":"My Complaints","Campus Services":"Campus Services","My Profile":"My Profile","Knowledge base":"Knowledge base","Management":"Management","Staff performance":"Staff performance","Analytics":"Analytics","Lost & Found":"Lost & Found","Notice board":"Notice board","Emergency queue":"Emergency queue","Service status":"Service status","Data tools":"Data tools"};
      document.querySelectorAll(".nav-item").forEach(el=>{const key=el.textContent.trim().replace(/^\S+\s*/,"").trim();const translated=languageDictionary[key];if(translated){const textNodes=[...el.childNodes].filter(n=>n.nodeType===3);if(textNodes.length)textNodes[textNodes.length-1].textContent=" "+translated;}});
      const title=$("pageTitle");if(title&&languageDictionary[title.textContent])title.textContent=languageDictionary[title.textContent];
      if($("ccLanguageToggle"))$("ccLanguageToggle").textContent=lang==="en"?"हिन्दी":"English";
    }catch(err){console.warn("Language pack:",err.message);toast("Language pack could not be loaded.",true)}
  }
  let shepherdLoadPromise=null,shepherdStylePromise=null;
  function ensureShepherdStyles(){
    if(document.querySelector("link[data-cc-shepherd]"))return Promise.resolve(true);
    if(shepherdStylePromise)return shepherdStylePromise;
    shepherdStylePromise=(async()=>{
      for(const href of ["https://cdn.jsdelivr.net/npm/shepherd.js@13.0.0/dist/css/shepherd.css","https://unpkg.com/shepherd.js@13.0.0/dist/css/shepherd.css"]){
        const loaded=await new Promise(resolve=>{
          const link=document.createElement("link");link.rel="stylesheet";link.href=href;link.dataset.ccShepherd="1";link.onload=()=>resolve(true);link.onerror=()=>{link.remove();resolve(false)};document.head.appendChild(link);
        });
        if(loaded)return true;
      }
      return false;
    })().finally(()=>{if(!document.querySelector("link[data-cc-shepherd]"))shepherdStylePromise=null});
    return shepherdStylePromise;
  }
  function ensureShepherd(){
    if(shepherdLoadPromise)return shepherdLoadPromise;
    shepherdLoadPromise=(async()=>{
      if(!await ensureShepherdStyles())return false;
      if(window.Shepherd)return true;
      for(const src of ["https://cdn.jsdelivr.net/npm/shepherd.js@13.0.0/dist/js/shepherd.min.js","https://unpkg.com/shepherd.js@13.0.0/dist/js/shepherd.min.js"]){
        const loaded=await new Promise(resolve=>{
          const script=document.createElement("script");script.src=src;script.onload=()=>resolve(!!window.Shepherd);script.onerror=()=>resolve(false);document.head.appendChild(script);
        });
        if(loaded)return true;
      }
      return false;
    })().finally(()=>{if(!window.Shepherd)shepherdLoadPromise=null});
    return shepherdLoadPromise;
  }
  let qrCodeLoadPromise=null;
  function ensureQRCode(){
    if(window.QRCode)return Promise.resolve(true);
    if(qrCodeLoadPromise)return qrCodeLoadPromise;
    qrCodeLoadPromise=(async()=>{
      for(const src of ["https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js","https://unpkg.com/qrcodejs@1.0.0/qrcode.min.js"]){
        const loaded=await new Promise(resolve=>{
          const script=document.createElement("script");script.src=src;script.onload=()=>resolve(!!window.QRCode);script.onerror=()=>resolve(false);document.head.appendChild(script);
        });
        if(loaded)return true;
      }
      return false;
    })().finally(()=>{if(!window.QRCode)qrCodeLoadPromise=null});
    return qrCodeLoadPromise;
  }
  async function startGuidedTour(showError=true){
    if(!await ensureShepherd()){if(showError)toast("Guided tour could not load. Check your internet connection and try again.",true);return}
    const tour=new Shepherd.Tour({useModalOverlay:true,defaultStepOptions:{cancelIcon:{enabled:true},classes:"campusconnect-tour",scrollTo:true}});
    const steps=[["#sidebar","Campus workspace","Use this menu to move between your campus tools."],["#overviewPage .stats-grid","Overview","Track ticket counts and service activity here."],["#newTicketBtn","Raise a ticket","Students can submit a new campus support request here."],["#profileAvatar","Your profile","Update your profile and account information here."]];
    steps.forEach(([selector,title,text])=>{const el=document.querySelector(selector);if(el)tour.addStep({title,text,attachTo:{element:selector,on:"right"},buttons:[{text:"Back",action:tour.back,classes:"shepherd-button-secondary"},{text:"Next",action:tour.next}]})});
    if(steps.length){tour.start();localStorage.setItem("campusconnect-tour-complete","1")}
  }
  function addSkeletons(){
    const recent=$("recentTickets");if(recent)recent.innerHTML=Array.from({length:4},()=>'<div class="cc-skeleton-row"><span class="cc-skeleton cc-skeleton-icon"></span><span class="cc-skeleton cc-skeleton-line"></span></div>').join("");
    const rows=$("ticketRows");if(rows)rows.innerHTML=Array.from({length:5},()=>'<tr><td colspan="6"><span class="cc-skeleton cc-skeleton-line"></span></td></tr>').join("");
  }
  function improveAccessibility(){
    document.querySelectorAll("input:not([aria-label]):not([id]),textarea:not([aria-label]):not([id])").forEach((el,i)=>el.setAttribute("aria-label","Input "+(i+1)));
    document.querySelectorAll(".icon-button").forEach(el=>{if(!el.getAttribute("aria-label")&&!el.title)el.setAttribute("aria-label",el.textContent.trim()||"Action")});
    document.querySelectorAll("button,select,input,textarea,a").forEach(el=>{if(!el.hasAttribute("tabindex")&&el.disabled)el.setAttribute("tabindex","-1")});
  }
  async function loadNotifications(){
    const {data,error}=await db.from("notifications").select("*").order("created_at",{ascending:false}).limit(30);
    if(error){console.warn("Notifications unavailable",error.message);return}
    cc.notifications=data||[];
    const unread=cc.notifications.filter(n=>!n.is_read).length;
    $("ccNotificationCount").textContent=unread>99?"99+":unread;
    $("ccNotificationCount").style.display=unread?"inline-grid":"none";
  }
  function notificationPanel(){
    let host=$("ccNotificationPanel");
    if(!host){host=document.createElement("div");host.id="ccNotificationPanel";host.className="cc-panel hidden";host.style.cssText="position:fixed;right:18px;top:76px;z-index:25;width:min(390px,calc(100vw - 28px));max-height:70vh;overflow:auto;box-shadow:0 15px 45px #1114";document.body.appendChild(host);}
    host.innerHTML='<div class="cc-row"><b>Notifications</b><button class="table-action" id="ccMarkAll">Mark all read</button></div>'+
      (cc.notifications.length?cc.notifications.map(n=>'<div class="cc-row" data-cc-notification="'+n.id+'"><div><b>'+esc(n.title)+'</b><p>'+esc(n.message)+'</p><small class="cc-muted">'+dateTime(n.created_at)+(n.is_read?"":" · New")+'</small></div></div>').join(""):'<p class="cc-muted">You are all caught up.</p>');
    host.classList.toggle("hidden");
  }
  async function markAllRead(){const ids=cc.notifications.filter(n=>!n.is_read).map(n=>n.id);if(ids.length){const {error}=await db.from("notifications").update({is_read:true}).in("id",ids);if(error){toast(error.message,true);return}}await loadNotifications();notificationPanel();}
  function renderSla(t){
    if(!active(t))return '<span class="cc-muted">Stopped on resolution</span>';
    const overdue=t.sla_deadline&&new Date(t.sla_deadline)<new Date();
    return '<span class="'+(overdue?'cc-overdue':'cc-muted')+'">'+(overdue?'OVERDUE · ':'')+remaining(t.sla_deadline)+'</span>';
  }
  function renderAdvancedQueue(){
    const root=$("ticketsPage");if(!root)return;
    let filters=$("ccAdvancedFilters");
    if(!filters){
      filters=document.createElement("div");filters.id="ccAdvancedFilters";filters.className="cc-toolbar";
      filters.innerHTML='<input id="ccSearchAll" placeholder="Search ticket, student name or email"><select id="ccSort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="priority">Priority</option><option value="sla">SLA deadline</option></select><input id="ccFromDate" type="date" aria-label="From date"><input id="ccToDate" type="date" aria-label="To date"><select id="ccDepartmentFilter"><option value="">All departments</option>'+departments.map(d=>'<option value="'+d.id+'">'+esc(d.name)+'</option>').join("")+'</select>';
      root.querySelector(".toolbar")?.after(filters);
    }
    let saved=$("ccSavedFilterBar");
    if(!saved){
      saved=document.createElement("div");saved.id="ccSavedFilterBar";saved.className="cc-toolbar";
      saved.innerHTML='<select id="ccSavedFilterSelect"><option value="">Saved views…</option></select><button class="table-action" id="ccApplySavedFilter" type="button">Apply view</button><button class="table-action" id="ccDeleteSavedFilter" type="button">Delete view</button><button class="table-action" id="ccSaveCurrentFilter" type="button">Save current filters</button>';
      filters.after(saved);
    }
    ["ccSearchAll","ccSort","ccFromDate","ccToDate","ccDepartmentFilter"].forEach(id=>{
      const el=$(id);if(el&&el.dataset.ccBound!=="true"){el.addEventListener("input",renderQueueWithSla);el.dataset.ccBound="true";}
    });
    if(roleStaff()&&!$("ccBulkActions")){
      const bulk=document.createElement("div");bulk.id="ccBulkActions";bulk.className="cc-toolbar cc-bulk-actions";
      bulk.innerHTML='<label><input type="checkbox" id="ccBulkAll"> Select all visible</label><select id="ccBulkStatus"><option value="">Keep status</option><option>Open</option><option>Assigned</option><option>In Progress</option><option>Resolved</option><option>Closed</option></select><select id="ccBulkPriority"><option value="">Keep priority</option><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select><select id="ccBulkAssignee"><option value="__unchanged__">Keep assignee</option><option value="__unassigned__">Unassign</option></select><button class="btn btn-primary" id="ccBulkApply" type="button">Apply to selected</button><span id="ccBulkCount" class="cc-muted">0 selected</span>';
      root.querySelector(".table-panel")?.before(bulk);
      $("ccBulkAll").addEventListener("change",()=>{document.querySelectorAll(".cc-bulk-ticket").forEach(x=>x.checked=$("ccBulkAll").checked);updateBulkCount()});
      $("ccBulkApply").addEventListener("click",applyBulkActions);
      db.from("profiles").select("id,full_name,email").in("role",["staff","admin"]).order("full_name").then(({data,error})=>{
        const select=$("ccBulkAssignee");if(!error&&select)select.innerHTML='<option value="__unchanged__">Keep assignee</option><option value="__unassigned__">Unassign</option>'+(data||[]).map(p=>'<option value="'+p.id+'">'+esc(p.full_name||p.email||"Staff")+"</option>").join("");
      });
    }else if(!roleStaff()&&$("ccBulkActions"))$("ccBulkActions").remove();
    if($("ccSaveCurrentFilter")&&$("ccSaveCurrentFilter").dataset.ccBound!=="true"){
      $("ccSaveCurrentFilter").addEventListener("click",saveCurrentFilter);$("ccApplySavedFilter").addEventListener("click",applySavedFilter);$("ccDeleteSavedFilter").addEventListener("click",deleteSavedFilter);
      $("ccSaveCurrentFilter").dataset.ccBound="true";
    }
    loadSavedFilters();renderQueueWithSla();
  }
  let savedFilters=[];
  async function loadSavedFilters(){const select=$("ccSavedFilterSelect");if(!select)return;const {data,error}=await db.from("saved_filters").select("id,name,filter_json").order("name");if(error){console.warn("Saved filters:",error.message);return}savedFilters=data||[];select.innerHTML='<option value="">Saved views…</option>'+savedFilters.map(f=>'<option value="'+f.id+'">'+esc(f.name)+'</option>').join("")}
  async function saveCurrentFilter(){const name=prompt("Name this saved view");if(!name||!name.trim())return;const filter_json={search:$("ccSearchAll").value,status:$("statusFilter").value,priority:$("priorityFilter").value,department:$("ccDepartmentFilter").value,from:$("ccFromDate").value,to:$("ccToDate").value,sort:$("ccSort").value};const {error}=await db.from("saved_filters").insert({user_id:currentUser.id,name:name.trim(),filter_json});if(error){toast(error.message,true);return}toast("View saved.");await loadSavedFilters()}
  function applySavedFilter(){const f=savedFilters.find(x=>x.id===$("ccSavedFilterSelect").value);if(!f)return;const v=f.filter_json||{};$("ccSearchAll").value=v.search||"";$("statusFilter").value=v.status||"";$("priorityFilter").value=v.priority||"";$("ccDepartmentFilter").value=v.department||"";$("ccFromDate").value=v.from||"";$("ccToDate").value=v.to||"";$("ccSort").value=v.sort||"newest";renderQueueWithSla()}
  async function deleteSavedFilter(){const id=$("ccSavedFilterSelect").value;if(!id)return;const {error}=await db.from("saved_filters").delete().eq("id",id);if(error){toast(error.message,true);return}toast("Saved view deleted.");await loadSavedFilters()}
  function updateBulkCount(){const n=document.querySelectorAll(".cc-bulk-ticket:checked").length;if($("ccBulkCount"))$("ccBulkCount").textContent=n+" selected";}
  async function applyBulkActions(){if(!roleStaff()){toast("Staff access required.",true);return}const ids=[...document.querySelectorAll(".cc-bulk-ticket:checked")].map(x=>x.value);if(!ids.length){toast("Select at least one ticket.",true);return}const updates={};if($("ccBulkStatus").value)updates.status=$("ccBulkStatus").value;if($("ccBulkPriority").value)updates.priority=$("ccBulkPriority").value;const assignee=$("ccBulkAssignee").value;if(assignee==="__unassigned__")updates.assigned_to=null;else if(assignee!=="__unchanged__")updates.assigned_to=assignee;if(!Object.keys(updates).length){toast("Choose at least one bulk change.",true);return}const button=$("ccBulkApply");button.disabled=true;try{const {error}=await db.from("tickets").update(updates).in("id",ids);if(error)throw error;toast("Updated "+ids.length+" ticket(s).");await loadTickets();$("ccBulkAll").checked=false;$("ccBulkStatus").value="";$("ccBulkPriority").value="";$("ccBulkAssignee").value="__unchanged__"}catch(err){toast(err.message||"Bulk update failed.",true)}finally{button.disabled=false}}
  const priorityRank={Critical:0,High:1,Medium:2,Low:3};
  function renderQueueWithSla(){
    if(!$("ticketRows")||!$("ccSearchAll"))return;
    const q=$("ccSearchAll").value.toLowerCase(),status=$("statusFilter").value,priority=$("priorityFilter").value,dept=$("ccDepartmentFilter").value,from=$("ccFromDate").value,to=$("ccToDate").value;
    let list=tickets.filter(t=>{
      const hay=[t.ticket_no,t.title,t.description,t.profiles?.full_name,t.profiles?.email].join(" ").toLowerCase();
      const day=(t.created_at||"").slice(0,10);
      return (!q||hay.includes(q))&&(!status||t.status===status)&&(!priority||t.priority===priority)&&(!dept||String(t.department_id)===dept)&&(!from||day>=from)&&(!to||day<=to);
    });
    const sort=$("ccSort").value;
    list.sort((a,b)=>sort==="oldest"?new Date(a.created_at)-new Date(b.created_at):sort==="priority"?(priorityRank[a.priority]??9)-(priorityRank[b.priority]??9):sort==="sla"?new Date(a.sla_deadline||"9999")-new Date(b.sla_deadline||"9999"):new Date(b.created_at)-new Date(a.created_at));
    $("ticketRows").innerHTML=list.length?list.map(t=>{
      const rate=profile.role==="student"&&t.status==="Resolved"?(t.rating?'<span class="status status-resolved">Rated '+Number(t.rating)+'/5</span>':'<button class="table-action" data-rate-ticket="'+t.id+'">Rate resolution</button>'):"";
      const overdue=active(t)&&t.sla_deadline&&new Date(t.sla_deadline)<new Date();
      return '<tr><td>'+(roleStaff()?'<input class="cc-bulk-ticket" type="checkbox" value="'+t.id+'" aria-label="Select ticket '+esc(t.ticket_no)+'">' : '')+'</td><td><b>'+esc(t.title)+'</b><span class="ticket-id">'+esc(t.ticket_no)+' · '+esc(t.location||"Location not specified")+'</span></td><td>'+esc(t.category)+'</td><td><span class="priority '+priorityClass(t.priority)+'">'+esc(t.priority)+'</span></td><td><span class="status '+statusClass(t.status)+'">'+esc(t.status)+'</span></td><td>'+dateLabel(t.created_at)+'<span class="ticket-id '+(overdue?'cc-overdue':'')+'">'+esc(remaining(t.sla_deadline))+'</span></td><td><button class="table-action" data-ticket="'+t.id+'">View details</button>'+rate+(t.escalated?'<span class="cc-tag">Escalated</span>':"")+'</td></tr>';
    }).join(""):'<tr><td colspan="7" class="empty-state">No matching tickets found.</td></tr>';
    document.querySelectorAll(".cc-bulk-ticket").forEach(x=>x.addEventListener("change",updateBulkCount));updateBulkCount();
  }
  async function loadInternalNotes(ticketId){
    const host=$("ccNotesList");if(!host)return;
    const {data,error}=await db.from("ticket_notes").select("*").eq("ticket_id",ticketId).order("created_at",{ascending:false});
    if(error){host.innerHTML='<p class="cc-muted">Internal notes unavailable: '+esc(error.message)+'</p>';return}
    host.innerHTML=(data||[]).length?data.map(n=>'<div class="cc-row"><div><b>Staff note</b><p>'+esc(n.note)+'</p><small class="cc-muted">'+dateTime(n.created_at)+'</small></div></div>').join(""):'<p class="cc-muted">No internal notes yet.</p>';
  }
  async function addInternalNote(){
    const note=$("ccInternalNote").value.trim();if(!note||!selectedTicket)return;
    const {error}=await db.from("ticket_notes").insert({ticket_id:selectedTicket.id,user_id:currentUser.id,note});
    if(error){toast(error.message,true);return}$("ccInternalNote").value="";await loadInternalNotes(selectedTicket.id);toast("Internal note saved.");
  }
  async function loadCanned(){
    const {data,error}=await db.from("canned_responses").select("*").order("title");
    if(error){console.warn(error.message);return}cc.canned=data||[];
    const select=$("ccCannedSelect");if(select)select.innerHTML='<option value="">Insert a saved response…</option>'+cc.canned.map(x=>'<option value="'+x.id+'">'+esc(x.title)+'</option>').join("");
  }
  async function addCanned(){
    const title=$("ccCannedTitle").value.trim(),body=$("ccCannedBody").value.trim();if(!title||!body)return;
    const {error}=await db.from("canned_responses").insert({title,body,created_by:currentUser.id});
    if(error){toast(error.message,true);return}await loadCanned();$("ccCannedTitle").value="";$("ccCannedBody").value="";toast("Saved response added.");
  }
  async function reopenSelected(){
    if(!selectedTicket)return;
    const {error}=await db.rpc("campusconnect_reopen_ticket",{target_ticket_id:selectedTicket.id});
    if(error){toast(error.message,true);return}
    $("detailModal").classList.add("hidden");toast("Ticket reopened.");await loadTickets();
  }
  async function escalateOverdue(){
    if(!roleStaff())return;
    const {data,error}=await db.rpc("campusconnect_escalate_overdue");
    if(error){console.warn("Escalation check:",error.message);return}
    if(data)toast(data+" overdue ticket(s) escalated.");
  }
  function renderPerformance(){
    const total=tickets.length,resolved=tickets.filter(t=>["Resolved","Closed"].includes(t.status)),pending=tickets.filter(active),overdue=pending.filter(t=>t.sla_deadline&&new Date(t.sla_deadline)<new Date()),ratings=tickets.map(t=>Number(t.rating)).filter(n=>n>=1&&n<=5);
    const avg=ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1):"—";
    const times=resolved.map(t=>t.resolved_at&&t.created_at?(new Date(t.resolved_at)-new Date(t.created_at))/3600000:null).filter(n=>n!==null&&n>=0);
    const avgTime=times.length?(times.reduce((a,b)=>a+b,0)/times.length).toFixed(1)+" h":"—";
    $("performanceContent").innerHTML='<div class="cc-grid"><div class="cc-card"><b>'+total+'</b><small>Tickets in current view</small></div><div class="cc-card"><b>'+resolved.length+'</b><small>Resolved / closed</small></div><div class="cc-card"><b>'+pending.length+'</b><small>Pending workload</small></div><div class="cc-card"><b>'+overdue.length+'</b><small>Overdue</small></div><div class="cc-card"><b>'+avgTime+'</b><small>Average resolution time</small></div><div class="cc-card"><b>'+avg+'/5</b><small>Average student rating</small></div></div><div class="cc-panel"><h3>Workload by priority</h3>'+["Critical","High","Medium","Low"].map(p=>'<div class="cc-row"><b>'+p+'</b><span>'+tickets.filter(t=>t.priority===p&&active(t)).length+' active tickets</span></div>').join("")+'</div>';
  }
  function renderAnalytics(){
    const total=tickets.length,months=[];
    for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const key=d.toISOString().slice(0,7);months.push({key,label:d.toLocaleDateString(undefined,{month:"short",year:"2-digit"}),count:tickets.filter(t=>(t.created_at||"").slice(0,7)===key).length});}
    const resolved=tickets.filter(t=>["Resolved","Closed"].includes(t.status)).length,overdue=tickets.filter(t=>active(t)&&t.sla_deadline&&new Date(t.sla_deadline)<new Date()).length;
    const depts=departments.map(d=>({name:d.name,count:tickets.filter(t=>t.department_id===d.id).length})).sort((a,b)=>b.count-a.count).slice(0,8);
    $("analyticsContent").innerHTML='<div class="cc-grid"><div class="cc-card"><b>'+total+'</b><small>Tickets analysed (loaded records)</small></div><div class="cc-card"><b>'+(total?Math.round(resolved/total*100):0)+'%</b><small>Resolution rate</small></div><div class="cc-card"><b>'+(total?Math.round(overdue/Math.max(1,total-resolved)*100):0)+'%</b><small>Current overdue share</small></div></div><div class="cc-panel"><div class="cc-row"><h3>Monthly ticket trend</h3><button class="btn btn-primary" id="ccExportCsv">Export CSV</button></div>'+months.map(m=>'<div class="cc-row"><b>'+m.label+'</b><div style="flex:1;background:#edf0f5;border-radius:20px;height:8px;overflow:hidden"><div style="width:'+Math.min(100,total?m.count/Math.max(1,...months.map(x=>x.count))*100:0)+'%;height:8px;background:#7778e9"></div></div><strong>'+m.count+'</strong></div>').join("")+'</div><div class="cc-panel"><h3>Complaints by department</h3>'+depts.map(d=>'<div class="cc-row"><b>'+esc(d.name)+'</b><span>'+d.count+'</span></div>').join("")+'</div>';
  }
  function exportCsv(){
    const cols=["ticket_no","title","category","priority","status","created_at","sla_deadline","resolved_at","escalated"];
    const rows=[cols.join(","),...tickets.map(t=>cols.map(k=>'"'+String(t[k]??"").replace(/"/g,'""')+'"').join(","))];
    const blob=new Blob([rows.join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="campusconnect-ticket-analytics.csv";a.click();URL.revokeObjectURL(url);
  }
  async function loadLostFound(){
    const {data,error}=await db.from("lost_found").select("*").order("created_at",{ascending:false}).limit(100);
    if(error){$("lostfoundContent").innerHTML='<p class="cc-muted">Lost & Found needs the combined SQL migration. '+esc(error.message)+'</p>';return}
    const listings=await Promise.all((data||[]).map(async x=>{
      let photo="";
      if(x.image_path){const {data:img}=await db.storage.from(UPLOAD_BUCKET).createSignedUrl(x.image_path,3600);if(img?.signedUrl)photo='<img src="'+esc(img.signedUrl)+'" alt="'+esc(x.title)+'" style="width:100px;height:88px;object-fit:cover;border-radius:9px;margin-top:8px">';}
      return '<div class="cc-row"><div><b>'+esc(x.item_type)+': '+esc(x.title)+'</b><p>'+esc(x.description)+'</p><small class="cc-muted">'+esc(x.location||"Location not provided")+' · '+dateTime(x.created_at)+'</small>'+photo+'</div><span class="cc-tag">'+esc(x.status)+'</span></div>';
    }));
    $("lostfoundContent").innerHTML='<div class="cc-panel"><h3>Report a lost or found item</h3><form id="ccLostForm" class="cc-form"><select id="ccLostType"><option>Lost</option><option>Found</option></select><input id="ccLostTitle" maxlength="120" required placeholder="Item name"><textarea id="ccLostDescription" required maxlength="1200" placeholder="Description and identifying details"></textarea><input id="ccLostLocation" maxlength="180" placeholder="Last seen / found location"><label for="ccLostPhoto">Item photo (optional)</label><input id="ccLostPhoto" type="file" accept="image/jpeg,image/png,image/webp"><small class="cc-muted">JPG, PNG or WEBP · Maximum 10 MB</small><button class="btn btn-primary">Publish listing</button></form></div><div class="cc-panel"><h3>Recent listings</h3>'+(listings.join("")||'<p class="cc-muted">No listings yet.</p>')+'</div>';
    $("ccLostForm").addEventListener("submit",async e=>{
      e.preventDefault();const btn=e.currentTarget.querySelector("button");btn.disabled=true;btn.textContent="Publishing…";
      let image_path=null;
      try{
        const file=$("ccLostPhoto").files[0];
        if(file){if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw new Error("Choose a JPG, PNG or WEBP image up to 10 MB.");const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";image_path="lost-found/"+currentUser.id+"/"+crypto.randomUUID()+"."+ext;const {error:uploadError}=await db.storage.from(UPLOAD_BUCKET).upload(image_path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError;}
        const payload={owner_id:currentUser.id,item_type:$("ccLostType").value,title:$("ccLostTitle").value.trim(),description:$("ccLostDescription").value.trim(),location:$("ccLostLocation").value.trim()||null,image_path};
        const {error:insertError}=await db.from("lost_found").insert(payload);if(insertError)throw insertError;
        toast("Lost & Found listing published.");await loadLostFound();
      }catch(err){if(image_path)await db.storage.from(UPLOAD_BUCKET).remove([image_path]);toast(err.message||"Could not publish listing.",true)}
      finally{const current=$("ccLostForm")?.querySelector("button");if(current){current.disabled=false;current.textContent="Publish listing";}}
    });
  }
  async function loadNotices(){
    const {data,error}=await db.from("announcements").select("*").order("created_at",{ascending:false}).limit(50);
    if(error){$("noticesContent").innerHTML='<p class="cc-muted">Notice board needs the combined SQL migration. '+esc(error.message)+'</p>';return}
    const notices=data||[];
    const {data:reads,error:readError}=await db.from("announcement_reads").select("announcement_id,user_id");
    const readRows=readError?[]:(reads||[]),mine=new Set(readRows.filter(x=>x.user_id===currentUser.id).map(x=>x.announcement_id)),counts=new Map();
    readRows.forEach(x=>counts.set(x.announcement_id,(counts.get(x.announcement_id)||0)+1));
    const form=profile.role==="admin"?'<div class="cc-panel"><h3>Publish announcement</h3><form id="ccNoticeForm" class="cc-form"><input id="ccNoticeTitle" required maxlength="160" placeholder="Notice title"><textarea id="ccNoticeBody" required maxlength="4000" placeholder="Announcement details"></textarea><label><input id="ccNoticeUrgent" type="checkbox"> Mark as urgent</label><input id="ccNoticeExpiry" type="date"><button class="btn btn-primary">Publish notice</button></form></div>':"";
    $("noticesContent").innerHTML=form+'<div class="cc-panel"><h3>Campus announcements</h3>'+ (notices.map(n=>'<article class="cc-notice '+(n.is_urgent?'urgent':'')+'"><b>'+esc(n.title)+(n.is_urgent?' · URGENT':'')+'</b><p>'+esc(n.body)+'</p><small class="cc-muted">'+dateTime(n.created_at)+(n.expires_at?' · Expires '+dateLabel(n.expires_at):'')+'</small><div class="cc-actions"><button class="table-action" data-cc-announcement-read="'+n.id+'" '+(mine.has(n.id)?'disabled':'')+'>'+(mine.has(n.id)?'Read':'Mark as read')+'</button>'+(profile.role==="admin"?' <span class="cc-muted">'+(counts.get(n.id)||0)+' readers</span>':"")+'</div></article>').join("")||'<p class="cc-muted">No active announcements.</p>')+'</div>';
    if(profile.role==="admin"&&$("ccNoticeForm"))$("ccNoticeForm").addEventListener("submit",async ev=>{ev.preventDefault();const exp=$("ccNoticeExpiry").value;const {error}=await db.from("announcements").insert({title:$("ccNoticeTitle").value.trim(),body:$("ccNoticeBody").value.trim(),is_urgent:$("ccNoticeUrgent").checked,expires_at:exp?new Date(exp+"T23:59:59").toISOString():null,created_by:currentUser.id});if(error){toast(error.message,true);return}toast("Announcement published.");loadNotices();});
  }
  async function markAnnouncementRead(id){const {error}=await db.from("announcement_reads").upsert({announcement_id:id,user_id:currentUser.id},{onConflict:"announcement_id,user_id"});if(error){toast(error.message,true);return}await loadNotices();}
  async function loadServiceStatus(){
    const host=$("statuspageContent");if(!host)return;
    const {data,error}=await db.from("service_status").select("*").order("service_name");
    if(error){host.innerHTML='<p class="cc-muted">Service status unavailable: '+esc(error.message)+'</p>';return}
    const form=profile.role==="admin"?'<div class="cc-panel"><h3>Update campus service</h3><form id="ccServiceStatusForm" class="cc-form"><input id="ccServiceName" required maxlength="100" placeholder="Service name (Wi-Fi, Library…)"><select id="ccServiceState"><option>Operational</option><option>Degraded</option><option>Outage</option><option>Maintenance</option></select><textarea id="ccServiceDetails" maxlength="500" placeholder="Optional status details"></textarea><button class="btn btn-primary">Save status</button></form></div>':"";
    host.innerHTML=form+'<div class="cc-panel"><h3>Campus service status</h3>'+((data||[]).map(x=>'<div class="cc-row"><div><b>'+esc(x.service_name)+'</b><small class="cc-muted">'+esc(x.details||"")+' · Updated '+dateTime(x.updated_at)+'</small></div><span class="cc-tag">'+esc(x.status)+'</span></div>').join("")||'<p class="cc-muted">No service statuses published yet.</p>')+'</div>';
    if(profile.role==="admin"&&$("ccServiceStatusForm"))$("ccServiceStatusForm").addEventListener("submit",async ev=>{ev.preventDefault();const service_name=$("ccServiceName").value.trim(),status=$("ccServiceState").value,details=$("ccServiceDetails").value.trim()||null;const {error}=await db.from("service_status").upsert({service_name,status,details,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"service_name"});if(error){toast(error.message,true);return}toast("Service status updated.");await loadServiceStatus();});
  }
  function setOverviewToolbarVisibility(view){
    // Preferences are available from the persistent Settings menu on every page.
    mountSettingsMenu();
  }
  function syncRoleNavigation(){
    const role=profile?.role||"";
    const allowed={
      overview:["student","staff","admin","employer"],
      marketplace:["student"],mywork:["student"],employerhome:["employer"],employerjobs:["employer"],employerapplicants:["employer"],marketplaceadmin:["admin"],
      tickets:["student","staff","admin"],
      profile:["student","staff","admin","employer"],
      services:["student"],
      knowledge:["student"],
      management:["admin"],
      performance:["staff","admin"],
      analytics:["admin"],
      emergency:["staff","admin"],
      datatools:["admin"],
      lostfound:["student","staff","admin"],
      notices:["student","staff","admin"],
      statuspage:["student","staff","admin"]
    };
    document.querySelector(".help-card")?.classList.toggle("hidden",role==="admin");
    document.querySelectorAll("[data-view]").forEach(el=>{
      const view=el.dataset.view;
      if(allowed[view])el.classList.toggle("hidden",!allowed[view].includes(role));
    });
    document.querySelectorAll("[data-cc-view]").forEach(el=>{
      const view=el.dataset.ccView,roles=allowed[view]||[];
      el.classList.toggle("hidden",!roles.includes(role));
    });
    document.querySelectorAll(".admin-only").forEach(el=>el.classList.toggle("hidden",role!=="admin"));
    document.querySelectorAll(".staff-admin-only").forEach(el=>el.classList.toggle("hidden",!["staff","admin"].includes(role)));
    document.querySelectorAll(".student-only").forEach(el=>el.classList.toggle("hidden",role!=="student"));
    document.querySelectorAll(".staff-only").forEach(el=>el.classList.toggle("hidden",role!=="staff"));
    setOverviewToolbarVisibility(document.querySelector(".page:not(.hidden)")?.id?.replace(/Page$/,"")||"overview");
  }
  function showCcView(view){
    const role=profile?.role||"";
    const allowed={marketplace:["student"],mywork:["student"],employerhome:["employer"],employerjobs:["employer"],employerapplicants:["employer"],marketplaceadmin:["admin"],services:["student"],knowledge:["student"],performance:["staff","admin"],analytics:["admin"],lostfound:["student","staff","admin"],notices:["student","staff","admin"],emergency:["staff","admin"],statuspage:["student","staff","admin"],datatools:["admin"]};
    if(allowed[view]&&!allowed[view].includes(role)){toast("You do not have permission to open this section.",true);return}
    document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
    $(view+"Page").classList.remove("hidden");
    document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active",n.dataset.ccView===view));
    $("pageTitle").textContent=({marketplace:"Find Work",mywork:"My Work",employerhome:"Business Profile",employerjobs:"Post & Manage Jobs",employerapplicants:"Applicants & Work",marketplaceadmin:"Marketplace Review",performance:"Staff performance",analytics:"Admin analytics",lostfound:"Lost & Found",notices:"Notice board",emergency:"Emergency queue",statuspage:"Service status",datatools:"Data tools"})[view];
    $("pageEyebrow").textContent="CAMPUS OPERATIONS";
    $("sidebar").classList.remove("open");
    syncRoleNavigation();
    setOverviewToolbarVisibility(view);
    if(view==="marketplace"||view==="mywork"||view==="employerhome"||view==="employerjobs"||view==="employerapplicants"||view==="marketplaceadmin")document.dispatchEvent(new CustomEvent("campusconnect:employment-view",{detail:{view}}));if(view==="performance")renderPerformance();if(view==="analytics"){renderAnalytics();loadRecurringIssues();loadCsatAnalytics();}if(view==="lostfound")loadLostFound();if(view==="notices")loadNotices();if(view==="emergency")renderEmergencyQueue();if(view==="statuspage")loadServiceStatus();if(view==="datatools"){renderDataTools();loadAdminLogs();}
  }
  async function init(){
    if(!db||!profile)return;
    if(!cc.ready){cc.ready=true;addWorkspace();}
    syncRoleNavigation();
    setOverviewToolbarVisibility("overview");
    let pref=localStorage.getItem("campusconnect-theme");if(!pref){pref="light";localStorage.setItem("campusconnect-theme","light")}document.body.classList.toggle("cc-dark",pref==="dark");
    await Promise.all([loadNotifications(),loadCanned(),loadReferenceData(),loadTicketTemplates()]);
    await applyLanguage(currentLanguage);improveAccessibility();
    if(!localStorage.getItem("campusconnect-tour-complete"))startGuidedTour(false);
    if(profile.role==="staff")await loadMyStaffStatus();if(profile.role==="admin"){await renderAvailabilityAdmin();await renderScheduleAdmin();renderTicketTemplateAdmin();await loadRecurringIssues();}
    renderAdvancedQueue();
    if(!$("ccSlaSummary")){
      const card=document.createElement("article");card.id="ccSlaSummary";card.className="stat-card staff-admin-only";
      card.innerHTML='<div class="stat-top"><span>Overdue tickets</span><span class="stat-icon amber">◷</span></div><strong id="ccOverdueCount">0</strong><small class="muted">Past SLA deadline</small>';
      document.querySelector(".stats-grid").appendChild(card);
    }
    if(roleStaff())await escalateOverdue();
    if(!cc.interval)cc.interval=setInterval(()=>{if(!profile||!currentUser)return;renderQueueWithSla();const n=tickets.filter(t=>active(t)&&t.sla_deadline&&new Date(t.sla_deadline)<new Date()).length;if($("ccOverdueCount"))$("ccOverdueCount").textContent=n;},60000);
    let noticeWidget=$("ccNoticeWidget");
    if(!noticeWidget){noticeWidget=document.createElement("article");noticeWidget.id="ccNoticeWidget";noticeWidget.className="cc-panel";document.querySelector("#overviewPage .dashboard-grid")?.after(noticeWidget);}
    noticeWidget.innerHTML="<h3>Campus notices</h3><p class='cc-muted'>Loading announcements…</p>";
    db.from("announcements").select("id,title,body,is_urgent,created_at").order("created_at",{ascending:false}).limit(3).then(({data,error})=>{
      if(!error)noticeWidget.innerHTML="<h3>Campus notices</h3>"+((data||[]).map(n=>"<article class='cc-notice "+(n.is_urgent?"urgent":"")+"'><b>"+esc(n.title)+(n.is_urgent?" · URGENT":"")+"</b><p>"+esc(n.body)+"</p></article>").join("")||"<p class='cc-muted'>No current announcements.</p>")+"<button class='text-button' data-cc-view='notices'>View all notices →</button>";
    });
    if(cc.channel){db.removeChannel(cc.channel);cc.channel=null;}
    cc.channel=db.channel("campusconnect-notifications-"+currentUser.id).on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"user_id=eq."+currentUser.id},()=>loadNotifications()).subscribe();
    if(!cc.eventsBound){
    document.addEventListener("click",async e=>{
      const view=e.target.closest("[data-cc-view]");if(view){showCcView(view.dataset.ccView);return}
      if(e.target.closest("#ccNotificationBell")){notificationPanel();return}
      if(e.target.closest("#ccMarkAll")){await markAllRead();return}
      const n=e.target.closest("[data-cc-notification]");if(n){const id=n.dataset.ccNotification;const {error}=await db.from("notifications").update({is_read:true}).eq("id",id);if(!error){await loadNotifications();notificationPanel()}return}
      if(e.target.closest("#ccThemeToggle")){document.body.classList.toggle("cc-dark");localStorage.setItem("campusconnect-theme",document.body.classList.contains("cc-dark")?"dark":"light");return}
      if(e.target.closest("#ccLanguageToggle")){applyLanguage(currentLanguage==="en"?"hi":"en");return}
      if(e.target.closest("#ccStartTour")){startGuidedTour();return}
      if(e.target.closest("#ccAddNote")){addInternalNote();return}
      if(e.target.closest("#ccReopenTicket")){reopenSelected();return}
      if(e.target.closest("#ccAddCanned")){addCanned();return}
      const ce=e.target.closest("[data-cc-category-edit]");if(ce){const item=ccCategories.find(x=>x.id===ce.dataset.ccCategoryEdit);if(item){const name=prompt("Rename category",item.name);if(name&&name.trim()){const {error}=await db.from("ticket_categories").update({name:name.trim()}).eq("id",item.id);if(error)toast(error.message,true);else{toast("Category renamed.");await loadReferenceData();}}}return}
      const le=e.target.closest("[data-cc-location-edit]");if(le){const item=ccLocations.find(x=>x.id===le.dataset.ccLocationEdit);if(item){const label=prompt("Update location label",item.label||"");if(label!==null){const {error}=await db.from("campus_locations").update({label:label.trim()||null}).eq("id",item.id);if(error)toast(error.message,true);else{toast("Location label updated.");await loadReferenceData();}}}return}
      const ct=e.target.closest("[data-cc-category-toggle]");if(ct){const item=ccCategories.find(x=>x.id===ct.dataset.ccCategoryToggle);if(item)await toggleReference("ticket_categories",item.id,item.is_active);return}
      const lt=e.target.closest("[data-cc-location-toggle]");if(lt){const item=ccLocations.find(x=>x.id===lt.dataset.ccLocationToggle);if(item)await toggleReference("campus_locations",item.id,item.is_active);return}
      const scheduleDelete=e.target.closest("[data-cc-schedule-delete]");if(scheduleDelete){deleteStaffSchedule(scheduleDelete.dataset.ccScheduleDelete);return}
      const readNotice=e.target.closest("[data-cc-announcement-read]");if(readNotice){markAnnouncementRead(readNotice.dataset.ccAnnouncementRead);return}
      const templateToggle=e.target.closest("[data-cc-template-toggle]");if(templateToggle){toggleTicketTemplate(templateToggle.dataset.ccTemplateToggle);return}
      const voice=e.target.closest("[data-voice-lang]");if(voice){startVoiceInput(voice.dataset.voiceLang);return}
      if(e.target.closest("#ccPrintTicket")){window.print();return}
      if(e.target.closest("#ccCopyTicketLink")){const url=new URL(window.location.href);url.searchParams.set("ticket",selectedTicket.id);if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url.toString()).then(()=>toast("Internal ticket link copied.")).catch(()=>prompt("Copy ticket link",url.toString()));else prompt("Copy ticket link",url.toString());return}
      if(e.target.closest("#ccMergeTicket")){mergeSelectedTicket();return}
      if(e.target.closest("#ccExportCsv")){exportCsv();return}
      if(e.target.closest("#ccExportJson")){exportCampusData("json");return}
      if(e.target.closest("#ccExportAllCsv")){exportCampusData("csv");return}
      if(e.target.closest("#ccImportTickets")){$("ccImportCsv").click();return}
    });
    document.addEventListener("change",e=>{
      if(e.target.id==="ccImportCsv"){importTicketCsv(e.target.files[0]);return}
      if(e.target.id==="ticketTemplate"){applyTicketTemplate(e.target.value);return}
      if(e.target.id==="ccStaffStatus"){saveMyStaffStatus(e.target.value);return}
      if(e.target.id==="ccCannedSelect"){const item=cc.canned.find(x=>x.id===e.target.value);if(item){const box=$("ticketCommentInput");box.value=(box.value?box.value+"\n\n":"")+item.body;box.focus();e.target.value=""}}
    });
    document.addEventListener("input",e=>{if(["ticketSearch","statusFilter","priorityFilter"].includes(e.target.id))renderQueueWithSla();if(["ticketTitle","ticketDescription"].includes(e.target.id))updateFaqSuggestions();if(e.target.id==="ticketLocationSearch")filterLocationOptions(e.target.value)});
    cc.eventsBound=true;
    }
    if(!cc.hooksBound){
    const origOpen=openTicket;
    openTicket=async function(id){
      await origOpen(id);
      const t=tickets.find(x=>String(x.id)===String(id));if(!t)return;
      const can=roleStaff();
      const box=document.createElement("section");box.className="cc-panel";
      box.innerHTML='<h3>Service controls</h3><div class="cc-row"><div><b>SLA deadline</b><p>'+dateTime(t.sla_deadline)+' · '+renderSla(t)+'</p></div>'+(t.escalated?'<span class="cc-tag">Escalated</span>':"")+'</div>'+
      (can?'<div class="cc-row"><div><b>Internal staff notes</b><p>Visible to staff and administrators only.</p></div></div><div id="ccNotesList"><p class="cc-muted">Loading notes…</p></div><textarea id="ccInternalNote" maxlength="3000" placeholder="Add a private internal note" style="width:100%;border:1px solid var(--line);border-radius:8px;padding:10px"></textarea><button class="btn btn-primary" id="ccAddNote" type="button">Save internal note</button><div class="cc-row"><b>Manage saved replies</b></div><select id="ccCannedSelect" style="width:100%;padding:9px;border:1px solid var(--line);border-radius:8px"><option value="">Insert a saved response…</option></select>'+(profile.role==="admin"?'<div class="cc-form"><input id="ccCannedTitle" placeholder="New response title"><textarea id="ccCannedBody" placeholder="Response text"></textarea><button class="btn btn-quiet" type="button" id="ccAddCanned">Save canned response</button></div>':""):"")+
      (profile.role==="student"&&["Resolved","Closed"].includes(t.status)?'<button class="btn btn-primary" id="ccReopenTicket" type="button">Reopen this ticket</button>':"");
      $("detailContent").appendChild(box);
      const printShare=document.createElement("section");printShare.className="cc-panel cc-print-share";printShare.innerHTML='<div class="cc-actions"><button class="btn btn-quiet" id="ccPrintTicket" type="button">Print ticket slip</button>'+(roleStaff()?'<button class="btn btn-primary" id="ccCopyTicketLink" type="button">Copy internal link</button>':"")+'</div><div id="ccTicketQr" class="cc-ticket-qr"></div><small class="cc-muted">Ticket QR code · Sign-in and ticket permissions are still required to view shared tickets.</small>'; $("detailContent").appendChild(printShare);
      ensureQRCode().then(loaded=>{const qr=$("ccTicketQr");if(!loaded||!qr||!qr.isConnected||qr.dataset.rendered==="1")return;const shareUrl=new URL(window.location.href);shareUrl.searchParams.set("ticket",t.id);new QRCode(qr,{text:shareUrl.toString(),width:128,height:128});qr.dataset.rendered="1"});

      if(profile.role==="admin"){
        const {data:mergeTargets,error:mergeError}=await db.from("tickets").select("id,ticket_no,title").neq("id",t.id).is("merged_into",null).order("created_at",{ascending:false}).limit(100);
        if(!mergeError){const mergeBox=document.createElement("div");mergeBox.className="cc-panel";mergeBox.innerHTML='<h3>Merge duplicate ticket</h3><select id="ccMergeTarget" style="width:100%;padding:9px;border:1px solid var(--line);border-radius:8px"><option value="">Choose destination ticket</option>'+(mergeTargets||[]).map(x=>'<option value="'+x.id+'">'+esc(x.ticket_no)+' · '+esc(x.title)+'</option>').join("")+'</select><button class="btn btn-primary" id="ccMergeTicket" type="button">Merge into selected ticket</button><p class="cc-muted">This ticket will be closed and linked to the destination; the original record is retained.</p>';$("detailContent").appendChild(mergeBox);}
      }
      if(can){loadInternalNotes(t.id);loadCanned();}
    };
    const originalGo=goView;
    goView=function(v){
      const role=profile?.role||"";
      const allowed={overview:["student","staff","admin"],tickets:["student","staff","admin"],services:["student","admin"],profile:["student","staff","admin"],knowledge:["student","staff","admin"],management:["admin"],performance:["staff","admin"],analytics:["admin"],lostfound:["student","staff","admin"],notices:["student","staff","admin"],emergency:["staff","admin"],statuspage:["student","staff","admin"],datatools:["admin"]};
      if(!allowed[v]||!allowed[v].includes(role)){toast("You do not have permission to open this section.",true);return}
      if(["performance","analytics","lostfound","notices","emergency","statuspage","datatools"].includes(v)){showCcView(v);return}
      originalGo(v);syncRoleNavigation();setOverviewToolbarVisibility(v);if(languageDictionary&&Object.keys(languageDictionary).length)applyLanguage(currentLanguage);
    };
    const oldRender=renderTicketTable;
    renderTicketTable=function(){oldRender();renderQueueWithSla()};
    const oldLoad=loadTickets;
    loadTickets=async function(){addSkeletons();await oldLoad();renderQueueWithSla();if($("performancePage")&&!$("performancePage").classList.contains("hidden"))renderPerformance();if($("emergencyPage")&&!$("emergencyPage").classList.contains("hidden"))renderEmergencyQueue();};
    cc.hooksBound=true;
    }
  }
  let lastClientErrorAt=0;
  function persistClientError(message,stack){
    if(!db||!currentUser||Date.now()-lastClientErrorAt<10000)return;lastClientErrorAt=Date.now();
    db.from("error_logs").insert({user_id:currentUser.id,error:String(message||"Unknown client error").slice(0,2000),stack:String(stack||"").slice(0,8000),url:location.href}).then(({error})=>{if(error)console.warn("Could not persist client error:",error.message)});
  }
  window.addEventListener("error",event=>persistClientError(event.message,event.error?.stack));
  window.addEventListener("unhandledrejection",event=>persistClientError(event.reason?.message||event.reason,event.reason?.stack));
  const oldEnter=enterWorkspace;
  enterWorkspace=async function(){await oldEnter();try{await init();document.dispatchEvent(new Event("campusconnect:workspace-ready"))}catch(e){console.error("CampusConnect enhancements:",e);toast("Some new dashboard tools could not load. Run the combined SQL migration.",true)}};
  if(profile)setTimeout(init,0);
})();