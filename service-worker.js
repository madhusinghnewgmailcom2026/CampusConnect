const CACHE_NAME="campusconnect-v26";
const CORE=[
  "./",
  "./index.html",
  "./styles.css",
  "./job-details.css",
  "./app.js",
  "./employment.js",
  "./language.js",
  "./job-details.js",
  "./verify-certificate.html",
  "./manifest.webmanifest",
  "./campusconnect-icon.svg"
];

self.addEventListener("install",event=>event.waitUntil(
  caches.open(CACHE_NAME)
    .then(cache=>cache.addAll(CORE))
    .then(()=>self.skipWaiting())
));

self.addEventListener("activate",event=>event.waitUntil(
  caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith("campusconnect-")&&key!==CACHE_NAME).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim())
));

self.addEventListener("fetch",event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  const isNavigation=request.mode==="navigate";
  event.respondWith((async()=>{
    const cached=await caches.match(request);
    if(!isNavigation&&cached)return cached;
    try{
      const response=await fetch(request);
      if(response.ok){
        const copy=response.clone();
        caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));
      }
      return response;
    }catch(error){
      if(cached)return cached;
      if(isNavigation)return (await caches.match("./index.html"))||Response.error();
      return Response.error();
    }
  })());
});
