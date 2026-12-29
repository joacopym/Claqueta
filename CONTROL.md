# Manejar Claqueta desde la consola

`tools\claqueta.js` maneja la app con las mismas funciones que usa la interfaz. Todo pasa a la vista, en la ventana, y se puede deshacer con Ctrl+Z.

```
node tools\claqueta.js estado        un paso sin datos
node tools\claqueta.js guion.json    una lista de pasos
```

- Si Claqueta está cerrada, la abre en modo control. Si ya está abierta, usa esa misma ventana y ese proyecto.
- `node tools\claqueta.js ayuda` lista métodos, propiedades, límites, preajustes, formatos y temas. Es la referencia al día.
- El guion se detiene en el primer error. El código de salida es 1 si algo falló.

## Guion de ejemplo

`"como"` guarda el resultado de un paso, y `"$nombre[0].id"` lo usa en otro. Los tiempos van en segundos. `x` e `y` son píxeles desde el centro.

```json
[
  {"do": "nuevo", "args": {"ancho": 1080, "alto": 1920, "fps": 30, "nombre": "Mi video"}},
  {"do": "importar", "args": {"archivos": ["C:/ruta/toma.mp4", "C:/ruta/voz.wav"]}, "como": "m"},
  {"do": "agregar", "args": {"medio": "$m[0].id", "inicio": 0, "dur": 5, "scale": 1.2}, "como": "a"},
  {"do": "animar", "args": {"id": "$a.id", "cuadros": {"scale": [[0, 1.2], [5, 1.4]]}}},
  {"do": "agregar", "args": {"medio": "$m[1].id", "inicio": 0}},
  {"do": "texto", "args": {"texto": "Hola", "preset": "Título", "inicio": 0, "dur": 2}},
  {"do": "subtitulos", "args": {"idioma": "es", "estilo": 0}},
  {"do": "captura", "args": {"en": [0.5, 2, 4]}},
  {"do": "guardar", "args": {"archivo": "C:/ruta/mi-video.claqueta"}},
  {"do": "exportar", "args": {"salida": "C:/ruta/mi-video.mp4", "preajuste": "TikTok, Reels y Shorts"}}
]
```

## Antes de entregar un video

1. Usa `captura` con varios tiempos y mira la imagen: es la misma imagen que se exporta.
2. Guarda el proyecto, para poder corregirlo después.
3. Exporta y revisa duración, tamaño y sonido del archivo.

## Seguridad

- El control está apagado, salvo que se abra con `--control` o se active en Ajustes. La barra muestra "Control activo".
- Usa una tubería local de Windows, no un puerto de red, y una clave nueva en cada inicio (`control.json`, en la carpeta de datos del usuario).
- No pisa archivos sin `"sobrescribir": true`, ni descarta cambios sin guardar sin `"descartar": true`. Úsalos solo si la persona lo pidió. Nunca pisa un archivo usado en el proyecto.
- Claqueta no publica en redes. Publicar es un paso aparte y se confirma con la persona.

## Pruebas

`tools\prueba*.js` se ejecutan dentro de la app con `CLAQUETA_TEST_SCRIPT`, cambiando `__DIR__` por una carpeta con los archivos de muestra. Usa siempre `--user-data-dir` (o `--datos=` en `claqueta.js`) para no tocar los datos reales.
