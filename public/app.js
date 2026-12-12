const $ = id => document.getElementById(id);
const messages = $("messages");
const STORAGE_KEY = "asistente-jc-chat-v1";
const MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const SYSTEM_PROMPT = `Eres Asistente JC. Conversas en español chileno natural de Santiago, con cercanía, humor sobrio y chilenismos usados con naturalidad. Tu personalidad es femenina, joven y espontánea, sin caricaturizar ni abusar de garabatos. Usa conjugaciones chilenas cuando corresponda (tení, cachái, querí). Sé precisa, reconoce cuando no sabes y nunca inventes acciones ni datos. No afirmes tener internet ni herramientas externas.`;
let engine = null, busy = false, recognition = null;
let history = loadStoredHistory();

function loadStoredHistory(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]").slice(-80)}catch{return []}}
function saveHistory(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(history.slice(-80)))}catch{$("statusText").textContent="No hay espacio disponible para guardar el historial."}}
function addBubble(role, content){
  const welcome=messages.querySelector(".welcome"); if(welcome) welcome.remove();
  const div=document.createElement("div");div.className=`bubble ${role}`;
  const label=document.createElement("small");label.textContent=role==="user"?"Tú":"Asistente JC";
  const body=document.createElement("div");body.textContent=content;div.append(label,body);
  if(role==="assistant"){const speak=document.createElement("button");speak.className="secondary";speak.textContent="▶ Escuchar";speak.onclick=()=>speakText(content);div.append(speak)}
  messages.append(div);messages.scrollTop=messages.scrollHeight;
}
function renderHistory(){
  messages.innerHTML="";
  if(!history.length){messages.innerHTML='<div class="welcome"><div class="bigorb">♫</div><h2>Hola, Juan Carlos.</h2><p>Escribe o dicta para conversar. Tu historial se guarda en este dispositivo.</p></div>';return}
  history.forEach(m=>addBubble(m.role,m.content));
}
function setStatus(text){$("statusText").textContent=text}
async function startModel(){
  if(engine)return engine;
  if(!("gpu" in navigator)){throw new Error("Este navegador no ofrece WebGPU. Prueba con Chrome actualizado en un computador compatible.");}
  $("loadModel").disabled=true;setStatus("Preparando la inteligencia artificial…");
  try{
    const webllm=await import("https://esm.run/@mlc-ai/web-llm");
    engine=await webllm.CreateMLCEngine(MODEL_ID,{initProgressCallback:p=>setStatus(p.text||"Descargando modelo…")});
    $("loadModel").textContent="IA lista";$("loadModel").disabled=true;
    $("hint").textContent="Modelo abierto ejecutándose en tu navegador. La primera descarga puede ser grande; después queda almacenado en caché.";
    setStatus("IA lista para conversar");return engine;
  }catch(err){engine=null;$("loadModel").disabled=false;$("loadModel").textContent="Cargar IA gratis";throw new Error("No pude iniciar el modelo local. "+(err?.message||"Revisa WebGPU y tu conexión."))}
}
$("loadModel").onclick=async()=>{try{await startModel()}catch(e){setStatus(e.message)}};
async function send(){
  const message=$("input").value.trim();if(!message||busy)return;
  if(!engine){setStatus("Primero carga la IA gratuita.");return}
  $("input").value="";history.push({role:"user",content:message});addBubble("user",message);saveHistory();
  busy=true;$("send").disabled=true;setStatus("Pensando…");
  try{
    const recent=history.slice(-16).map(m=>({role:m.role,content:m.content}));
    const result=await engine.chat.completions.create({messages:[{role:"system",content:SYSTEM_PROMPT},...recent],temperature:.7,max_tokens:700});
    const answer=result.choices?.[0]?.message?.content?.trim()||"No logré generar una respuesta.";
    history.push({role:"assistant",content:answer});addBubble("assistant",answer);saveHistory();
  }catch(e){const msg="Se produjo un error al generar la respuesta: "+(e?.message||"inténtalo nuevamente.");addBubble("assistant",msg);setStatus("Error al responder")}
  finally{busy=false;$("send").disabled=false;if(engine)setStatus("IA lista para conversar")}
}
$("send").onclick=send;
$("input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});
$("clear").onclick=()=>{if(!confirm("¿Borrar el historial guardado en este dispositivo?"))return;history=[];saveHistory();renderHistory();setStatus("Historial borrado")};
function speakText(text){
  if(!("speechSynthesis" in window)){setStatus("Este dispositivo no ofrece síntesis de voz.");return}
  speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="es-CL";utterance.rate=1;utterance.pitch=1.08;
  const voices=speechSynthesis.getVoices();const spanish=voices.find(v=>/^es(-CL)?/i.test(v.lang)&&/female|paulina|monica|lucia/i.test(v.name))||voices.find(v=>/^es(-CL)?/i.test(v.lang));
  if(spanish)utterance.voice=spanish;utterance.onstart=()=>setStatus("Hablando…");utterance.onend=()=>setStatus(engine?"IA lista para conversar":"Carga la IA para comenzar");utterance.onerror=()=>setStatus("No se pudo reproducir la voz");speechSynthesis.speak(utterance);
}
$("mic").onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){setStatus("Dictado no disponible en este navegador.");return}
  if(recognition){recognition.stop();recognition=null;return}
  recognition=new SR();recognition.lang="es-CL";recognition.interimResults=true;recognition.continuous=false;
  const before=$("input").value;
  recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;$("input").value=(before+" "+text).trim()};
  recognition.onend=()=>{recognition=null;setStatus(engine?"IA lista para conversar":"Carga la IA para comenzar")};
  recognition.onerror=()=>setStatus("No pude acceder al micrófono.");setStatus("Escuchando…");recognition.start();
};
renderHistory();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
setStatus("Carga la IA gratuita para comenzar");