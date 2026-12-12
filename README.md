# Asistente JC — edición gratuita

Aplicación web estática para GitHub Pages. Sin OpenAI API, ElevenLabs, servidores de pago, claves secretas ni cuentas de terceros.

## Funciones
- Chat local con Qwen2.5 0.5B mediante WebLLM/WebGPU.
- Voz neuronal local con Kokoro-82M mediante kokoro-js/Transformers.js, voz femenina española `ef_dora`.
- Las respuestas se reproducen automáticamente después de generarse; no hay que pulsar un botón de escucha.
- Dictado mediante Web Speech API cuando el navegador lo admite.
- Historial local por navegador/dispositivo.

## Limitaciones conocidas
- Kokoro ofrece español general, no un acento chileno específico. El prompt adapta vocabulario y estilo del texto, pero no puede garantizar pronunciación chilena nativa, risas respiradas o expresividad humana perfecta.
- La voz neuronal descarga un modelo adicional la primera vez (aprox. decenas de MB, según archivos y versión). La síntesis se ejecuta localmente; no se envía el texto a un servicio TTS.
- La reproducción automática puede depender de que el navegador permita audio después de la interacción inicial del usuario. El botón Enviar intenta habilitar el audio.
- El dictado Web Speech puede usar servicios del proveedor del navegador.
- WebGPU requiere navegador y hardware compatibles.

## Publicación
GitHub Actions publica `public/` en GitHub Pages. URL: https://jcakel.github.io/Trini/
