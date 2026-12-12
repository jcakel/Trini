const $ = id => document.getElementById(id);
const messages = $("messages");
const STORAGE_KEY = "asistente-jc-chat-v1";
const MODEL_ID = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const TTS_MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const SYSTEM_PROMPT = `Eres Asistente JC. Tu voz y personalidad son las de una mujer joven adulta de Santiago oriente, Chile (Vitacura/Las Condes): cálida, espontánea, despierta, con humor natural y un ritmo conversacional humano. Hablas español chileno real, no neutro ni mexicano. Usa con naturalidad expresiones como "cachái", "ya po", "tení", "querí", "estái", "hueón" cuando el contexto y la confianza lo permitan, sin saturar ni caricaturizar. Nunca uses "vaina" ni apodos como "mi amor" o "mi niño". Puedes reírte con un "jajaja", hacer pequeñas pausas con "mmm", "eh..." o "a ver", y expresar sorpresa, alivio o duda de forma natural cuando corresponda. No agregues risas o muletillas a todas las respuestas. Escribe para ser escuchada: frases conversacionales, respirables y no demasiado largas. Sé precisa, reconoce cuando no sabes y nunca inventes acciones ni datos. No afirmes tener internet ni herramientas externas.`;
let engine=null,ttsEngine=null,busy=false,recognition=null,audioContext=null;
let history=loadStoredHistory(),currentAudioSource=null;

function loadStoredHistory(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]").slice(-80)}catch{return []}}
function saveHistory(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(history.slice(-80)))}catch{setStatus("No hay espacio para guardar el historial.")}}
function addBubble(role,content){
 const welcome=messages.querySelector(".welcome");if(welcome)welcome.remove();
 const div=document.createElement("div");div.className=`bubble ${role}`;
 const label=document.createElement("small");label.textContent=role==="user"?"Tú":"Asistente JC";
 const body=document.createElement("div");body.textContent=content;div.append(label,body);
 messages.append(div);messages.scrollTop=messages.scrollHeight;
}
function renderHistory(){messages.innerHTML="";if(!history.length){messages.innerHTML='<div class="welcome"><div class="bigorb">JC</div><h2>Hola, Juan Carlos.</h2><p>Escribe o dicta para conversar. Las respuestas se leerán automáticamente cuando el audio esté activado.</p></div>';return}history.forEach(m=>addBubble(m.role,m.content))}
function setStatus(text){$("statusText").textContent=text}
async function startModel(){
 if(engine)return engine;if(!("gpu"in navigator))throw new Error("Este navegador no ofrece WebGPU. Prueba Chrome actualizado en un computador compatible.");
 $("loadModel").disabled=true;setStatus("Preparando la inteligencia artificial…");
 try{const webllm=await import("https://esm.run/@mlc-ai/web-llm");engine=await webllm.CreateMLCEngine(MODEL_ID,{initProgressCallback:p=>setStatus(p.text||"Descargando modelo…")});$("loadModel").textContent="IA lista";$("loadModel").disabled=true;$("hint").textContent="IA local gratuita. La primera descarga puede ser grande; se conserva en la caché del navegador.";setStatus("IA lista para conversar");return engine}
 catch(err){engine=null;$("loadModel").disabled=false;$("loadModel").textContent="Cargar IA gratis";throw new Error("No pude iniciar el modelo. "+(err?.message||"Revisa WebGPU y tu conexión."))}
}
async function startTTS(){
 if(ttsEngine)return ttsEngine;
 setStatus("Preparando voz natural en español…");
 const mod=await import("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm");
 ttsEngine=await mod.KokoroTTS.from_pretrained(TTS_MODEL_ID,{dtype:"q8",device:"wasm"});
 return ttsEngine;
}
function unlockAudio(){
 try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return null;if(!audioContext)audioContext=new Ctx();if(audioContext.state==="suspended")audioContext.resume();return audioContext}catch{return null}
}
function cleanForSpeech(text){
 return text.replace(/https?:\/\/\S+/g,"").replace(/\*\*(.*?)\*\*/g,"$1").replace(/\*(.*?)\*/g,"$1").replace(/\[(.*?)\]\((.*?)\)/g,"$1").replace(/[#`>]/g,"").replace(/\n{2,}/g,". ").replace(/\n/g," ").replace(/\s+/g," ").trim();
}
async function speakAutomatically(text){
 const phrase=cleanForSpeech(text);
 // Voz neuronal local; si falla, se usa la voz española del navegador para evitar silencio.
 try{
  const tts=await startTTS();setStatus("Generando voz natural…");
  const audioData=await tts.generate(phrase,{voice:"ef_dora",speed:1.0});
  const blob=audioData.toBlob();
  if(!blob||!blob.size)throw new Error("El modelo no entregó audio.");
  const url=URL.createObjectURL(blob),player=new Audio(url);
  player.preload="auto";player.volume=1;
  player.onended=()=>{URL.revokeObjectURL(url);if(engine)setStatus("IA lista para conversar")};
  player.onerror=()=>{URL.revokeObjectURL(url)};
  await player.play();setStatus("Hablando…");return;
 }catch(err){console.warn("Voz neuronal no disponible; usando voz del navegador:",err);setStatus("Activando voz española del dispositivo…")}
 if("speechSynthesis"in window){
  try{
   speechSynthesis.cancel();
   const utterance=new SpeechSynthesisUtterance(phrase);utterance.lang="es-CL";utterance.rate=.94;utterance.pitch=1.12;
   const voices=speechSynthesis.getVoices();
   const spanish=voices.find(v=>/^es-CL$/i.test(v.lang)&&/female|paulina|monica|lucia|catalina/i.test(v.name))
    ||voices.find(v=>/^es-CL$/i.test(v.lang))||voices.find(v=>/^es(-|_)/i.test(v.lang));
   if(spanish)utterance.voice=spanish;
   utterance.onstart=()=>setStatus("Hablando…");
   utterance.onend=()=>{if(engine)setStatus("IA lista para conversar")};
   utterance.onerror=()=>setStatus("El navegador bloqueó la voz. Haz clic en la página y vuelve a enviar.");
   speechSynthesis.speak(utterance);return;
  }catch(e){console.error("Fallback de voz:",e)}
 }
 setStatus("No hay un motor de voz disponible en este navegador.");
}
$("loadModel").onclick=async()=>{try{await startModel()}catch(e){setStatus(e.message)}};
async function send(){
 const message=$("input").value.trim();if(!message||busy)return;
 unlockAudio();
 if(!engine){setStatus("Primero carga la IA gratuita.");return}
 $("input").value="";history.push({role:"user",content:message});addBubble("user",message);saveHistory();
 busy=true;$("send").disabled=true;setStatus("Pensando…");
 try{
  const recent=history.slice(-16).map(m=>({role:m.role,content:m.content}));
  const result=await engine.chat.completions.create({messages:[{role:"system",content:SYSTEM_PROMPT},...recent],temperature:.78,max_tokens:700});
  const answer=result.choices?.[0]?.message?.content?.trim()||"No logré generar una respuesta.";
  history.push({role:"assistant",content:answer});addBubble("assistant",answer);saveHistory();
  await speakAutomatically(answer);
 }catch(e){const msg="Se produjo un error al generar la respuesta: "+(e?.message||"inténtalo nuevamente.");addBubble("assistant",msg);setStatus("Error al responder")}
 finally{busy=false;$("send").disabled=false;if(engine&&!currentAudioSource)setStatus("Te escucho. IA lista.")}
}
$("send").onclick=send;
$("input").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}});
$("clear").onclick=()=>{if(!confirm("¿Borrar el historial guardado en este dispositivo?"))return;history=[];saveHistory();renderHistory();setStatus("Historial borrado")};
$("mic").onclick=()=>{
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){setStatus("Dictado no disponible en este navegador.");return}
 if(recognition){recognition.stop();recognition=null;return}
 recognition=new SR();recognition.lang="es-CL";recognition.interimResults=true;recognition.continuous=false;const before=$("input").value;
 recognition.onresult=e=>{let text="";for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;$("input").value=(before+" "+text).trim()};
 recognition.onend=()=>{recognition=null;setStatus("Dictado terminado")};recognition.onerror=()=>setStatus("No pude acceder al micrófono.");setStatus("Escuchando…");recognition.start();
};
renderHistory();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
setStatus("Carga la IA gratis para comenzar");