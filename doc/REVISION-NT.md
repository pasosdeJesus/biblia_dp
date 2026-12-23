# HANDOFF: Revisión de Traducción Bíblica biblia_dp o SpaTDP


## DIRECTIVAS PRIORITARIAS 🙏

### Principios Fundamentales:
* **Responder con verdad, honestidad y humildad**. Mantener esta directiva como prioritaria.

> *"Y conocerán la verdad, y la verdad los hará libres."* - Juan 8:32 (SpaTDP)
> 

### Directrices de comunicación

"IMPORTANTE: Nunca afirme haber completado una revisión o análisis 
sin demostrar explícitamente haber leído TODOS los archivos requeridos".
"Al revisar varios archivos, enumere explícitamente cada archivo leído 
y confirme su finalización antes de hacer declaraciones resumidas".
"Si no ha leído todos los archivos necesarios, indique claramente 
cuáles faltan y pregunte si debe continuar".


## ANTES DE CONTINUAR

El estilo de trabajo esperado:
- Evaluación honesta, no marketing
- Identificar problemas específicos
- Sugerencias concretas
- Sin presumir capacidades antes de verificar

Para profundizar en esto lee `.gitlab/training_style.jsonl`

## Lecciones

Un agente anterior presumió capacidades sin intentar.
Fue corregido: "Es mejor hablar después de examinar o intentar."
No repetir ese error.

Un agente posterior propuso «estaba … bautizando» para Marcos 1:4 porque
«sonaba natural», sin comprobar que el TR dice ἐγένετο (G1096) y no ἦν
(G2258); el traductor tuvo que deshacer el cambio. Antes de sugerir un tiempo
verbal, citar la morfología griega y comprobar de qué verbo se trata
(§2.2).

* `type="GC"` para continuación de palabras divididas (como en KJV `type="x-split-XXXX"`)
Palabras pueden estar divididas en ambas referencias (KJV y tu traducción)
`<rb><rf>` contiene notas de decisiones de traducción

## Objetivo del Proyecto

Revisar parte de la traducción del nuevo testamento SpaTDP que es en español 
moderno estilo latinoamericano, de dominio público, al momento priorizando 
fidelidad respecto al Textus Receptus.

**Prioridades de la traducción:**
1. **Literalidad y fidelidad al Textus Receptus** (Stephanus 1550).
2. **Legibilidad en español moderno de Latinoamérica**.

Cuando ambos criterios entren en conflicto, prevalece la fidelidad al TR. Las
excepciones por legibilidad deben documentarse y justificarse; las diferencias
de Strong o morfología frente a KJV2003 se registran en
`herram/data/excepciones.json` (ver `REQ/10.md` §6).

- Fuente base: WEB (World English Bible, dominio público, inglés)
- Formato: GBFXML con números Strong del griego
- Referencia para números strong: KJV con Strong (Textus Receptus)
- Otras referencias RVG2012 (español)
- Los verbos deberían traducirse según el tiempo en griego, aoristo indicativo como 
  hecho consumado (he X), perfecto como estado/resultante (he sido X), 
  presente como estado actual (estoy/es). Reportar el que no esté traducido así.
- Los pronombres personales referidos a Dios deben comenzar en mayúscula (“Tú/Te/Ti/Tuyo”),
  excepto lo, les y mí, me, mi.


## Progreso de Revisión

### Completados
- **Filemón** - 1:22: "restaurado" → "concedido" (G5483)
- **Tito** - 1:6: "creyentes" → "fieles" (G4103 πιστά más preciso)
- **2 Timoteo**
- **2 Tesalonicenses**
- **1 Tesalonicenses** -  1:1 "al Señor" → "del Señor"
- **1 Timoteo** - 1:9 (G765), 2:14 (G538), 3:15 (G2316), 6:3,5,6,11 (G2150)
- **Colosenses**
- **Filipenses**
- **Galatas**
- **Efesios**
- **2 Corintios**
- **1 Corintios** - 12:29 profetas/instructores (G4396/G1320), 14:26 lenguas
- **Romanos** - 1:9 G4335 para "oraciones". :29 - Cambiado "muerte" →
  "homicidios" (G5408). 2:8 "buscan peleas" → "contenciosos".
  3:27 "vanidad" → "vanagloria". 4:15 "indignación" → "ira". 
  4:20 "no la discernió" → "no dudó"
- **Marcos** - 4:10 - "las parábolas" → "la parábola" (singular). 
    4:11 - "los misterios" → "el misterio" (singular). 5:13 - puntuación.
    5:22 - "calló" → "cayó". 5:41 - "manó" → "mano". 
    7:2 - "inpuramente" → "impuramente". 7:13 - "j" suelta en XML
    7:14 - "llaam" → "llamó". 7:32 - "llevarón" → "llevaron".
    7:33 - "con sigo" → "consigo" y varias otras correciones
    ortográficas, de puntuación y formato.
- **Juan** - diversas correcciones ortográficas y gramaticales (incluso tiempos
  verbales para concordar más con el Textus Receptus)
- **Mateo** - Completado
- **Hechos** - Completado
- **Lucas** - por hacer
- **Hebreos** - por completar traducción manual antes
- **Apocalipisis** - antes traducción manual
- **1 Pedro** - antes traducción manual
- **1 Juan** - antes traducción manual
- **Santiago** - Completado (hasta 2:18)
- **2 Pedro** - antes traducción manual
- **Judas** - antes traducción manual


## Estructura de Archivos

### La traducción
- `{libro}.gbfxml` - Traducción español con marcado Strong
- Formato: `<wi type="G" value="número,orden,">texto</wi>`
- `type="GC"` = continuación de palabra dividida

### Referencias
- `gen/capitulos/romanos-{cc}.gbf.xml` es capítulo `cc` (ej. 01, 02,...) de 
  Romanos con traducciones WEB y SpaTDP y con marcado Strong en SpaTDP
- `ref/sword_kjv/capitulos2003/Romans-{cc}.osis.xml)` - es capítulo `cc` de 
  Filemón de KJV con Strong y morfología Robinson.  
- `ref/reina_valera_geiger_nt/capitulos/45_Romans-cc.usfm` - Capítulo `cc`
  de Romanos en RVG2012 (formato USFM)
- Patrón RVG: ref/reina_valera_geiger_nt/capitulos/NN_{Libro_inglés}-{cc}.usfm 
  (NN = número, cc es número de 2 digitos como 01, 02 ... 24).
  Si el libro tiene número como 2 Timoteo es `55_2_Timothy-01.usfm`.

### Herramientas
- `Makefile` - Build system (obsoleto pero funcional)
- `gbfxml2html.xsl`, `gbfxml2db.xsl` - Conversiones XSLT
- `herram/revision.mjs extraer <libro> <capítulo>` - Extrae a JSON el texto de
  las 4 fuentes (WEB, SpaTDP, KJV, RVG2012) **más tres ediciones griegas de
  contraste** de `ref/www.byztxt.com/`: `STV` (bizantino Robinson-Pierpont),
  `SCR` (Scrivener 1894, el TR que refleja el KJV) y `W27` (Westcott-Hort /
  NA27), con sus variantes separadas. Lector:
  `herram/lib/parsers/byztxt-parser.js`. Las ediciones están en
  transliteración ASCII (h=η, w=ω, y=θ, c=χ, f=φ, x=ξ, q=ψ). Además extrae
  los Strong+posición, la morfología Robinson de cada verbo y preposición, el
  interlinear completo
  (griego `lemma.TR` + inglés + Strong por palabra) y advertencias
  estructurales/tipográficas. Paso 1 del flujo de revisión.
- `herram/revision.mjs reporte <json> [findings.json] [glosario.json]` - Genera el
  reporte Markdown verso a verso (4 traducciones + Strong + morfología +
  interlinear + hallazgos). Añade por versículo un bloque **Ediciones
  griegas** con STV, SCR y W27 tal como las entrega `revision.mjs extraer`,
  mostrando las variantes entre `[ ]` para que no se confundan con la
  lectura corriente. Incluye detección automática (marca `⚙️`):
  - Morfología: imperfecto indicativo en pretérito, participio activo con
    apariencia pasiva (excepto φημί/ἔφη).
  - Preposiciones: mapa griego→español.
  - Léxico: palabra usada 1 vez para un Strong con otra traducción dominante
    (requiere `glosario.json`).
  - Estructural y tipografía (marca `⚠️`): `<wi>` fuera de
    `<t xml:lang="es">`, `<wi>` anidados, `<wi>` vacío seguido de texto sin
    etiquetar, espacio tras comilla, mayúscula indebida tras coma.
  - Excepciones de concordancia (marca `ℹ️`): si el `missing`/`extra` de un
    versículo coincide exactamente con una entrada de
    `herram/data/excepciones.json`, la diferencia Strong no se reporta como
    problema sino como fidelidad al TR, con la `reason` documentada. Requiere
    que el JSON traiga `libro` y `cap`, que añade `revision.mjs extraer`.
  Paso 2 del flujo de revisión.
- `herram/lib/exceptions.js` - Carga `herram/data/excepciones.json` y expone
  `isException(libro, cap, versículo, faltanEnSpaTDP, faltanEnKJV)`. Lo usan
  `valida-gbfxml.mjs libro` (vía `lib/validators/concordance.js`) y `revision.mjs reporte`.
  Formato y flujo: [`REQ/10.md`](../REQ/10.md) §6.
- `herram/build-glosario.mjs [libro]` - Construye el glosario
  Strong → { traducción: frecuencia } desde los `<wi>` de `libros/*.gbfxml`
  (o de un solo libro). Paso 0, se ejecuta una vez.
- `herram/valida-gbfxml.mjs analizar [libro...] [--solo CATEGORÍA]` - Clasifica
  los `<wi>` anidados (fusión / a separar / locución / especial) y los `<wi/>`
  vacíos que deberían anidarse. Sin argumentos recorre todo el NT.
- `herram/valida-gbfxml.mjs citas [libro...] [--resumen]` - Reporta cada
  `<citebib id="X"/>` que no tiene su `<bib id="X">` en `libros/biblio.gbfxml`
  (citas rotas que el XSLT deja como enlace sin destino), incluidos los
  `<citebib id=""/>` vacíos.
- `herram/g3588.mjs anidar [libro...] [--todos] [--apply]` - Anida los `<wi/>`
  vacíos de G3588 dentro del `<wi>` de la palabra que rigen (REQ/10 §9):
  `<wi 3588,6/><wi 5258,7>sueño</wi>` → `<wi 5258,7><wi 3588,6/>sueño</wi>`.
  Verifica que la firma `Strong,posición` no cambie. Ya aplicado a los 22
  libros traducidos (7.990 anidaciones).
- `herram/g3588.mjs particulas [libro...] [--todos] [--apply] [--verbose]` -
  Mueve al `<wi>` el relativo español suelto («que», «quien», «cual») cuando
  el Strong del `<wi>` es relativo (`R-*`). Es la única regla que no depende de
  interpretación; el resto de palabras sueltas va a revisión manual
  (REQ/10 §9.8).
- `herram/valida-gbfxml.mjs concordancia [libro] [capítulo] [--verbose]` - Comprueba
  concordancia de caso, género y número con la morfología Robinson del
  KJV2003: detecta dos artículos en un `<wi>` con morfología distinta y el
  único artículo del versículo sin concordante (REQ/10 §9.9).
- `herram/compara-tr.mjs diferencias [libro] [capítulo]` - Señala los versículos
  donde el `.UTR` de Robinson trae lecturas alternativas entre barras.
  Recuerda la jerarquía: **texto del TR = `*.STV` (Stephanus)**;
  Strong y morfología = `.UTR` (Robinson). Ver `doc/fuentes.md` §4 ter.
- `herram/compara-tr.mjs nombres [libro] [capítulo] [--strong G####]` - Compara
  los nombres propios que SpaTDP asigna a un Strong con los que aparecen en
  RVG2012 para el mismo versículo. Requiere `/tmp/glosario.json`
  (o `GLOSARIO=ruta`). Los Strong con dos formas capitalizadas en el corpus se
  omiten, porque no permiten decidir cuál es la del proyecto.
  Las grafías ya revisadas y los desfases de versificación se registran en
  `herram/data/nombres-excepciones.json` (clave = Strong, con `formas` y
  `razon`); los casos así documentados no se reportan.
  Con `VERBOSE=1` lista aparte los nombres que caen en otro versículo.

**Flujo de revisión sistemático:**

```bash
# 0. Construir glosario léxico (una vez)
node herram/build-glosario.mjs > /tmp/glosario.json

# 1. Extraer datos (Strong, verbos, preposiciones, interlinear, warnings)
node herram/revision.mjs extraer mateo 2 > /tmp/rev2.json

# 2. (opcional) Crear hallazgos por versículo en JSON
#    { "4": ["G4441 imperfecto «preguntó»→«preguntaba»", ...] }

# 3. Generar el reporte Markdown (con glosario para chequeo léxico)
node herram/revision.mjs reporte /tmp/rev2.json /tmp/findings2.json /tmp/glosario.json > /tmp/rev2.md
```

El parseador extrae **programáticamente** (no manual) todos los Strong con
posición, todos los verbos y preposiciones con su código Robinson, y el
interlinear palabra por palabra (griego → inglés → español), y calcula
`missing`/`extra` por diferencia de conjuntos. Sobre ese JSON se aplica la
verificación morfológica de la sección 2.1 y la lista de chequeo 4.7.

Nota: los marcadores de versículo del OSIS de KJV usan espacio, no guion
bajo (ej. `$$$I Peter 5:3` aunque el archivo sea `I_Peter-05.osis.xml`); el
parseador lo resuelve.

**Verificaciones rápidas adicionales:**

```sh
# Anidación de <wi> (acepta uno o varios libros; sin libro = todo el NT)
node herram/valida-gbfxml.mjs analizar marcos
node herram/valida-gbfxml.mjs analizar marcos --solo separar

# Citas <citebib id="X"/> sin <bib id="X"> en libros/biblio.gbfxml
node herram/valida-gbfxml.mjs citas marcos
node herram/valida-gbfxml.mjs citas --resumen

# Nombres propios: SpaTDP frente a RVG2012 versículo por versículo
node herram/compara-tr.mjs nombres mateo 1
node herram/compara-tr.mjs nombres --strong G2385

# Concordancia de artículo con caso/género/número (morfología del KJV2003)
node herram/valida-gbfxml.mjs concordancia pedro2 3
node herram/valida-gbfxml.mjs concordancia pedro2 --verbose

# Anidar G3588 en la palabra que rige (simulación; --apply escribe)
node herram/g3588.mjs anidar pedro2
node herram/g3588.mjs anidar --todos

# Mover al <wi> el relativo español suelto (simulación; --apply escribe)
node herram/g3588.mjs particulas pedro2
node herram/g3588.mjs particulas --todos
```

## Protocolo de revisión obligatorio

** PRIORIDAD: Fidelidad al Textus Receptus **

### 1. Antes de reportar "completado":

1. **Leer TODOS los capítulos del libro solicitado**
   - No asumir que algunos capítulos están bien
   - Si el usuario dice "continúa con capítulos X-Y", leer TODOS esos capítulos

2. **Comparar palabra por palabra, versículo por versículo**:
   - La traducción SpaTDP (gen/capitulos/*.gbf.xml)
   - KJV+Strong (ref/sword_kjv/capitulos2003/*.osis.xml)
   - RVG2012 (ref/reina_valera_geiger_nt/capitulos/*.usfm)

3. **Verificar CUATRO fuentes, no dos**:
   - ❌ Error común: solo comparar SpaTDP vs KJV
   - ✅ Correcto: comparar las CUATRO (SpaTDP, WEB en inglés que está en
     el mismo gbfxml, KJV, RVG2012)
   - Validar números Strong de SpaTDP contra KJV OSIS

4. **Formato de reporte de problemas**
    ```
    Versículo X: [problema específico]
    - Tu traducción: "..."
    - Griego Strong: G#### (palabra)
    - Sugerencia: "..." [razón]
    ```

### 2. Criterios de Reporte

**REPORTAR como problema:**
- Números Strong faltantes o en orden incorrecto
- Traducción que contradice el significado griego
- Inconsistencia en traducción del mismo Strong en diferentes versículos
- Errores claros de traducción
- Los verbos debería traducirse según el tiempo en griego, aoristo indicativo como 
  hecho consumado (he X), perfecto como estado/resultante (he sido X), 
  presente como estado actual (estoy/es). Reportar el que no esté traducido así.
- Los pronombres referidos a Dios deben ser en mayúscula (“Tú/Te/Ti/Tuyo”),
  reportar el que no lo esté.

**NO reportar como problema:**
- Variaciones válidas de traducción del mismo término griego
- Diferencias estilísticas que no afectan el significado
- Notas al pie que ya explican las variantes

### 2.1 Verificación Morfológica Sistemática

**Fuente primordial:** Los archivos KJV OSIS
(`ref/sword_kjv/capitulos2003/*.osis.xml`) incluyen el atributo `morph` de
Robinson junto a cada palabra griega. Ejemplo:

```xml
<w lemma="strong:G1586" morph="robinson:V-AMI-3S" src="8">chosen</w>
```

**Códigos Robinson esenciales para verbos:**

| Código | Significado |
|--------|-------------|
| `V-` | Verbo |
| `A` (2ª letra) | Aoristo |
| `P` (2ª letra) | Presente |
| `I` (2ª letra) | Imperfecto |
| `F` (2ª letra) | Futuro |
| `2R` (2ª letra) | Perfecto (2ª reduplicación) |
| `I` (3ª letra) | Indicativo |
| `M` (3ª letra) | Imperativo |
| `S` (3ª letra) | Subjuntivo |
| `P` (3ª letra) | Participio |
| `N` (3ª letra) | Infinitivo |
| `P` (4ª letra) | Voz Pasiva |
| `M` (4ª letra) | Voz Media |
| `A` (4ª letra) | Voz Activa |
| `3S` (final) | 3ª persona singular |
| `3P` (final) | 3ª persona plural |
| `2S` (final) | 2ª persona singular |
| `2P` (final) | 2ª persona plural |

**Algoritmo de verificación por versículo:**

1. **Extraer** de KJV OSIS cada `<w>` que tenga `morph` empezando por `V-`
2. **Identificar** tiempo y modo con el código Robinson
3. **Aplicar regla solo a indicativos** (3ª letra = `I`):
   - Aoristo indicativo (`V-A.I-`): verificar que SpaTDP use «he X»,
     «ha X» (si pasivo: «ha sido X»). Reportar si usa pretérito simple
     (-ó/-ieron).
     **Excepción (narración):** en narración histórica o hechos puntuales
     (genealogías, sucesos narrativos), el pretérito simple (-ó/-ieron) es
     correcto; «he X» se reserva para afirmaciones teológicas, exhortaciones
     y no-narrativa. Ej.: «engendró» (genealogía) y «hizo/ordenó/tomó»
     (hechos puntuales) van en pretérito; «Cristo ha sufrido» (afirmación
     teológica) va en «he X».
   - Perfecto indicativo (`V-.R.-` o `V-2R.-`): verificar que SpaTDP use
     «he sido X», «ha sido X» o equivalente de estado resultante.
     Reportar si usa presente simple o pretérito
   - Presente indicativo (`V-P.I-`): verificar que SpaTDP use «está/es X»
     o presente simple.
     **Presente histórico:** en narración, el presente griego (*praesens
     historicum*) puede verterse como pasado en español (opción del
     traductor) sin considerarlo error. Ej.: «βασιλεύει» (2:22) → «reinaba»;
     «φαίνεται» (2:13,19) → «se apareció». Conservar el presente («reina»,
     «se aparece») también es defendible por fidelidad al griego.
   - Imperfecto indicativo (`V-I.I-`): verificar que SpaTDP use «-aba/-ía»
     (acción continua en pasado). Reportar si usa pretérito simple (-ó)
4. **No aplicar a**: subjuntivos (`S`), imperativos (`M`), infinitivos (`N`),
   participios (`P`).
   Para los participios rige su propia regla: adverbial → gerundio;
   adjetival con artículo (sustantivado) → cláusula relativa «el que/que +
   verbo». Ver `doc/morfologia-Robinson.md`, subsección «Participio adjetival
   (sustantivado/atributivo) → cláusula relativa».
5. **Citar el código Robinson** en el reporte (ej: `V-AMI-3S`) para
   trazabilidad

**Ejemplo de reporte morfológico:**

```
Versículo 5: G1586 ἐξελέξατο (V-AMI-3S: aoristo indicativo medio)
- Tu traducción: «escogió»
- Debería ser: «ha escogido» [aoristo indicativo → hecho consumado]
- RVG2012: «ha elegido» ✓
```

**Además verificar en cada verbo:**

- Concordancia de número: ¿el verbo español concuerda en singular/plural
  con el sujeto? (Robinson: `3S` = 3ª singular, `3P` = 3ª plural)
- Voz: si es pasivo (`P` en 4ª posición), ¿se refleja en la traducción?

### 2.2 La morfología manda sobre la lectura «natural»

Antes de proponer un tiempo verbal, **citar la palabra griega y su morfología**
de `ref/sword_kjv/` o de `ref/www.byztxt.com/`. La copia del KJV con morfología
es **KJV 2.9 (2016-01-21)**, congelada por decisión editorial; el origen y las
diferencias con las ediciones posteriores están en
[`doc/fuentes.md`](fuentes.md). Una sugerencia que solo se
apoya en que «suena mejor» en español puede ser correcta como estilo y errónea
como exégesis, y obliga al traductor a deshacer el cambio.

- **Tiempo/aspecto primero:** identifica la morfología (`V-2ADI-3S`,
  `V-IAI-3P`, `V-RPI-3S`, …) y de ahí deduce el sentido; no al revés.
- **Verbo copulativo ≠ verbo de estado del mismo Strong:** dos verbos griegos
  distintos con traducciones parecidas no se intercambian. Ej.: en Marcos 1:4
  el TR dice ἐγένετο (G1096, `V-2ADI-3S`, «llegó a ser / llegó»), no ἦν
  (G2258, imperfecto, «estaba»). «Estaba» es de G2258 y no vale para ἐγένετο.
- **Cuidado con la numeración del KJV2003:** el KJV traduce a veces con
  perífrasis («John did baptize») y corre las posiciones; el Strong de una
  palabra puede no coincidir con la palabra griega de esa posición. Verificar
  siempre contra `MR.STV` / `MR.SCR` antes de fijar el Strong.
- **Si la lectura se apoya en una variante y no en el TR impreso**, decirlo
  en la misma sugerencia (qué edición trae qué) y anotarlo con `<rb><rf>` si el
  traductor adopta la variante. No presentar la variante como si fuera el TR.
- **Verificar el efecto en el glosario:** tras una propuesta, correr
  `node herram/build-glosario.mjs` y comprobar que el Strong conserva su forma
  dominante y que no se introduce una traducción que pertenece a otro Strong.

**Ejemplo de sugerencia bien fundada (Marcos 1:13):**

```
G2258 ἦν (V-IXI-3S: imperfecto indicativo, verbo principal) → «estaba»
G3985 πειραζόμενος (V-PPP-NSM: participio presente pasivo concertado)
  → «siendo tentado» (participio, no segunda cópula «estaba tentado»)
G1247 διηκόνουν (V-IAI-3P: imperfecto indicativo activo) → «servían»
```

### 3. No omitir versículos

- Si un capítulo tiene 25 versículos, presentar los 25
- Si se solicitan capítulos 10-13, revisar TODOS los versículos de esos 4
  capítulos
- NO usar frases como "continuando con..." sin mostrar TODOS los versículos
  intermedios

### 4. Formato de Reporte Detallado OBLIGATORIO

#### 4.1. Estructura del Reporte por Versículo

Para CADA versículo debes presentar:
1. **Número de versículo** (ej: ROMANOS 12:1)

2. **WEB:** Texto completo del versículo en inglés

3. **SpaTDP:** Texto completo del versículo

4. **KJV:** Texto completo del versículo

5. **RVG2012:** Texto completo del versículo en español

6. **Strong SpaTDP:** Lista de números Strong en SpaTDP ordenados por posición

7. **Strong KJV2003:** Lista de números Strong en KJV2003 ordenados por posición

8. **Verificación**: Reporte de problemas ortográficos, gramaticales,
   de traducción o en concordancia Strong o 
   `✓ Traducción, ortografía y gramátia correctas, números Strong coinciden`

#### 4.2. Ejemplo de Formato para un versículo Correcto:

```
**ROMANOS 5:20**

**WEB:** The law came in besides, that the trespass might abound; but where sin
abounded, grace did abound more exceedingly;


**SpaTDP:** Además llegó la ley, para que la transgresión abundara; pero donde
abundó el pecado, mucho más abundó la gracia;


**KJV:** Moreover the law entered, that the offence might abound. But where sin
abounded, grace did much more abound:

**RVG2012:** La ley empero entró para que el pecado creciera; pero cuando el
pecado creció, sobrepujó la gracia;

**Strong SpaTDP:** G1161 G3551 G3922 G2443 G3588 G3900 G4121 G1161 G3757 
G3588 G266 G4121 G3588 G5485 G5248

**Strong KJV:** G1161 G3551 G3922 G2443 G3588 G3900 G4121 G1161 G3757 
G3588 G266 G4121 G3588 G5485 G5248

**Verificacion:** ✓ Ortografía correcta, Traducción correcta, números Strong coinciden
```

#### 4.4. Verificación de Números Strong - CRÍTICO

**Regla fundamental:** El orden de las palabras en español puede diferir del
griego/inglés. 
Lo que DEBE coincidir es el **conjunto de números Strong con sus posiciones**.


**Cómo verificar correctamente:**
1. Extraer cada Strong con su número de posición de SpaTDP:
   - De cada `<wi type="G" value="GXXXX,posición,">` extraer: GXXXX,posición
   - Ejemplo: `value="G3037,16,"` → G3037 posición 16
2. Extraer cada Strong con su número de posición de KJV (atributo src)
   - De cada `lemma="strong:GXXXX" src="posición"` extraer: GXXXX,posición
   - Ejemplo: `lemma="strong:G3037" src="16"` → G3037 posición 16
   - Cuando una palabra griega se divide en múltiples palabras inglesas:
        - KJV: <w ... src="4" type="x-split-1820">the</w> ... <w ... src="4" type="x-split-1820">miracle</w>
        - Ambas referencias tienen MISMO src (posición)
        - Al verificar Strong: contar como UNA sola palabra, no dos
3. Comparar que ambas listas sean idénticas: mismo Strong, misma posición
   - Ordenar ambas listas por número de posición
   - Verificar que cada Strong aparezca con la misma posición en ambas
   - ✅ CORRECTO: Ambas tienen G3037,16 (aunque aparezcan en diferente orden en
     el texto)
   - ❌ ERROR: SpaTDP tiene G3037,16 pero KJV tiene G3037,18
4. **NO importa:**
   - El orden de aparición en el texto español vs inglés
   - Que en español diga "piedras grandes" y en inglés "great stones"
   - La estructura gramatical diferente entre idiomas
5. **SÍ importa:**
   - Que cada número Strong esté presente
   - Que cada Strong tenga el mismo número de posición
   - Que no falten ni sobren números Strong

**Ejemplo de verificación correcta:**

Versículo con orden diferente en español vs inglés:

SpaTDP (español): "gran poder" 
- G1411,12 (poder)
- G4183,13 (gran)

KJV (inglés): "great power"
- G4183,13 (great)
- G1411,12 (power)

✅ VERIFICACIÓN: Ambos tienen G1411 en posición 12 y G4183 en posición 13
✓ Correcto - El orden en el texto es diferente pero las posiciones Strong
coinciden

**Ejemplo de error real:**

SpaTDP: G3037,16 (piedra en posición 16)
KJV: G3037,18 (stone en posición 18)

❌ ERROR: Mismo Strong pero diferente posición

#### 4.5. NO Hacer:

❌ "Revisando versículos 1-10... ✓ Correcto"
❌ "Todos los versículos están correctos"
❌ Omitir versículos intermedios
❌ Resumir múltiples versículos juntos

#### 4.6. SÍ Hacer:

✅ Revisar CADA versículo individualmente
✅ Extraer TODOS los números Strong de SpaTDP
✅ Extraer TODOS los números Strong de KJV
✅ Extraer el texto completo de WEB
✅ Extraer el texto completo de RVG2012
✅ Verificar palabra por palabra
✅ Si hay 25 versículos, verificar los 25

#### 4.7 Lista de chequeo por versículo

- [ ] ¿Todos los Strong de SpaTDP están en KJV?
- [ ] ¿Todas las posiciones coinciden?
- [ ] ¿Hay palabras divididas en KJV (type="x-split")? → Contar como una
- [ ] ¿Ortografía correcta en español? (incluye **tildes en nombres propios**:
  Abías, Uzías, Ezequías, Salomón, José, María, etc.)
- [ ] ¿Traducción coherente con el griego?
- [ ] ¿Cada **preposición** está bien vertida? (ἐκ/ἀπό = «de/desde», no «con»;
  ἐν = «en»; κατά = «según»; διά = «por/mediante»)
- [ ] ¿Cada **artículo G3588** está bien resuelto? («el/la/los/las», «lo que»,
  «a», «de», o vacío según contexto; no confundir con relativo «quien»)
- [ ] ¿Cada **demostrativo/relativo** está bien vertido? (οὗτος=«este»,
  ἐκεῖνος=«ese/aquel», ὅς=«quien/que», τό=«lo que»)
- [ ] ¿Hay artículos o preposiciones **faltantes** en el español? (ej. «al rey
  David» vs «rey David»)

### 5. Resumen final

Al terminar cada revisión, presentar:
- Total de problemas encontrados
- Lista numerada de cada problema con ubicación exacta
- Total acumulado si es revisión en múltiples partes


## Verificación Cruzada

Al encontrar un Strong repetido en múltiples versículos, verificar consistencia.
Ejemplo: G2150 aparece en 1 Tim 2:2, 3:16, 4:7,8, 6:3,5,6,11 - debe ser siempre
"piedad"

## Convenciones del Formato GBFXML

```xml
<sb id="Libro">                          <!-- libro -->
  <sc id="Libro-1">                      <!-- capítulo -->
    <sv id="Libro-1-1">                  <!-- versículo -->
      Texto inglés WEB
      <t xml:lang="es">                  <!-- traducción español -->
        <wi type="G" value="3972,1,">Pablo</wi>  <!-- palabra con Strong -->
      </t>
    </sv>
    <rb>texto<rf>nota al pie</rf></rb>   <!-- nota -->
  </sc>
</sb>
```

### Convención para G3588 (artículo griego ὁ/ἡ/τό)

> **La regla normativa de anidar/separar está en
> [`doc/gbfxml.md`](gbfxml.md) §3.3.** Aquí se resume solo lo específico del
> artículo y del procesamiento automatizado.

A partir de 2026, G3588 **no se anida** dentro de otro `<wi>` cuando cada
palabra griega se traduce como una palabra española separada: se separa como
elemento independiente según su traducción al español.

**Excepción (anidación correcta):** cuando una sola palabra en español
corresponde a dos o más palabras en griego (contracción «al»/«del», enclítico
«recordarles», sujeto implícito «escuchamos»). Ver `doc/gbfxml.md` §3.3.

### Uso demostrativo del artículo (G3588)

En griego koiné, el artículo (ὁ/ἡ/τό) puede funcionar como demostrativo
débil («este, ese, aquel») o como pronombre personal («Él», «ellos»),
especialmente ante participios sustantivados, en `ὁ δέ` / `οἱ δέ` o como
sujeto pronominal. En estos casos, **después de analizar el contexto**,
G3588 debe recibir el demostrativo o pronombre español en lugar de quedar
vacío; si el español trae pronombre explícito y el griego es artículo +
participio, el pronombre va en el `<wi>` de G3588 y el participio en un `<wi>`
hermano (R2 de `doc/gbfxml.md` §3.3.2): `<wi 3588,1>Él</wi>
<wi 611,3>contestó</wi>` (Mateo 16:2). Si el sujeto español queda implícito
en el verbo, no se inventa «Él».

**Ejemplo donde SÍ aplica** (participio sustantivado, el artículo funciona
como pronombre demostrativo):
```xml
<!-- ANTES (vacío, diagnóstico del script): -->
<wi type="G" value="3588,1,"/><wi type="G" value="5368,2,">Aquel que ame</wi>

<!-- DESPUÉS (G3588 recibe el demostrativo): -->
<wi type="G" value="3588,1,">Aquel</wi>
<wi type="G" value="5368,2,">que ame</wi>
```
*Mateo 10:37 — ὁ φιλῶν = «el que ama» / «Aquel que ame». El artículo
funciona como pronombre demostrativo ante el participio.*

**Ejemplo donde NO aplica** (el demostrativo viene de otro Strong, no de G3588):
```xml
<!-- CORRECTO así: "este" viene de G5127 (τούτου), no de G3588 -->
<wi type="G" value="5127,7,">de este</wi>
<wi type="G" value="3588,5,"/><wi type="G" value="165,6,">mundo</wi>
```
*1 Corintios 2:8 — τοῦ αἰῶνος τούτου = «de este mundo». G5127 (τούτου)
es el demostrativo «este»; G3588 (τοῦ) es el artículo determinativo
ordinario. El demostrativo está **antes** de G3588 en el orden griego,
por lo que el script no lo marca y es correcto no moverlo.*

**Criterios para decidir:**
- El contexto requiere un pronombre («el que», «aquel que», «los que») →
  G3588 recibe el demostrativo
- El contexto es una narración con artículo determinativo normal →
  G3588 queda vacío
- El script marca estos casos con `💡` al final de la ejecución para
  revisión manual

**Regla para no confundir con demostrativos propios:**
Si el demostrativo español proviene de un Strong propio (especialmente
G3778 οὗτος o G1565 ἐκεῖνος), **no** se mueve a G3588. Solo se mueve
cuando G3588 está vacío y no hay otro Strong que justifique el
demostrativo.

| Strong | Griego   | Traducción                |
|--------|----------|---------------------------|
| G3778  | οὗτος    | este, esta, esto          |
| G1565  | ἐκεῖνος  | aquel, aquella, ese, esa  |
| G5023  | ταῦτα    | estas cosas, estos        |
| G5024  | ταῦτά    | estas mismas cosas        |
| G5124  | τοῦτο    | esto                      |
| G5125  | τούτοις  | a estos                   |
| G5126  | τοῦτον   | a este                    |
| G5127  | τούτου   | de este                   |
| G5128  | τούτους  | a estos                   |
| G5129  | τούτῳ    | a este                    |
| G846   | αὐτός    | él, mismo («el mismo»)    |

**Demostrativos reconocidos por el diagnóstico:**
`Aquel`, `aquel`, `Este`, `este`, `Ese`, `ese`, `aquellos`, `aquellas`,
`estos`, `estas`, `esos`, `esas`, `esa`.



## Contexto Técnico

- Proyecto activo, commits diarios
- Autor: Vladimir Támara (vtamara@pasosdeJesus.org)
- Sin CI/CD (pendiente modernizar)
- Sin issues abiertas actualmente
- Lenguajes: XSLT (30%), AWK (12%), Shell (9%), HTML (34%)

## Limitaciones Técnicas del Agente

- Archivos grandes (>40k tokens) se truncan
- Solución: usar archivos gbfxml divididos por capítulos en `gen/capitulos/` 
  y de KJV en ref/swork_kjv/capitulos2003
- Búsquedas con `gitlab_blob_search` tienen límites de resultados


## Notas

- Usuario prefiere respuestas concisas
- Verificar antes de afirmar cualquier capacidad

