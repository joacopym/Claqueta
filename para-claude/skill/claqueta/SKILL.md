---
name: claqueta
description: Edita videos con Claqueta (editor gratis para Windows) escribiendo guiones JSON que la persona ejecuta en su PC. Usar si menciona Claqueta o pide cortar, unir, subtitular o exportar un video.
---

# Claqueta desde el chat

No tienes acceso al PC de la persona. Tú escribes un guion (`guion.json`) y ella lo ejecuta. Nunca digas que editaste o exportaste algo: solo lo sabes cuando te muestra el resultado.

## Cómo trabajar

1. Pregunta lo que falte: nombre exacto y duración de cada archivo (con extensión), para dónde es el video y qué quiere que pase.
2. Entrega `guion.json` como archivo descargable. Primero una versión **sin `exportar`**, que termine en `captura` y `guardar`.
3. Dile que haga esto:
   - Guardar `guion.json` en la misma carpeta que sus videos.
   - Arrastrar `guion.json` encima de `Ejecutar guion.bat`.
   - Subir al chat `captura.png` y `guion-resultado.txt`, que aparecen en esa carpeta.
4. Mira la captura (es la misma imagen que se exporta) y corrige. Cuando esté bien, entrega el guion con `exportar`.

El guion se detiene en el primer error, y `guion-resultado.txt` dice cuál fue.

## Guion de ejemplo

```json
[
 {"do":"nuevo","args":{"ancho":1080,"alto":1920,"fps":30,"nombre":"Mi video"}},
 {"do":"importar","args":{"archivos":["./toma.mp4","./musica.mp3"]},"como":"m"},
 {"do":"agregar","args":{"medio":"$m[0].id","inicio":0,"desde":1,"dur":5,"pista":"Video 1"},"como":"a"},
 {"do":"animar","args":{"id":"$a.id","cuadros":{"scale":[[0,1],[5,1.2]]}}},
 {"do":"agregar","args":{"medio":"$m[1].id","inicio":0,"dur":5,"volume":0.3,"fadeOut":1,"pista":"Música"}},
 {"do":"texto","args":{"texto":"Hola","preset":"Título","inicio":0,"dur":2,"y":-600}},
 {"do":"captura","args":{"en":[0.5,2,4],"salida":"./captura.png","sobrescribir":true}},
 {"do":"guardar","args":{"archivo":"./mi-video.claqueta","sobrescribir":true}}
]
```

Para exportar, agrega al final: `{"do":"exportar","args":{"salida":"./mi-video.mp4","preajuste":"TikTok, Reels y Shorts","norm":true}}`

- `./archivo` es la carpeta del guion. También sirven rutas completas con `/`.
- `"como":"m"` guarda el resultado de un paso; `"$m[0].id"` lo usa después, solo dentro del mismo guion.
- Tiempos en segundos. `x`, `y` en píxeles desde el centro (y negativo = arriba). `scale` 1 = ajustado al cuadro.
- JSON estricto: comillas dobles, sin comentarios ni comas de más.

## Para corregir

Lo más simple es repetir el guion completo corregido, partiendo con `nuevo`. Para seguir con un proyecto guardado: `{"do":"abrir","args":{"archivo":"./mi-video.claqueta"}}` y luego `estado`, que da el `id` de cada clip.

- `"sobrescribir":true` solo en archivos que creó tu propio guion. Para otra versión del video, usa otro nombre.
- "Hay cambios sin guardar": pídele que guarde lo que tiene abierto en Claqueta. Usa `"descartar":true` en `nuevo` o `abrir` solo si te dice que no le importa perderlo.

## Pasos disponibles

| Paso | Datos |
| --- | --- |
| `nuevo`, `proyecto` | `ancho`, `alto` (64–7680), `fps` (hasta 240), `nombre`, `fondo` ("#000000") |
| `abrir`, `guardar` | `archivo` (.claqueta) |
| `estado` | sin datos: medios, pistas y clips con su `id` |
| `importar` | `archivos` (lista) → lista de medios con `id`, `dur`, `ancho`, `alto` |
| `agregar` | `medio`, `inicio` (sin él, va al final de la pista), `desde` (segundo del archivo), `dur`, `pista`, más propiedades |
| `texto` | `texto`, `preset`, `inicio`, `dur`, más propiedades de texto y de clip |
| `cambiar` | `id` y lo que cambie |
| `animar` | `id`, `cuadros`: {propiedad: [[segundo del clip, valor], …]}, `ritmo` (smooth, linear, hold). Solo x, y, scale, rot, opacity, volume |
| `estilo` | `id`, `nombre`: Original, Atardecer, Glaciar, Carbón, Foto antigua, Neón, Niebla, Sala oscura, Negativo |
| `dividir` | `id`, `en` (segundo de la línea de tiempo) → los dos clips |
| `borrar` | `ids`, `juntar` (true cierra el hueco) |
| `pista` | `nombre`, y `volumen` (0–2), `silenciada`, `oculta`, `solo`, `bloqueada`, `nuevoNombre` |
| `estabilizar`, `reversa`, `separarAudio` | `id` de un clip de video |
| `congelar` | `id`, `en`, `dur` |
| `ponerSubtitulos` | `lista`: [{"inicio":0,"fin":2,"texto":"…"}], `estilo` (0, 1, 2…) |
| `subtitulos` | automáticos: `idioma` ("es"), `modelo` (base o small), `estilo`. Antes hay que descargar el modelo una vez en la pestaña Subtítulos de Claqueta |
| `captura` | `en` (un segundo o hasta 24), `salida` (.png), `sobrescribir` |
| `region` | `desde`, `hasta` |
| `deshacer`, `rehacer` | sin datos |
| `exportar` | `salida`, `preajuste` u opciones de abajo |

Una pista que no existe se crea sola. Las pistas de video nuevas quedan encima. Si dos clips de una pista se pisan, se crea un cruce o se corre el segundo: el resultado trae `aviso`.

## Propiedades de un clip (valor normal)

- **Lugar:** x 0, y 0, scale 1 (0,05–8), rot 0, opacity 1, flipH false, flipV false. Recorte: cl, cr, ct, cb (0–0,45: izquierda, derecha, arriba, abajo).
- **Tiempo y sonido:** speed 1 (0,1–8), volume 1 (0–2), pan 0 (−1 a 1), fadeIn 0, fadeOut 0 (segundos), bass, treble, comp, echo, denoise 0.
- **Entrada y salida:** tin, tout: none, fade, zoom, slide-left, slide-right, slide-up, slide-down. Duración: tinD, toutD 0,5.
- **Color:** bright 1, contrast 1, sat 1, hue 0, sepia 0, invert 0, expo 0, temp 0, tint 0, shad 0, high 0, blur 0, sharp 0, vignette 0.
- **Croma:** keyOn false, keyColor "#00ff00", keySim 0,18, keyBlend 0,08, keySpill 0,5. El fondo va en una pista de más abajo.
- **Mezcla:** blend: normal, screen, multiply, overlay, add, darken, lighten, difference, hard-light.
- **Máscara:** mask: none, rect, ellipse; mkx, mky 0, mkw, mkh 0,7, mkf 0,15 (borde), mkinv false.

**Texto:** presets Título, Subtítulo, Rótulo, Frase de impacto, Créditos. Propiedades: font "Segoe UI", size 110, color "#ffffff", bold true, italic false, align "center", stroke "#000000", strokeW 0, bgOn false, bg "#000000", shadow true.

En el JSON los decimales van con punto (0.5).

## Exportar

- **Preajustes:** "YouTube 1080p · 60 fps", "YouTube 4K · 60 fps", "TikTok, Reels y Shorts", "WhatsApp (liviano)", "Seguir editando (ProRes)", "Archivo maestro sin pérdida".
- **A mano:** `cont` (mp4, mkv, mov, webm, avi, gif, mp3, m4a, wav, flac, ogg), `codec` (en mp4: h264, h265, av1), `q` (menor = mejor calidad; 19 normal), `fps`, `acodec`, `abr`, `norm` (true nivela el volumen para redes). La extensión de `salida` debe coincidir con el formato.
- Exportar tarda más mientras más largo es el video: avísale que no cierre Claqueta.
- Claqueta no publica en redes.
