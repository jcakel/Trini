# Asistente JC

Aplicación web para usar desde el teléfono y el computador con un único historial compartido.

## Funciones
- Interfaz adaptable a móvil y escritorio.
- Acceso directo sin contraseña, según lo solicitado.
- Chat mediante OpenAI Responses API.
- Historial persistente en SQLite.
- Dictado en español de Chile, sujeto al soporte del navegador.
- Audio mediante ElevenLabs y voz configurable.
- PWA opcional; también se puede abrir directamente en el navegador.

## Ejecución
Requiere Node.js 20 o superior.

```bash
npm install
cp .env.example .env
npm start
```

Configura las variables de entorno del archivo `.env.example`. Las claves API deben mantenerse exclusivamente en el servidor; nunca deben subirse al repositorio.

## Publicación
La aplicación necesita un servicio que ejecute Node.js y un volumen persistente para conservar SQLite entre despliegues y reinicios. GitHub guarda el código y permite controlar sus versiones; no ejecuta por sí solo este backend. El proveedor de alojamiento se decidirá y verificará antes de publicar.

## Seguridad y costos
La aplicación no solicita contraseña. Cualquier persona que conozca la URL podrá acceder al historial y utilizar las funciones disponibles; no publicar hasta aceptar ese riesgo. Las API de OpenAI y ElevenLabs pueden generar cargos independientes de ChatGPT. No se incluyen claves privadas ni se configura ningún pago automáticamente.

## Límites de esta versión
No ofrece conversación de voz en tiempo real ni interrupción de audio. La generación de voz requiere una cuenta y credenciales válidas de ElevenLabs.
