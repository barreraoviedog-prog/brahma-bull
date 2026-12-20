# Licencia de Gym visual — qué pedir y cómo usarla

**Estado:** sin licencia. Ninguna animación de Gym visual está en la app. Su NOTICE.md (repos hasaneyldrm/Naillel) limita la redistribución a 180×180 y dice que clonar el repo «no es una licencia».

## 1. Qué comprar o pedir (sitio: https://gymvisual.com/)
Una licencia que permita **publicar las animaciones en una web/PWA propia** (GitHub Pages es público: cualquiera puede descargar los archivos), a tamaño completo (no 180×180) y para uso en una app, aunque sea personal. Si la licencia solo cubre «uso personal sin redistribución», hay que mantener el repositorio **privado** y servir la app desde un hosting privado (Pages en repos privados requiere plan de pago).

## 2. Borrador de correo (inglés)
> Subject: License request — exercise animations for a private family workout web app
> Hello, I am building a small web app (PWA) for my wife and me to follow home workouts on a TV. I would like to license the animated GIFs for these exercises: mountain climber, burpee, star jump (jumping jacks), air bike, hamstring stretch, plank, bodyweight squat, knee push-up, [others you have]. Could you confirm (1) price and license type, (2) whether the files may be served from a public website/PWA, (3) the maximum resolution included, (4) the attribution required. Thank you.

## 3. Qué ofrece su catálogo (según el dataset público, solo metadatos)
Coincidencias **exactas** probables: mountain climber, burpee, star jump (jumping jacks), air bike (bicicleta abdominal), hamstring stretch. Solo **parecidas** (no sirven según la regla «no reemplazar por otro ejercicio»): plancha (solo variantes con giro/lateral), sentadilla (solo variantes con salto o barra), flexiones de rodillas (variantes). **No aparecen**: postura del niño, gato–vaca, círculos de brazos y de hombros, rodillas altas, abducción de cadera tumbada, puente/sumo con mancuerna. Con la licencia se cubrirían como máximo **5 de los 18** pendientes; hay que pedirle a Gym visual su catálogo completo (tienen más que el dataset) antes de pagar.

## 4. Cómo se integran (cuando exista la licencia)
1. Descarga los GIF comprados a una carpeta local.
2. Completa `scripts/gymvisual-map.json` (id de la app → nombre de archivo).
3. `npm run gymvisual -- <carpeta> --licence "<nº de pedido>"`: cuenta cuadros reales (mínimo 12), copia sin tocar y registra licencia.
4. `npm run media-report` y `npm test`. Publica solo si Gym visual confirmó por escrito que puedes distribuirlos en web.
