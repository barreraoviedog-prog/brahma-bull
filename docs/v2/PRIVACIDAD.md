# PRIVACIDAD

- La cámara y el reconocimiento corporal se ejecutan **en el dispositivo**. No se sube video ni fotos por defecto. Las fotos solo salen al pulsar ANÁLISIS, y la pantalla lo dice.
- Los datos de MEMO y JAHZIEL están separados por perfil.
- Las fotos corporales van, si se sincronizan, a un bucket **privado** de Supabase con URLs firmadas de corta duración; nunca a este repositorio público.
- La clave de Anthropic vive solo en la Edge Function de Supabase. Nunca hay claves privadas en el frontend ni en el repositorio. `.env.example` no contiene valores reales.
- El token de Google Drive vive solo en memoria.
- La app no entrega diagnósticos ni porcentajes de grasa. Las molestias o limitaciones declaradas solo sirven para omitir ejercicios.
- Aviso: `public/brand/` contiene fotos reales de la pareja en un repositorio público (ver ROADMAP, decisión pendiente de volver el repositorio privado o sustituirlas).
- BULL VISION: los cuadros de la cámara solo se procesan en memoria del dispositivo. Se guardan únicamente números (repeticiones, tiempos, confianza) en IndexedDB local. La copia exportada es un JSON sin imágenes.
