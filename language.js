/* CampusConnect bilingual interface: English / Hindi for Student, Employer and Admin. */
(function(){
  const translations={
    "Overview":"अवलोकन","My Profile":"मेरी प्रोफ़ाइल","Sign out":"लॉग आउट","Workspace ready":"वर्कस्पेस तैयार है",
    "Welcome to CampusConnect":"CampusConnect में आपका स्वागत है","Your next opportunity starts here.":"आपका अगला अवसर यहीं से शुरू होता है।",
    "A BETTER WAY TO CONNECT":"जुड़ने का बेहतर तरीका","Talent meets opportunity.":"प्रतिभा को अवसर से जोड़ें।",
    "Students can apply for opportunities for free. Employers can publish projects and internships, review applicants and manage delivery.":"छात्र निःशुल्क अवसरों के लिए आवेदन कर सकते हैं। नियोक्ता प्रोजेक्ट और इंटर्नशिप प्रकाशित कर सकते हैं, आवेदनों की समीक्षा कर सकते हैं और काम का प्रबंधन कर सकते हैं।",
    "Student registration":"छात्र पंजीकरण","Free":"निःशुल्क","No student signup fee":"छात्रों के लिए कोई पंजीकरण शुल्क नहीं",
    "Opportunity types":"अवसरों के प्रकार","Projects, part-time & internships":"प्रोजेक्ट, पार्ट-टाइम और इंटर्नशिप",
    "Employer access":"नियोक्ता की पहुँच","Verified":"सत्यापित","Business review before hiring":"भर्ती से पहले व्यवसाय की जाँच",
    "Getting started":"शुरुआत करें","Choose a section from the left navigation. Your role-specific tools will appear here after your account is loaded.":"बाईं ओर दिए गए मेन्यू से अनुभाग चुनें। आपका खाता लोड होने के बाद भूमिका के अनुसार टूल यहाँ दिखाई देंगे।",
    "Manage your account details.":"अपने खाते की जानकारी प्रबंधित करें।","Full name":"पूरा नाम","Email":"ईमेल","Account role":"खाते की भूमिका","Save profile":"प्रोफ़ाइल सेव करें",
    "Sign in to your account":"अपने खाते में लॉग इन करें","Access your work and business dashboard.":"अपने काम और व्यवसाय डैशबोर्ड तक पहुँचें।",
    "Create your account":"अपना खाता बनाएँ","Register as a student or submit a complete employer verification request.":"छात्र के रूप में पंजीकरण करें या नियोक्ता सत्यापन अनुरोध भेजें।",
    "Email address or username":"ईमेल पता या यूज़रनेम","Email address":"ईमेल पता","Password":"पासवर्ड","Confirm password":"पासवर्ड की पुष्टि करें",
    "Sign in →":"लॉग इन करें →","Create account →":"खाता बनाएँ →","New to CampusConnect?":"CampusConnect पर नए हैं?","Already registered?":"पहले से पंजीकृत हैं?",
    "Create account":"खाता बनाएँ","Sign in":"लॉग इन","Forgot password?":"पासवर्ड भूल गए?",
    "WELCOME TO CAMPUSCONNECT":"CAMPUSCONNECT में आपका स्वागत है","STUDENT • EMPLOYER • OPPORTUNITY":"छात्र • नियोक्ता • अवसर",
    "Work that moves":"ऐसा काम जो आपको","you forward.":"आगे बढ़ाए।","Discover paid projects, internships and flexible work. Businesses find capable student talent in one trusted place.":"सशुल्क प्रोजेक्ट, इंटर्नशिप और लचीले काम खोजें। व्यवसायों को एक भरोसेमंद मंच पर योग्य छात्र प्रतिभाएँ मिलती हैं।",
    "Find Work":"काम खोजें","Govt & Private Jobs":"सरकारी और निजी नौकरियाँ","My Work":"मेरा काम",
    "Employer Dashboard":"नियोक्ता डैशबोर्ड","Post & Manage Jobs":"नौकरी पोस्ट और प्रबंधित करें","Applicants & Work":"आवेदक और काम",
    "Invoices & Fees":"बिल और शुल्क","Marketplace Review":"मार्केटप्लेस समीक्षा","Manage Recruitment":"भर्ती प्रबंधित करें",
    "Available work":"उपलब्ध काम","No student registration fee. Compensation shown is the employer-proposed amount.":"छात्र पंजीकरण निःशुल्क है। दिखाई गई राशि नियोक्ता द्वारा प्रस्तावित है।",
    "Apply":"आवेदन करें","Loading available work…":"उपलब्ध काम लोड हो रहा है…","No published opportunities are available right now.":"अभी कोई प्रकाशित अवसर उपलब्ध नहीं है।",
    "Government":"सरकारी","Private":"निजी","Search":"खोजें","Filter":"फ़िल्टर","Clear filters":"फ़िल्टर हटाएँ",
    "Application mode":"आवेदन का तरीका","How to apply":"आवेदन कैसे करें","Apply Online":"ऑनलाइन आवेदन करें",
    "Official Website":"आधिकारिक वेबसाइट","Official Notification":"आधिकारिक अधिसूचना","Download Application Form":"आवेदन फॉर्म डाउनलोड करें",
    "Last date":"अंतिम तिथि","Location":"स्थान","Qualification":"योग्यता","Eligibility":"पात्रता","Salary":"वेतन","Vacancies":"रिक्तियाँ",
    "Publish":"प्रकाशित करें","Draft":"ड्राफ्ट","Closed":"बंद","Save":"सेव करें","Cancel":"रद्द करें","Edit":"संपादित करें","Delete":"हटाएँ",
    "No recruitment notices are available right now.":"अभी भर्ती की कोई सूचना उपलब्ध नहीं है।",
    "Account role needs review":"खाते की भूमिका की समीक्षा आवश्यक है",
    "The former Staff role is not part of the Student Employment Platform. Please contact the CampusConnect administrator to confirm the correct Student or Employer access before using this platform.":"पुरानी Staff भूमिका अब Student Employment Platform का हिस्सा नहीं है। इस प्लेटफ़ॉर्म का उपयोग करने से पहले सही Student या Employer पहुँच की पुष्टि के लिए CampusConnect एडमिन से संपर्क करें।",
    "Employer account request pending":"नियोक्ता खाते का अनुरोध लंबित है",
    "Your account remains a Student account until an administrator approves your Employer request.":"एडमिन द्वारा नियोक्ता अनुरोध स्वीकृत किए जाने तक आपका खाता Student ही रहेगा।"
  };
  const reverse=Object.fromEntries(Object.entries(translations).map(([en,hi])=>[hi,en]));
  let language=localStorage.getItem("cc-language")==="hi"?"hi":"en";
  const exact=(s)=>language==="hi"?(translations[s]||s):(reverse[s]||s);
  function translateText(node){
    const original=node.nodeValue;
    if(!original||!original.trim())return;
    const leading=original.match(/^\s*/)?.[0]||"", trailing=original.match(/\s*$/)?.[0]||"";
    const core=original.trim();
    const translated=exact(core);
    if(translated!==core)node.nodeValue=leading+translated+trailing;
  }
  function translateElement(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(translateText);
    if(root.nodeType===1){
      ["placeholder","title","aria-label"].forEach(attr=>{
        if(root.hasAttribute(attr)){const v=root.getAttribute(attr),t=exact(v);if(t!==v)root.setAttribute(attr,t);}
      });
      root.querySelectorAll?.("[placeholder],[title],[aria-label]").forEach(el=>["placeholder","title","aria-label"].forEach(attr=>{
        if(el.hasAttribute(attr)){const v=el.getAttribute(attr),t=exact(v);if(t!==v)el.setAttribute(attr,t);}
      }));
    }
  }
  function apply(){
    document.documentElement.lang=language==="hi"?"hi":"en";
    document.body.dataset.language=language;
    translateElement(document.body);
    const button=document.getElementById("ccLanguageToggle");
    if(button){button.textContent=language==="hi"?"हिंदी ✓":"English ✓";button.setAttribute("aria-label",language==="hi"?"Switch to English":"हिंदी में बदलें");}
  }
  function setLanguage(next){
    language=next==="hi"?"hi":"en";
    localStorage.setItem("cc-language",language);
    // Restore the page before translating to prevent mixed-language toggles.
    location.reload();
  }
  document.addEventListener("click",e=>{
    const btn=e.target.closest("[data-cc-language]");
    if(btn){setLanguage(btn.dataset.ccLanguage);return;}
  });
  const observer=new MutationObserver(records=>records.forEach(record=>{
    record.addedNodes.forEach(node=>{if(node.nodeType===3)translateText(node);else if(node.nodeType===1)translateElement(node);});
    if(record.type==="characterData")translateText(record.target);
  }));
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  apply();
  window.CampusConnectLanguage={get:()=>language,set:setLanguage};
})();