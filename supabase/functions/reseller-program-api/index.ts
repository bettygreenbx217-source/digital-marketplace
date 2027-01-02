import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TOKENS=[Deno.env.get("TELEGRAM_BOT_TOKEN_SHOPNIGERIA")??"",Deno.env.get("TELEGRAM_BOT_TOKEN")??""].filter(Boolean);
const ADMIN_ID="8250238899";
const URL=Deno.env.get("SUPABASE_URL")??"https://khqecvuauvsrqvmebsae.supabase.co";
const KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??Deno.env.get("PLUGMARKET_SERVICE_ROLE_KEY")??"";
const origins=new Set(["https://digital-marketplace-topaz-ten.vercel.app","https://digital-marketplace-topaz.vercel.app"]);
const cors=(origin:string)=>({"Access-Control-Allow-Origin":origins.has(origin)?origin:"https://digital-marketplace-topaz-ten.vercel.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const reply=(body:unknown,status=200,origin="")=>new Response(JSON.stringify(body),{status,headers:{...cors(origin),"Content-Type":"application/json"}});
const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v)).map(x=>x.toString(16).padStart(2,"0")).join("");
async function hmac(key:ArrayBuffer|Uint8Array,value:string){const k=await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return crypto.subtle.sign("HMAC",k,new TextEncoder().encode(value));}
async function authorized(raw:string){
 if(!raw||raw.length>8192||!TOKENS.length)return false;
 const p=new URLSearchParams(raw),hash=p.get("hash")??"",date=Number(p.get("auth_date"));
 if(!/^[a-f0-9]{64}$/i.test(hash)||!Number.isFinite(date)||Math.abs(Date.now()/1000-date)>86400)return false;
 const check=[...p.entries()].filter(([k])=>k!=="hash").sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
 try{const u=JSON.parse(p.get("user")??"{}");if(String(u.id??"")!==ADMIN_ID)return false;}catch{return false;}
 for(const token of TOKENS){const secret=await hmac(new TextEncoder().encode("WebAppData"),token);const actual=hex(await hmac(secret,check));if(actual.length===hash.length){let diff=0;for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^hash.toLowerCase().charCodeAt(i);if(!diff)return true;}}
 return false;
}
async function db(path:string,method="GET",body?:unknown,prefer="return=representation"){
 if(!KEY)throw new Error("Reseller admin service is not configured.");
 const r=await fetch(URL+"/rest/v1/"+path,{method,headers:{apikey:KEY,Authorization:"Bearer "+KEY,"Content-Type":"application/json",Prefer:prefer},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const raw=await r.text();if(!r.ok)throw new Error("Database request failed ("+r.status+"): "+raw.slice(0,200));return raw?JSON.parse(raw):[];
}
const id=(v:unknown)=>{const s=String(v??"");if(!/^[0-9a-f-]{36}$/i.test(s))throw new Error("Invalid record ID.");return s;};
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")??"";
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(origin)});
 if(req.method!=="POST")return reply({error:"Method not allowed."},405,origin);
 if(origin&&!origins.has(origin))return reply({error:"Origin not allowed."},403,origin);
 try{
  const input=await req.json();if(!(await authorized(String(input.initData??""))))return reply({error:"Open the admin dashboard from the official PlugMarket admin bot to continue."},401,origin);
  let data:unknown;
  switch(String(input.action??"")){
   case "resellers_load":{
    const applications=await db("growth_applications?select=id,user_id,full_name,business_name,email,phone,details,status,created_at&application_type=eq.reseller&order=created_at.desc&limit=200");
    data={applications};break;
   }
   case "reseller_application_update":{
    const status=String(input.status??"");if(!["reviewing","approved","rejected"].includes(status))throw new Error("Invalid application status.");
    const applicationId=id(input.id);
    const rows=await db("growth_applications?id=eq."+applicationId+"&application_type=eq.reseller&select=id,user_id,full_name,business_name,status");
    const application=rows[0];
    if(!application)throw new Error("Reseller application was not found.");
    if(!application.user_id)throw new Error("This application has no linked user account.");
    const userId=id(application.user_id);
    data=await db("growth_applications?id=eq."+applicationId,"PATCH",{status});
    if(status==="approved"){
     const displayName=String(application.full_name||application.business_name||"PlugMarket Reseller").trim();
     const code="PM-"+userId.replace(/-/g,"").slice(0,8).toUpperCase();
     await db("reseller_accounts?on_conflict=user_id","POST",{user_id:userId,application_id:applicationId,reseller_code:code,display_name:displayName,status:"approved",approved_at:new Date().toISOString()},"resolution=merge-duplicates,return=representation");
     const storeName=(String(application.business_name||application.full_name||"PlugMarket").trim()+" Store").slice(0,80);
     const base=storeName.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"plugmarket-store";
     const slug=base+"-"+userId.replace(/-/g,"").slice(0,6);
     await db("reseller_stores?on_conflict=reseller_id","POST",{reseller_id:userId,store_name:storeName,slug,is_published:false},"resolution=ignore-duplicates,return=representation");
    }else if(status==="rejected"){
     await db("reseller_accounts?user_id=eq."+userId,"PATCH",{status:"rejected"});
     await db("reseller_stores?reseller_id=eq."+userId,"PATCH",{is_published:false});
    }
    break;
   }
   case "reseller_product_update":{
    const product_id=id(input.product_id),commission_ngn=Number(input.commission_ngn),is_available=Boolean(input.is_available);
    if(!Number.isFinite(commission_ngn)||commission_ngn<0)throw new Error("Enter a valid fixed commission.");
    data=await db("reseller_products?on_conflict=product_id","POST",{product_id,commission_ngn,is_available},"resolution=merge-duplicates,return=representation");break;
   }
   case "reseller_payout_update":{
    const status=String(input.status??"");if(!["paid","rejected"].includes(status))throw new Error("Invalid payout decision.");
    data=await db("reseller_payout_requests?id=eq."+id(input.id),"PATCH",{status,admin_note:String(input.admin_note??"").slice(0,500)});break;
   }
   default:return reply({error:"Unknown reseller admin action."},400,origin);
  }
  return reply({data},200,origin);
 }catch(e){return reply({error:e instanceof Error?e.message:"Reseller request failed."},400,origin);}
});
