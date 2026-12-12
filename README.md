# Asistente JC — edición gratuita

Aplicación web estática para GitHub Pages. No utiliza OpenAI API, ElevenLabs, servidores de pago, claves secretas ni cuentas de terceros.

## Funciones y límites
- Chat con el modelo abierto Qwen2.5 0.5B Instruct, ejecutado localmente en el navegador mediante WebLLM y WebGPU.
- No hay cobro por mensajes ni envío del contenido de la conversación a una API de IA.
- La primera ejecución descarga el modelo (varios cientos de MB, según versión y caché). Requiere conexión y un navegador con WebGPU.
- La generación depende de la memoria y potencia del dispositivo. En teléfonos modestos puede ser lenta o no funcionar.
- Dictado mediante Web Speech API cuando el navegador lo admite. El reconocimiento puede depender de servicios del navegador.
- Lectura en voz alta mediante SpeechSynthesis del sistema. La voz y calidad dependen de las voces instaladas en cada dispositivo; no se garantiza una voz femenina chilena.
- El historial se guarda en localStorage de cada navegador. No se sincroniza automáticamente entre teléfono y computador.
- GitHub Pages aloja los archivos sin cargo dentro de sus condiciones de uso.

## Publicación
El workflow de GitHub Actions publica el contenido de `public/` en GitHub Pages al hacer push a `main`. En GitHub, revisa Settings → Pages y selecciona **GitHub Actions** como fuente si aún no está configurado.

URL esperada: https://jcakel.github.io/Trini/

## Privacidad y seguridad
El modelo de lenguaje se ejecuta en el dispositivo. El historial permanece en el almacenamiento local del navegador. El dictado del navegador puede transmitir audio a su proveedor según la implementación y sus políticas. No se guardan claves API ni se necesita configurar facturación.

## Compatibilidad
Se recomienda Chrome o Edge actualizado con WebGPU habilitado. Si el dispositivo no es compatible, la interfaz seguirá abriendo, pero el chat con IA no podrá iniciarse.