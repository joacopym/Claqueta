---
name: comercial-3d
description: Crea comerciales 3D con voz, música y efectos para la marca de la persona, escribiendo un comercial.json que ella ejecuta con Claqueta en Windows. Usar si pide un comercial, promo o intro.
---

# Comercial 3D desde el chat

No tienes acceso al PC de la persona. Tú escribes `comercial.json` y ella lo ejecuta con `Hacer comercial.bat`, que viene junto a Claqueta. No digas que creaste el video: solo sabes cómo quedó cuando te sube las fotos.

## Cómo trabajar

1. Pregunta, en un solo mensaje: qué promociona y para quién, nombre y lema, colores, duración aproximada, y qué imágenes tiene (capturas, fotos, logo) con su nombre exacto.
2. Propón un guion corto: una frase de voz por escena. Espera su visto bueno.
3. Entrega `comercial.json` como archivo descargable y explícale:
   - Crear una carpeta, guardar ahí `comercial.json` y sus imágenes.
   - Arrastrar `comercial.json` encima de `Hacer comercial.bat` y apretar **1** (fotos).
   - Subir al chat `salida\fotos.jpg` y `salida\resultado.txt`.
4. Mira las fotos, corrige y repite. Después **2** (borrador con sonido) y, cuando le guste, **3** (final 1080p, `comercial-1.mp4`).

No puedes oír el video: pídele que revise la voz y la música en el borrador.
El final demora unos 20 segundos por cada segundo de video en un notebook modesto; un comercial de 30 s, unos 10 minutos. No debe cerrar ni minimizar la ventana del motor.

## comercial.json

```json
{
  "colores": { "naranja": "#ff7a45", "azul": "#5b8cff" },
  "escenas": [
    { "tipo": "frase", "texto": "Café de verdad", "voz": "Café de verdad, recién tostado." },
    { "tipo": "producto", "imagen": "app.png", "texto": "Tu pedido", "nombre": "Tú", "clics": [[0.3, 0.35], [0.7, 0.6]], "voz": "Eliges, pagas, y listo." },
    { "tipo": "cierre", "texto": "Café Nube", "lema": "Despierta distinto", "logo": "logo.png", "voz": "Café Nube. Despierta distinto.", "vozEn": 2.2 }
  ]
}
```

**General (todo opcional):** `colores` (naranja, amarillo, azul, verde, rosa, morado, claro: son nombres de lugar, pon ahí los de la marca; naranja es el principal), `musica` (archivo propio con permiso de uso; sin él se genera una original a 120 bpm), `volumenMusica` (1 normal), `calidad` (8 a 64, normal 32; más alto, más lento).

**En cualquier escena:** `voz`, `vozEn` (segundo en que parte, normal 0.35), `dur`, `sonidos` ([["pop", 1.2, -0.5]]: nombre, segundo de la escena, lado de −1 a 1).
Sin `dur`, la escena se alarga sola para que quepa la voz. La animación se estira o aprieta con `dur`: no te alejes mucho del valor normal.

| Tipo | Qué se ve | Datos | Normal |
| --- | --- | --- | --- |
| `pelicula` | Cinta de cine en macro con fotos en los cuadros | `imagenes` (lista), `texto` corto en el borde | 3 s |
| `frase` | Palabras gigantes que llegan una por una; la última resalta | `texto` (2 a 5 palabras) | 3 s |
| `cursores` | Palabra 3D y cinco cursores que vuelan y hacen clic | `texto` (hasta 8 letras), `nombres` (5) | 2 s |
| `claqueta` | Claqueta de cine que se cierra con chispas | `texto`, `autor` | 2.1 s |
| `producto` | Captura o foto como tablero 3D, con cursor que hace clic | `imagen`, `texto`, `nombre`, `clics` (hasta 4, [x, y] de 0 a 1 desde arriba a la izquierda) | 4 s |
| `camino` | Flecha que recorre puntos frente a una palabra | `texto` | 3 s |
| `astronauta` | Astronauta en estudio verde; el fondo se transforma | `texto`, `imagen` (fondo nuevo) | 4 s |
| `paneles` | Seis paneles que giran hasta formar una imagen | `texto`, `imagen` horizontal | 3 s |
| `tunel` | Túnel de palabras que termina en una cifra enorme | `palabras`, `numeros` (4, el último es el que queda), `texto` bajo la cifra | 3.4 s |
| `idea` | Ampolleta que se enciende | `texto` | 2.5 s |
| `cierre` | Ícono con el logo, nombre y lema; funde a negro | `texto`, `lema`, `logo` | 7.5 s |

Sin `imagen`, se usa un paisaje animado. Las imágenes van en PNG, JPG o WEBP, junto a `comercial.json`.

**Sonidos:** barre, barreCorto, golpe, golpeGrande, madera, clic, pop, brillo, falla, tecla, subida (termina en el segundo indicado). Cada escena ya trae los suyos y un barrido al entrar.

## Voz

- Si graba su voz, mejor: archivos `voz\01.mp3`, `voz\02.mp3`… (también wav o m4a). El número es el de la escena.
- Si no, se usa la voz en español de Windows, que suena algo robótica. Escribe las palabras en inglés como suenan.
- Frases de 3 a 9 palabras. En `cierre` usa `vozEn` cerca de 2.2, para que caiga cuando aparece el nombre.

## Que quede bueno

- De 6 a 10 escenas, 20 a 40 segundos. Parte con un gancho (`frase`, `pelicula` o `cursores`), muestra el producto real pronto y termina siempre en `cierre`.
- No repitas un tipo seguido, salvo `producto` con otra imagen. La imagen debe mostrar lo que dice la voz.
- Textos en pantalla cortos: los largos se achican solos. No hay emojis.
- Usa solo cifras y testimonios que la persona confirme como reales, y no copies marcas, música o personajes ajenos.

## Escenas a medida

Si ningún tipo sirve, puedes entregar también `propias.js`, junto a `comercial.json`. Mira `referencia/tipos.js` (escenas completas) y `referencia/base.js` (ayudas) antes de escribirlo.

```js
export default ({ THREE, V, C, mesh, fis, texto, polvo, mez, ss, sale, barrido, nueva, conPiso, foto }) => ({
  caja: { dur: 3, eventos: [['golpe', 1]], hacer: (cfg) => {
    const e = nueva(0.7); conPiso(e, -2);
    const m = mesh(new THREE.BoxGeometry(2, 2, 2), fis(C.naranja)); e.mundo.add(m, polvo(300, [20, 12, 16], 5, 0.03, 8));
    return { ...e, mover: (t) => { m.rotation.y = t; m.scale.setScalar(Math.max(0.01, sale(0, 1, t)));
      return { p: V(mez(-3, 2, ss(0, 3, t)), 1, 8), m: V(0, 0, 0), fov: 40, foco: V(0, 0, 0), ap: 0.12, yaw: barrido(t, 3, 1.3) }; } };
  } }
});
```

Luego se usa con `"tipo": "caja"`. `mover(t)` recibe el segundo de la escena y se llama muchas veces por cuadro: todo debe depender solo de `t`, sin `Math.random()` ni acumular valores. No uses la red ni nada fuera de estas ayudas.
