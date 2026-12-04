const vendor=/(?:\.lovable\.app|\.gpt-eng\.com|\.gptengineer\.run)$/;
export function refuseWorker(hostname:string,production:boolean,iframe:boolean,disabled:boolean) {
 const host=hostname.toLowerCase(),label=host.split('.')[0]??'';
 return !production||iframe||disabled||(/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)&&vendor.test(host))||(/^project--.+-dev$/.test(label)&&vendor.test(host))||['lovableproject.com','lovableproject-dev.com','beta.lovable.dev'].some(domain=>host===domain||host.endsWith('.'+domain));
}
