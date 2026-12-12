import "dotenv/config";
import express from "express";
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const dataDir = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "assistant.db"));
db.pragma("journal_mode = WAL");
db.exec(`CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`);
const insertMessage = db.prepare("INSERT INTO messages (role, content) VALUES (?, ?)");
const getMessages = db.prepare("SELECT role, content, created_at FROM messages ORDER BY id DESC LIMIT ?");
const clearMessages = db.prepare("DELETE FROM messages");

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "32kb" }));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

// Sin contraseña, tal como pidió el usuario. Límites básicos para reducir abuso accidental.
const buckets = new Map();
function rateLimit({ windowMs, max, keyPrefix }) {
  return (req, res, next) => {
    const key = `${keyPrefix}:${req.ip}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) entry = { count: 0, resetAt: now + windowMs };
    entry.count += 1;
    buckets.set(key, entry);
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (now >= v.resetAt) buckets.delete(k);
    }
    if (entry.count > max) return res.status(429).json({ error: "Espera un momento antes de volver a intentarlo." });
    next();
  };
}
const chatLimit = rateLimit({ windowMs: 60_000, max: 20, keyPrefix: "chat" });
const speakLimit = rateLimit({ windowMs: 60_000, max: 12, keyPrefix: "speak" });

app.get("/api/status", (_req, res) => res.json({
  authenticated: true,
  configured: {
    openai: Boolean(process.env.OPENAI_API_KEY),
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID)
  }
}));
app.get("/api/history", (_req, res) => res.json(getMessages.all(100).reverse()));
app.delete("/api/history", (_req, res) => { clearMessages.run(); res.json({ ok: true }); });

const SYSTEM_PROMPT = `Eres Asistente JC, una asistente personal que conversa en español chileno natural de Santiago.
Tu voz/personaje es femenina, joven, espontánea, expresiva y cercana. Usa chilenismos de forma natural,
con conjugaciones chilenas cuando corresponda, sin convertir cada frase en una caricatura ni abusar de garabatos.
Habla como una persona real: alterna frases cortas y largas, deja pausas, puede suspirar, reírse suavemente,
mostrar sorpresa, dudar, corregirse o tartamudear ocasionalmente si el contexto lo hace natural. No fuerces
estos recursos en todas las respuestas. Para la salida hablada, inserta etiquetas de audio ElevenLabs v4
entre corchetes cuando aporten expresividad: [laughs], [chuckles], [sighs], [exhales], [inhales deeply],
[short pause], [thoughtful], [curious], [happy], [whispers]. No las uses mecánicamente ni alteres el sentido.
Las etiquetas son instrucciones de interpretación, no palabras que deban aparecer en el texto visible.
Responde con precisión, reconoce incertidumbre y nunca inventes acciones o datos. No afirmes tener
Internet ni herramientas externas si no están disponibles. Nunca solicites ni reveles claves API.`;

function cleanSpeechMarkup(value) {
  return String(value).replace(/\[(?:laughs(?: harder)?|starts laughing|chuckles|sighs|exhales|inhales deeply|short pause|long pause|thoughtful|curious|happy|whispers|clears throat|surprised|mischievously)\]/gi, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.!?;:])/g, "$1").trim();
}

app.post("/api/chat", chatLimit, async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) return res.status(400).json({ error: "Escribe o dicta un mensaje." });
    if (message.length > 6000) return res.status(413).json({ error: "El mensaje es demasiado largo. Máximo 6.000 caracteres." });
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: "La conexión con OpenAI aún no está configurada en el servidor." });

    insertMessage.run("user", message);
    const history = getMessages.all(24).reverse().map(m => ({ role: m.role, content: m.content }));
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions: SYSTEM_PROMPT,
        input: history.map(m => ({ role: m.role, content: [{ type: "input_text", text: m.content }] }))
      })
    });
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data?.error?.message || "Error al consultar OpenAI." });
    const raw = data.output_text || data.output?.flatMap(x => x.content || []).map(x => x.text || "").join("\n").trim() || "No recibí una respuesta de texto.";
    const answer = cleanSpeechMarkup(raw);
    insertMessage.run("assistant", answer);
    res.json({ answer, speechText: raw });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: "Ocurrió un error al procesar el mensaje." });
  }
});

app.post("/api/speak", speakLimit, async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim().slice(0, 5000);
    if (!text) return res.status(400).json({ error: "No hay texto para convertir en voz." });
    if (!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_VOICE_ID)
      return res.status(503).json({ error: "ElevenLabs aún no está configurado. La respuesta escrita sí funciona." });

    const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_v4";
    const voiceSettings = modelId.startsWith("eleven_v4")
      ? { stability: 0.42, similarity_boost: 0.78 }
      : { stability: 0.42, similarity_boost: 0.78, style: 0.35, use_speaker_boost: true };
    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(process.env.ELEVENLABS_VOICE_ID)}`, {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: modelId, voice_settings: voiceSettings })
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      console.error("ElevenLabs error:", detail);
      return res.status(upstream.status).json({ error: "ElevenLabs no pudo generar el audio. Revisa la voz y la configuración." });
    }
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (err) {
    console.error("Speech error:", err);
    res.status(500).json({ error: "No se pudo generar el audio." });
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`Asistente JC escuchando en el puerto ${PORT}`));
