# Gestor Pro · Liga Deportiva Barrial "El Mirador"

App web de gestión de campeonato (microfútbol, Quito). Arquitectura **MVC** con Express + EJS.

```
server.js                 arranque
src/
  app.js                  Express: middlewares y rutas
  config/                 categorías, tarifas, constantes
  db/store.js             persistencia (hoy un JSON; se cambia por Postgres sin tocar el resto)
  db/seed.js              datos iniciales (clubes, reglamento, ejemplos)
  models/                 Team, Player, Match, Sanction/Transaction/Document, Settings
  services/               fixture (método del círculo), standings, discipline (Art. 75 y 94), rules, assistant
  controllers/            uno por sección
  routes/index.js         todas las rutas
  views/                  layout.ejs, partials/, pages/, tv.ejs
public/                   css, js (firma, compartir, buscador, modo marcador)
```

## Correr en local

```powershell
npm install
npm start          # http://localhost:3000
npm test           # calendarios sin cruces repetidos y respuestas del asistente
```

Los datos se guardan en `data/db.json` (se crea solo con los datos de ejemplo).

## Qué trae

- **Posiciones** con puntaje 3-1-0, descuento por sanciones y bonificación de etapa (1.º +1, 2.º +0,5) al cerrar la etapa.
- **Calendario** generado por el método del círculo (el del HTML original tenía cruces repetidos y faltantes).
- **Hoja de vocalía**: goles, tarjetas, informes y 4 firmas trazadas. Guardar actualiza tabla, goleadores y multas.
- **Disciplina automática**: Art. 94 (amarilla $0,50, roja $1,00) crea la multa; cobrarla la suma a tesorería. Art. 75: 4 amarillas = suspensión.
- **Documentos certificados** con sello SHA-256 verificable.
- **Modo marcador** (`/en-vivo`): pantalla para proyectar en la cancha, rota sola.
- **Compartir** resultado y tabla como imagen (WhatsApp).
- **Buscador** `Ctrl + K`.
- **Asistente de la Liga** (burbuja abajo a la derecha): responde preguntas sobre el reglamento (con el artículo), posiciones, próximos partidos, resultados, goleadores, multas, caja y cómo usar el sistema. No usa servicios externos ni cuesta nada; lee el reglamento y los datos de la propia app (`src/services/assistant.js`).
- **Respaldo** descargable y restaurable en `/respaldo`.

## Desplegar en Render

1. Sube la carpeta a un repositorio de GitHub.
2. En Render: **New → Blueprint** y elige el repositorio (lee `render.yaml`). O **New → Web Service** con `npm install` y `node server.js`.
3. Opcional: define `BASIC_AUTH_USER` y `BASIC_AUTH_PASS` para pedir usuario y clave a toda la app.

### Importante (sin login y sin base de datos todavía)

- **Sin variables `BASIC_AUTH_*`, cualquiera con el enlace puede editar todo.** Actívalas antes de compartir la URL.
- En el plan gratuito de Render **el disco se borra** al reiniciar o redesplegar y el servicio se duerme tras ~15 min sin visitas. Descarga un respaldo en `/respaldo` seguido hasta que se conecte una base de datos (Neon o Supabase, Postgres gratis): solo hay que reescribir `src/db/store.js`.
