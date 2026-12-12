const $ = id => document.getElementById(id);
const app = $("app"), messages = $("messages");
let busy = false, recognition = null;

async function request(url, options={}) {
  const r = await fetch(url, { ...options, headers:{ "Content-Type":"application/json", ...(options.headers||{}) }});
  const data = r.headers.get("content-type")?.includes("application/json") ? await r.json() : null;
  if (!r.ok) throw new Error(data?.error || `Error ${r.status}`);
  return data;
}
function addBubble(role, content, speechText = content) {
  const welcome = messages.querySelector(".welcome"); if (welcome) welcome.remove();
  const div = document.createElement("div"); div.className = `bubble ${role}`;
  const label = document.createElement("small"); label.textContent = role === "user" ? "Tú" : "Asistente JC";
  const body = document.createElement("div"); body.textContent = content;
  div.append(label, body);
  if (role === "assistant") {
    const speak = document.createElement("button"); speak.className = "secondary"; speak.textContent = "▶ Escuchar";
    speak.onclick = () => speakText(speechText, speak); div.append(speak);
  }
  messages.append(div); messages.scrollTop = messages.scrollHeight;
}
async function loadHistory() {
  const rows = await request("/api/history");
  messages.innerHTML = "";
  if (!rows.length) {
    messages.innerHTML = '<div class="welcome"><div class="bigorb">♫</div><h2>Hola, Juan Carlos.</h2><p>Háblame o escribe. El historial se comparte entre tus dispositivos.</p></div>';
    return;
  }
  rows.forEach(m => addBubble(m.role, m.content));
}
async function check() {
  const s = await request("/api/status");
  app.classList.remove("hidden");
  await loadHistory();
  $("hint").textContent = `GPT: ${s.configured.openai ? "conectado" : "pendiente de configurar"} · ElevenLabs: ${s.configured.elevenlabs ? "conectado" : "pendiente de configurar"}.`;
}
$("clear").onclick = async () => {
  if (!confirm("¿Borrar todo el historial compartido?")) return;
  await request("/api/history",{method:"DELETE"}); await loadHistory();
};
async function send() {
  const message = $("input").value.trim(); if (!message || busy) return;
  $("input").value=""; addBubble("user",message); busy=true; $("send").disabled=true; $("statusText").textContent="Pensando…";
  try {
    const result = await request("/api/chat",{method:"POST",body:JSON.stringify({message})});
    addBubble("assistant",result.answer,result.speechText || result.answer);
  } catch(err) { addBubble("assistant",`No pude responder: ${err.message}`); }
  finally { busy=false; $("send").disabled=false; $("statusText").textContent="Lista para conversar"; }
}
$("send").onclick = send;
$("input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}});
async function speakText(text, button) {
  const old=button.textContent; button.disabled=true; button.textContent="Generando audio…";
  try {
    const r=await fetch("/api/speak",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
    if(!r.ok){const d=await r.json();throw new Error(d.error||"Error de voz");}
    const blob=await r.blob(), url=URL.createObjectURL(blob), audio=new Audio(url);
    button.textContent="Reproduciendo…";
    audio.onended=()=>{URL.revokeObjectURL(url);button.textContent=old;button.disabled=false;};
    audio.onerror=()=>{URL.revokeObjectURL(url);button.textContent=old;button.disabled=false;};
    await audio.play();
  } catch(err){button.textContent=err.message;setTimeout(()=>{button.textContent=old;button.disabled=false;},3000);}
}
$("mic").onclick = () => {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){$("statusText").textContent="Dictado no disponible en este navegador";return;}
  if(recognition){recognition.stop();recognition=null;return;}
  recognition=new SR(); recognition.lang="es-CL"; recognition.interimResults=true; recognition.continuous=false;
  const before=$("input").value;
  recognition.onresult=e=>{let final="";for(let i=e.resultIndex;i<e.results.length;i++) final+=e.results[i][0].transcript; $("input").value=(before+" "+final).trim();};
  recognition.onend=()=>{recognition=null;$("statusText").textContent="Lista para conversar";};
  recognition.onerror=()=>{$("statusText").textContent="No pude acceder al micrófono";};
  $("statusText").textContent="Escuchando…"; recognition.start();
};
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
check().catch(err=>{app.classList.remove("hidden");$("statusText").textContent=`Error al iniciar: ${err.message}`;});