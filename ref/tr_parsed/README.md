# Textus Receptus con Strong y morfología (TR parseado)

**Fuente:** [byztxt/greektext-textus-receptus](https://github.com/byztxt/greektext-textus-receptus)

**Descargado de:** `https://raw.githubusercontent.com/byztxt/greektext-textus-receptus/master/parsed/{CODIGO}.UTR`
(un archivo por libro del NT, 27 en total).

**Contenido:** edición del Textus Receptus de **M. A. Robinson**, con **número
Strong y morfología por palabra**, en transliteración Beta-code sin acentos
(`qeon`, `logov`, `hn`).

**Sobre las lecturas alternativas.** El README del proyecto advierte que «los
archivos de origen de Robinson no identifican las ediciones» y que la
correspondencia `| A | B |` con *Stephanus 1550* (A) y *Scrivener 1894* (B) se
estableció «por comparación con los textos publicados». En este NT hay **261
grupos con dos lecturas y 783 barras**. Por eso, cuando el `.UTR` difiere de
`ref/www.byztxt.com/*.STV` (que es Stephanus), **la referencia para fidelidad
al TR del proyecto son los `.STV`**, y el `.UTR` sirve para el Strong y la
morfología de cada palabra.

Comprobación puntual (2 Pe 3:7): el `.UTR` pone `autou` y `tw autw logw` entre
barras, pero el `.STV` (Stephanus) dice `autou logw`, sin artículo: la lectura
de Stephanus es la que sigue la traducción y la que documenta la excepción.

**Licencia:** dominio público («Public Domain. Copy freely.»). Datos preparados
por Maurice A. Robinson.

**Uso en este proyecto:**

- Contrastar el texto del TR **palabra por palabra** cuando el KJV2003 discrepa
  (Strong equivocado, Strong ausente, desfase de versificación).
- Es la referencia para decidir si una diferencia de concordancia es fidelidad
  al TR o error del corpus.

## Formato

```
1:9 martuv 3144 {N-NSM} gar 1063 {CONJ} mou 1473 {P-1GS} estin 1510
 5719 {V-PAI-3S} o 3588 {T-NSM} qeov 2316 {N-NSM} ...
```

- Primera columna: `capítulo:versículo`; las líneas siguientes, sin número,
  continúan el mismo versículo.
- Cada palabra: forma Beta-code, Strong, y entre llaves la morfología (el verbo
  lleva además un segundo número, el código Robinson de 4 cifras).

## Cómo se usa

```sh
# Texto y Strong del TR en un versículo
grep -A2 '^\s*1:9 ' ref/tr_parsed/romanos.UTR

# Comparar con la traducción: make-report ya muestra STV/SCR/W27;
# este archivo añade el Strong de cada palabra griega.
```

## Diferencia comprobada (Romanos 1:9-10)

El TR parseado confirma que `πάντοτε ἐπὶ τῶν προσευχῶν μου` (3842, 1909, 3588,
4335, 1473) pertenece a **1:9**, no a 1:10. El KJV2003 lo numera en 1:10; por
eso la traducción lo marca con posiciones 1–5 en 1:9 y tiene una excepción
registrada en `herram/data/excepciones.json`.
