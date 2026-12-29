import { createClient } from "https://esm.sh/@supabase/supabase-js@2.90.1";

const SUPABASE_URL = "https://melylwtanscvlaqfovte.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_h3yMEQfi9zaTamM69LcsRg_s83PLG-t";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let report = null;
let map = null;
let pins = null;

const el = (id) => document.getElementById(id);
const safe = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const source = (url, label) => {
  try { const u = new URL(url); if (!["http:","https:"].includes(u.protocol)) return safe(label || "Source");
    return '<a href="' + safe(u.href) + '" target="_blank" rel="noopener noreferrer">' + safe(label || "Source") + '</a>';
  } catch { return safe(label || "—"); }
};
function status(message) {
  if (el("reportMessage")) el("reportMessage").textContent = message;
  if (el("reportStatus")) el("reportStatus").textContent = message;
}
function countRows(obj, target) {
  const entries = Object.entries(obj || {});
  el(target).innerHTML = entries.length ? entries.map(([k,v]) => '<div class="row"><span>'+safe(k)+'</span><b>'+safe(v)+'</b></div>').join("") : '<span class="muted">No saved records yet.</span>';
}
function downloadCSV(rows, filename) {
  if (!rows?.length) { alert("No saved records available for this export."); return; }
  const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const csv = [headers, ...rows.map(row => headers.map(h => {
    const value = row[h];
    return typeof value === "object" && value !== null ? JSON.stringify(value) : value ?? "";
  }))].map(row => row.map(value => '"' + String(value).replace(/"/g,'""') + '"').join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff"+csv], {type:"text/csv;charset=utf-8"}));
  const a = document.createElement("a"); a.href=url; a.download=filename; a.click(); URL.revokeObjectURL(url);
}
window.exportCSV = (kind) => {
  if (!report) return alert("Generate the report first.");
  downloadCSV(kind === "vendors" ? report.vendors : report.leads, "indianmall-"+kind+"-report.csv");
};
window.exportJSON = () => {
  if (!report) return alert("Generate the report first.");
  const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="indianmall-full-report.json";a.click();URL.revokeObjectURL(url);
};
window.renderVendors = () => {
  if (!report) return;
  const q=(el("vendorSearch")?.value||"").toLowerCase();
  const rows=report.vendors.filter(v=>[v.business_name,v.category,v.city,v.locality,v.phone].some(x=>String(x||"").toLowerCase().includes(q)));
  el("vendorRows").innerHTML=rows.length ? rows.slice(0,500).map(v=>'<tr><td><b>'+safe(v.business_name)+'</b><br><span class="muted">'+safe(v.business_type||"")+'</span></td><td>'+safe(v.category||"—")+'</td><td>'+safe([v.locality,v.city].filter(Boolean).join(", "))+'</td><td>'+(v.phone?'<a href="tel:'+safe(v.phone)+'">'+safe(v.phone)+'</a>':"—")+'</td><td>'+safe(v.verification_status)+'</td><td>'+source(v.source_url,v.source_name)+'</td></tr>').join("") : '<tr><td colspan="6">No matching saved vendors.</td></tr>';
};
function drawMap(vendors) {
  const node=el("map"); if(!node || !window.L) return;
  if(!map){map=L.map(node).setView([20,79],6);L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map);pins=L.layerGroup().addTo(map);}
  pins.clearLayers();
  const located=vendors.filter(v=>v.latitude!==null&&v.longitude!==null&&Number.isFinite(Number(v.latitude))&&Number.isFinite(Number(v.longitude)));
  located.forEach(v=>L.marker([Number(v.latitude),Number(v.longitude)]).bindPopup("<b>"+safe(v.business_name)+"</b><br>"+safe(v.category||"")+"<br>"+safe([v.locality,v.city].filter(Boolean).join(", "))).addTo(pins));
  if(located.length) map.fitBounds(L.latLngBounds(located.map(v=>[Number(v.latitude),Number(v.longitude)])).pad(.15));
  el("mapNote").textContent=located.length+" vendor pins shown from "+vendors.length+" saved records. Records without coordinates are not mapped.";
  setTimeout(()=>map.invalidateSize(),120);
}
window.loadReport = async () => {
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){status("Sign in through Connections to load live database records.");return;}
  status("Loading records securely…");
  const city=el("cityFilter")?.value||"";
  const category=el("categoryFilter")?.value.trim()||"";
  const from=el("fromDate")?.value;
  const to=el("toDate")?.value;
  const filters={city:city||undefined,category:category||undefined,
    from:from?new Date(from+"T00:00:00").toISOString():undefined,
    to:to?new Date(to+"T23:59:59.999").toISOString():undefined};
  const {data,error}=await supabase.functions.invoke("indianmall-report-data",{body:filters});
  if(error){status("Report load failed: "+error.message);return;}
  report=data;
  el("sCities").textContent=data.summary.cities;el("sVendors").textContent=data.summary.vendors;
  el("sVerified").textContent=data.summary.verified_vendors;el("sResearch").textContent=data.summary.research_reports;
  el("rVendors").textContent=data.summary.vendors;el("rLeads").textContent=data.summary.crm_leads;
  el("rJobs").textContent=data.summary.discovery_jobs;el("rTasks").textContent=data.summary.completed_tasks;
  countRows(data.breakdowns.vendors_by_category,"categoryBreakdown");
  countRows(data.breakdowns.leads_by_status,"leadBreakdown");
  const select=el("cityFilter"),old=select.value;
  select.innerHTML='<option value="">All cities</option>'+data.cities.map(c=>'<option value="'+safe(c.name)+'">'+safe(c.name)+'</option>').join("");
  select.value=old;
  window.renderVendors();
  el("researchRows").innerHTML=data.research_reports.length?data.research_reports.map(r=>'<div class="row"><span><b>'+safe(r.report_title)+'</b><br><span class="muted">'+safe(r.city)+', '+safe(r.state)+' · '+safe(new Date(r.created_at).toLocaleDateString())+'</span></span><span class="pill">'+safe(r.confidence)+'</span></div>').join(""):"No saved city research reports yet.";
  el("agentRows").innerHTML=data.agents.map(a=>'<div class="row"><span><b>'+safe(a.name)+'</b><br><span class="muted">'+safe(a.department)+' · '+safe(a.description)+'</span></span><span class="pill">'+safe(a.status)+'</span></div>').join("");
  drawMap(data.vendors);
  const stamp=new Date(data.generated_at).toLocaleString();
  el("reportMeta").textContent="Last refreshed: "+stamp+" · "+data.vendors.length+" vendor records · "+data.leads.length+" CRM leads.";
  status("Live report loaded from the secured database at "+stamp+".");
};
function showWorkspace(isSignedIn) {
  el("authGate").style.display = isSignedIn ? "none" : "grid";
  el("workspace").style.display = isSignedIn ? "block" : "none";
}
window.signIn = async () => {
  const email=el("gateEmail").value.trim(),password=el("gatePassword").value;
  if(!email||!password){el("gateAuthMessage").textContent="Enter founder email and password.";return;}
  el("gateSignIn").disabled=true;
  el("gateAuthMessage").textContent="Signing in securely…";
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  el("gateSignIn").disabled=false;
  if(error){el("gateAuthMessage").textContent="Sign-in failed: "+error.message;return;}
  el("gatePassword").value="";
  el("authBadge").textContent="Signed in";
  showWorkspace(true);
  el("gateAuthMessage").textContent="Authenticated. Loading founder reports…";
  await window.loadReport();
};
window.signOut = async () => {
  await supabase.auth.signOut();report=null;el("authBadge").textContent="Founder sign-in required";
  el("gateAuthMessage").textContent="You have signed out.";
  status("Sign in to load saved data.");showWorkspace(false);
};
el("founderLoginForm").addEventListener("submit",event=>{event.preventDefault();window.signIn();});
document.querySelectorAll("[data-page]").forEach(button=>button.addEventListener("click",()=>{
  document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b===button));
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+button.dataset.page));
  if(button.dataset.page==="map"&&map)setTimeout(()=>map.invalidateSize(),150);
  if(button.dataset.page==="chat")loadChatHistory().catch(e=>{el("chatStatus").textContent="Chat history load failed: "+e.message;});
}));
const {data:{session}}=await supabase.auth.getSession();
showWorkspace(!!session);
if(session){el("authBadge").textContent="Signed in";el("gateAuthMessage").textContent="Existing founder session detected.";await window.loadReport();}

let activeConversationId = null;
let chatAgentId = null;
function addChatBubble(role, content, createdAt = new Date().toISOString()) {
  const wrap = document.createElement("div");
  wrap.className = "chat-bubble " + (role === "user" ? "user" : "assistant");
  const body = document.createElement("div"); body.textContent = content;
  const meta = document.createElement("div"); meta.className = "chat-meta";
  meta.textContent = (role === "user" ? "You" : "INDIANMALL AI") + " · " + new Date(createdAt).toLocaleString();
  wrap.append(body, meta); el("chatMessages").append(wrap);
  el("chatMessages").scrollTop = el("chatMessages").scrollHeight;
}
async function ensureChatConversation(userId) {
  if (activeConversationId) return activeConversationId;
  const {data:agent,error:agentError}=await supabase.from("agents").select("id").eq("name","AI CEO / Chief of Staff").single();
  if(agentError) throw agentError;
  chatAgentId=agent.id;
  const {data:conversation,error}=await supabase.from("agent_conversations").insert({agent_id:chatAgentId,user_id:userId,title:"Founder command chat"}).select("id").single();
  if(error) throw error;
  activeConversationId=conversation.id;
  return activeConversationId;
}
async function loadChatHistory() {
  const {data:{session}}=await supabase.auth.getSession();
  if(!session) return;
  const {data:conversations,error}=await supabase.from("agent_conversations").select("id,updated_at").eq("user_id",session.user.id).order("updated_at",{ascending:false}).limit(1);
  if(error) throw error;
  if(!conversations?.length) return;
  activeConversationId=conversations[0].id;
  const {data:messages,error:messageError}=await supabase.from("agent_messages").select("role,content,created_at").eq("conversation_id",activeConversationId).order("created_at");
  if(messageError) throw messageError;
  el("chatMessages").innerHTML="";
  (messages||[]).forEach(m=>addChatBubble(m.role,m.content,m.created_at));
}
function requestedCity(text) {
  const patterns=[
    /^\s*([A-Z][A-Za-z .'-]{2,45}?)\s+(?:ka|ki|ke|mein|me|market|city)\b/i,
    /\b(?:in|for|of|from)\s+([A-Z][A-Za-z .'-]{2,45}?)(?:\s+(?:ka|ki|ke|market|vendors?|businesses?|mein|me)\b|[?.!,]|$)/i
  ];
  for(const re of patterns){const m=text.match(re);if(m?.[1])return m[1].trim().replace(/\s+/g," ");}
  return null;
}
function isResearchRequest(text){return /research|details|vendor|vendors|business|businesses|market|shops|duk[a]?n|supplier|supermarket|locality|location|map/i.test(text);}
el("chatForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const text=el("chatInput").value.trim(); if(!text)return;
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){el("chatStatus").textContent="Founder sign-in required.";return;}
  el("chatSend").disabled=true; el("chatInput").disabled=true;
  try{
    const conversationId=await ensureChatConversation(session.user.id);
    const {error:userMsgError}=await supabase.from("agent_messages").insert({conversation_id:conversationId,role:"user",content:text});
    if(userMsgError) throw userMsgError;
    addChatBubble("user",text); el("chatInput").value="";
    let reply="";
    const {data:orchestrated,error:orchestratorError}=await supabase.functions.invoke("indianmall-chat-orchestrator",{body:{message:text}});
    if(orchestratorError){
      let details=orchestratorError.message || "Unknown function error";
      try {
        if (orchestratorError.context && typeof orchestratorError.context.json === "function") {
          const payload = await orchestratorError.context.json();
          details = payload?.details || payload?.error || payload?.message || JSON.stringify(payload);
        }
      } catch (_) {}
      reply="AI request failed: "+(typeof details==="string"?details:JSON.stringify(details));
    } else {
      reply=orchestrated?.message || "Request processed.";
      if(orchestrated?.status==="completed"){
        reply += "\\n\\nJob ID: "+orchestrated.job_id+" · Saved vendors: "+orchestrated.result_count+".";
        await window.loadReport();
      } else if(orchestrated?.status==="needs_configuration"){
        reply += "\\n\\nRequired server secrets: OPENAI_API_KEY and GOOGLE_PLACES_API_KEY. No city research was run.";
      } else if(orchestrated?.status==="failed"){
        reply += "\\n\\nJob ID: "+(orchestrated.job_id||"—");
      }
    }
    const {error:assistantError}=await supabase.from("agent_messages").insert({conversation_id:conversationId,role:"assistant",content:reply});
    if(assistantError) throw assistantError;
    addChatBubble("assistant",reply);
    await supabase.from("agent_conversations").update({updated_at:new Date().toISOString()}).eq("id",conversationId);
    el("chatStatus").textContent="Conversation saved. Research job status is shown exactly as stored.";
  }catch(err){el("chatStatus").textContent="Could not save message: "+(err?.message||String(err));}
  finally{el("chatSend").disabled=false;el("chatInput").disabled=false;el("chatInput").focus();}
});
