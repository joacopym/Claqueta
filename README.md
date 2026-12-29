# Claqueta

Editor de video para Windows, hecho con Electron y FFmpeg. Todo se procesa en el propio PC.

- **Edición:** varias pistas, cortes, cruces automáticos, fotogramas clave, velocidad, máscaras, modos de fusión, croma, estabilizar, reversa y congelar cuadro.
- **Color:** ruedas, curvas, tablas LUT `.cube` y medidores.
- **Audio:** mezcla por pista, paneo, volumen animado y nivelado para redes.
- **Subtítulos** automáticos sin internet, con importación y exportación `.srt`.
- **Exportación:** MP4, MKV, MOV, WebM, AVI, GIF y solo audio, hasta 240 cuadros por segundo.
- **Temas** de color y tamaño de la interfaz.
- **Control por consola:** otro programa puede armar un video completo. Ver [CONTROL.md](CONTROL.md).

## Descargar

1. Baja `Claqueta-0.3.0-Windows.zip` desde [Releases](https://github.com/joacopym/claqueta/releases/latest) y descomprímelo.
2. Abre `Claqueta Setup 0.3.0.exe`. Windows puede avisar que no conoce el programa, porque el instalador no tiene firma digital.

## Usar con Claude (chat)

Claude escribe un guion y tú lo ejecutas en tu PC. La skill, el lanzador y las instrucciones están en [para-claude](para-claude) y también vienen en el ZIP.

### Comerciales en 3D

[para-claude/comercial-3d](para-claude/comercial-3d) convierte un `comercial.json` en un video 3D con voz, música y efectos. Corre en Edge con el FFmpeg de Claqueta. Usa three.js (MIT) y la letra Sora (OFL 1.1).

## Preparar para programar

1. Node.js 20 o superior.
2. `npm install`
3. Copiar los programas externos en `bin\`. No están en el repositorio por su tamaño:
   - `bin\ffmpeg.exe` y `bin\ffprobe.exe`: ver `bin\LEEME-FFmpeg.txt`.
   - `bin\whisper\` (`whisper-cli.exe` y sus `.dll`): ver `bin\whisper\LEEME-whisper.txt`.

## Usar

```
npm start         abre la app
npm run dist      crea el instalador en dist\
```

## Código

| Archivo | Qué hace |
| --- | --- |
| `src/main.js` | Ventana, archivos, conversión, exportación y control local |
| `src/app.js`, `src/pro.js` | Línea de tiempo, vista previa y herramientas |
| `src/efectos.js`, `src/color.js`, `src/kf.js` | Efectos, color y fotogramas clave |
| `src/exporter.js`, `src/formatos.js`, `src/exportar.js` | Exportación con FFmpeg |
| `src/control.js`, `tools/claqueta.js` | Control por consola |
| `tools/prueba*.js` | Pruebas |

Cada efecto existe dos veces, en la vista previa y en la exportación, y ambas deben dar la misma imagen.
