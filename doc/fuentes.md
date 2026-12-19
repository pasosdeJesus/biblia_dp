# Fuentes de referencia y su procedencia

**«Examina todo; retén lo bueno» (1 Tesalonicenses 5:21)**

Este documento registra **de dónde viene cada archivo de referencia** que usa
la revisión (`ref/`), con qué versión se trabaja y por qué. Su propósito es que
cualquier revisor futuro sepa contra qué se comparó la traducción y no reabra
decisiones ya tomadas.

- **Versión «congelada» por decisión editorial.** La primera pasada de
  traducción completa el NT con las fuentes aquí descritas. No se actualizan a
  mitad de camino: cambiar la fuente cambia la morfología y los números de
  posición, y eso obliga a repetir comparaciones.
- **Cada fuente tiene una ficha** con: ruta, qué contiene, origen, versión o
  fecha, licencia y qué herramientas la consumen.
- **Cuando se encuentre una diferencia contra la fuente**, se documenta en
  `herram/data/excepciones.json` (formato en
  [`REQ/10.md`](../REQ/10.md) §6), no se corrige el archivo de referencia.

---

## 1. Resumen

| Ruta | Fuente | Uso | Estado |
|---|---|---|---|
| `ref/sword_kjv/capitulos2003/` | KJV con Strong + morfología Robinson (módulo SWORD **KJV 2.9**) | Concordancia y morfología del NT (base principal) | Congelada: KJV 2.9 (2016-01-21) |
| `ref/sword_kjv/*.osis.xml` (sueltos) | Mismos módulos, por libro | Muestras de 1.8.1 (2023-01-06) y 1.9 (2023-08-27) | Solo referencia histórica |
| `ref/www.byztxt.com/` | `*.STV` (Textus Receptus - Editio Regia, 1550), `ST-SCR/*.SS2` (Scrivener 1894), `*.W27` (Westcott-Hort/NA27) | Contraste del texto griego por versículo | Congelada |
| `ref/reina_valera_geiger_nt/` | Reina-Valera «Moderna» (USFM) | Comparación en español | Congelada |
| `ref/reina_valera_1909/` | Reina-Valera 1909 (USFM con Strong), eBible.org | Contraste de nombres propios y vocabulario | Congelada |
| `ref/tr_parsed/` | Textus Receptus de M. A. Robinson con Strong y morfología (lecturas A/B entre barras), byztxt | Strong y morfología de cada palabra del TR | Congelada |
| `ref/web_usfx/` | World English Bible Classic, USFX | Base inglesa de la traducción del AT | Congelada |
| `ref/openscriptures_morphhb/` | WLC con Strong H y morfología (MorphHB) | AT: texto hebreo, Strong y morfología | Congelada |
| `ref/biblia_del_oso/` | Biblia del Oso 1569 (transcripción a español actual) | Consulta histórica de vocabulario | Solo consulta |

### Correspondencia con la bibliografía

Cada fuente tiene su entrada en [`libros/biblio.gbfxml`](../libros/biblio.gbfxml),
que es la que enlazan las notas `<citebib id="…"/>`:

| Fuente | `<bib id>` | Citas |
|---|---|---|
| KJV (módulo SWORD 2.9) | `KJV2003`, `TR-KJV2003`, `TR-BLB` | 864+ |
| Bizantino Robinson-Pierpont | `BYZ` | 5 |
| Scrivener 1894 | `SCR1894` | 0 (declarada) |
| Westcott-Hort / NA27 | `WH27` | 0 (declarada) |
| Reina-Valera (RVG) | `RVG2012` | 342 |
| WEB Classic (USFX) | `WEB` | 1169 |
| MorphHB (WLC) | `MORPHHB` | 0 (declarada) |
| Biblia del Oso / Stendal | `SE` | 325 |
| Textus Receptus | `TR` | — |

Estado del registro de citas: `node herram/valida-gbfxml.mjs citas --resumen` → todas
resuelven (2026-12-02). Ver [`REQ/11.md`](../REQ/11.md) para el detalle.

---

## 2. KJV con Strong y morfología (base del NT)

### 2.1 Ficha

- **Ruta:** `ref/sword_kjv/capitulos2003/{Libro}-{cc}.osis.xml`
  (configurado en `herram/lib/config.js:75`, `KJV2003_PATH_TEMPLATE`).
- **Contenido:** KJV 1769 palabra por palabra con `strong:G####`, morfología
  `robinson:*`, `lemma.TR:*` (lema griego) y posición `src="N"`.
- **Origen:** módulo SWORD **KJV 2.9** de CrossWire, publicado el
  **2016-01-21**. Se importó dividido por capítulos en 2025-10-13
  (commit `33eca0fe`).
- **Verificación de procedencia (2026-12-02):** comparado Gálatas completo
  (6 capítulos, 2.057 palabras) contra las ediciones publicadas de CrossWire:

  | Edición | Fecha | Diferencias con la copia local |
  |---|---|---|
  | KJV2006 | 2009-05-28 | 18 (y 5 palabras de menos) |
  | **KJV 2.9** | **2016-01-21** | **0** |
  | KJV 2.9a | 2016-02-07 | 241 |
  | KJV 2.10a | 2017-01-30 | (mismo remapeo que 2.9a) |

  Conclusión: la copia local **es KJV 2.9 bit a bit**.

### 2.2 Por qué no se actualiza

Entre **2.9 y 2.9a** (enero-febrero de 2016) CrossWire remapeó la morfología y
los Strong del módulo. En Gálatas eso cambia 241 de 2.057 etiquetas (≈12 %):

| Aspecto | KJV 2.9 (usada) | 2.9a / 2.10a (actual) |
|---|---|---|
| Adverbios | `ADV` | `ADV-S`, `ADV-N` (con sentido) |
| Pronombres personales | lema de la forma: `G1698`, `G5213`, `G2257`, `G2248`, `G5209`, `G2249`… | lema base: `G1473`, `G4771` |
| Cópula εἰμί | `G2076`, `G1526`, `V-PXI` | `G1510`, `V-PAI` |
| Demostrativos | `G5124` (τοῦτο) | `G3778` |

Actualizar arreglaría errores puntuales de 2.9, pero invalidaría las
comparaciones hechas con la morfología antigua. Decisión: **mantener 2.9** y
registrar las diferencias como excepciones.

### 2.3 Diferencias conocidas de 2.9

- **Fusión artículo + sustantivo.** En 2.9 algunas etiquetas unen dos Strong en
  un solo `<w src="12 15">` (KJV2006 los tenía separados). Efecto: el número
  del artículo se pierde o queda mal asignado.
- **2 Pedro 3:3: `strong:G2388` donde corresponde `G3588`.** τὰς (`T-APF`) es
  el artículo, y 2.9 le asigna G2388 (Ἰαννά, nombre propio de Lucas 3:24).
  Corregido en 2.9a. Registrado en `herram/data/excepciones.json`
  (`pedro2 → 3 → 3`) y en `libros/pedro2.gbfxml` la posición 12 se marca con
  G3588. **No se reporta a CrossWire**: la edición vigente ya no tiene el
  error.

---

## 3. Ediciones griegas de contraste

- **Ruta:** `ref/www.byztxt.com/`
- **Contenido:**
  - `*.STV` — Textus Receptus - Editio Regia de Stephanus (1550), 27 libros del NT.
  - `ST-SCR/*.SS2` — Scrivener 1894 (el TR que refleja el KJV), 30 archivos.
  - `*.W27` — Westcott-Hort / NA27 con variantes, 27 libros.
  - Archivos comprimidos originales (`BYZTXT.ZIP`, `SCR-TR.ZIP`, etc.) tal
    como se descargaron.
- **Formato:** encabezado `  C:V texto` y líneas de continuación; transliteración
  ASCII (`h`=η, `w`=ω, `y`=θ, `c`=χ, `f`=φ, `x`=ξ, `q`=ψ); variantes entre
  barras. Lector: `herram/lib/parsers/byztxt-parser.js`.
- **Uso:** (`herram/revision.mjs extraer`) muestra STV, SCR y W27 por versículo
  en el reporte, para distinguir lectura del TR y variante.
- **Licencia:** dominio público (textos griegos clásicos). El sitio
  `www.byztxt.com` es de Robinson y Pierpont; conservar `index.html` como
  constancia del origen.

---

## 4. Reina-Valera (comparación en español)

- **Ruta:** `ref/reina_valera_geiger_nt/`, archivos `NN_{Libro}-{cc}.usfm`
  (32 archivos, NT completo).
- **Contenido:** texto en USFM. El encabezado de cada libro dice
  `\id … Reina-Valera Moderna`.
- **Uso:** cuarta columna de comparación en el reporte (`revision.mjs reporte`,
  `revision.mjs extraer`).
- **Origen:** edición RVG (Reina-Valera Gómez) según la referencia del
  proyecto. **Licencia:** dominio público, cedido por su autor
  (`ref/reina_valera_geiger_nt/Licencia.txt`).

---

## 4 ter. Textus Receptus con Strong (contraste del griego)

- **Ruta:** `ref/tr_parsed/{libro}.UTR` (27 libros del NT).
- **Contenido:** Textus Receptus de M. A. Robinson, con Strong y morfología
  por palabra, en Beta-code sin acentos. Las lecturas entre barras `| A | B |`
  corresponden por comparación a Stephanus 1550 (A) y Scrivener 1894 (B), pero
  **el proyecto lo usa sobre todo para el Strong y la morfología**: para
  decidir el texto se prefiere `ref/www.byztxt.com/*.STV` (Editio Regia de Stephanus, 1550).
- **Origen:** <https://github.com/byztxt/greektext-textus-receptus>
  (`parsed/{CODIGO}.UTR`).
- **Licencia:** dominio público (datos de M. A. Robinson).
- **Uso:** decidir si una diferencia con el KJV2003 es fidelidad al TR o error
  del corpus (Strong equivocado, ausente o desfase de versificación). Ficha y
  formato en `ref/tr_parsed/README.md`.

---

## 4 bis. Reina-Valera 1909 (contraste de nombres)

- **Ruta:** `ref/reina_valera_1909/`, archivos `NN-{LIBRO}spaRV1909.usfm`
  (66 libros + `copr.htm` y firma PGP).
- **Contenido:** texto USFM con números Strong en línea
  (`\w palabra|strong="G####"\w*`), sin morfología.
- **Origen:** <https://ebible.org/Scriptures/spaRV1909_usfm.zip>
  (ficha: <https://ebible.org/spaRV1909>).
- **Licencia:** dominio público.
- **Uso:** contrastar nombres propios y vocabulario antiguo; ver
  `ref/reina_valera_1909/README.md` con la tabla de diferencias frente a
  SpaTDP. **No** se copia su texto a la traducción.

---

## 5. World English Bible (base de la traducción)

- **Ruta:** `ref/web_usfx/` (`eng-web_usfx.xml` y auxiliares).
- **Contenido:** WEB edición *Classic* (Tetragrámaton como «Yahweh»),
  **USFX**, con Strong hebreos `<w s="HXXXX">`.
- **Origen:** <https://ebible.org/usfx/>; edición estable 2020, generada con
  Haiola (23 Abr 2026 según el `README.md` local).
- **Licencia:** dominio público («World English Bible» es marca de eBible.org).
- **Uso:** fuente base del AT en inglés; se convierte a GBFXML con
  `herram/usfx2gbfxml.mjs`.

---

## 6. WLC con morfología (Strong y morfología del AT)

- **Ruta:** `ref/openscriptures_morphhb/wlc/{Libro}.xml`
  (`herram/lib/config.js:77`, `WLC_PATH_TEMPLATE`).
- **Contenido:** 39 libros del AT en OSIS: texto del Westminster Leningrad
  Codex con vocales y cantilación, `lemma` (Strong H) y `morph` (p. ej.
  `HVqp3ms`) por palabra.
- **Origen:** <https://github.com/openscriptures/morphhb>.
- **Licencia:** texto WLC en dominio público; el mapeo lemma+morph es
  **CC BY 4.0** (atribución a Open Scriptures Hebrew Bible).
- **Uso:** validación de Strong y morfología del AT (`valida-gbfxml.mjs libro`).

---

## 7. Biblia del Oso (consulta histórica)

- **Ruta:** `ref/biblia_del_oso/` (69 archivos de texto).
- **Contenido:** Biblia del Oso 1569 (Casiodoro de Reina), transcrita al
  español actual por Russell M. Stendal (terminada en 1996). Origen y nota
  completos en `ref/biblia_del_oso/fuente.txt`:
  <http://bibliadelososagradasescrituras1569.blogspot.com.co/2012/06/biblia-del-oso-sagradas-escrituras-1569.html>
- **Licencia:** dominio público (obra de 1569 y transcripción declarada de
  dominio público).
- **Uso:** consulta de vocabulario y giros; **no** es fuente de Strong ni se
  usa en la validación automática.

---

## 8. Cómo añadir o cambiar una fuente

1. Documentar aquí la ficha completa (rutas, origen, versión/fecha, licencia,
   consumidores) **antes** de usarla.
2. Si reemplaza a otra, medir el impacto como se hizo con KJV 2.9 vs 2.9a
   (contar diferencias en un libro completo) y anotar el resultado.
3. Registrar las diferencias conocidas en
   `herram/data/excepciones.json` con su `reason`.
4. Actualizar la tabla del §1.
