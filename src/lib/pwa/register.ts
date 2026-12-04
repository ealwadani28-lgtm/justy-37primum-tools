import { refuseWorker } from './guards';
export async function setupOffline() {
 if(!('serviceWorker' in navigator))return;
 const refused=refuseWorker(location.hostname,import.meta.env.PROD,window.self!==window.top,new URLSearchParams(location.search).get('sw')==='off');
 const matching=(r:ServiceWorkerRegistration)=>[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).origin===location.origin&&new URL(w.scriptURL).pathname==='/sw.js');
 if(refused){const registrations=await navigator.serviceWorker.getRegistrations();await Promise.all(registrations.filter(matching).map(r=>r.unregister()));return;}
 const registration=await navigator.serviceWorker.register('/sw.js',{scope:'/'});
 void registration.update();
 // Only cache public local tool pages, never auth, server responses, private data or files.
 if(!/^\/(?:$|tools\/[a-z0-9-]+\/?$|about\/?$|privacy\/?$|terms\/?$)/.test(location.pathname))return;
 try{const cache=await caches.open(`workbox-runtime-${registration.scope}`);if(!(await cache.match(location.pathname)))await cache.add(location.pathname);}catch{}
}
