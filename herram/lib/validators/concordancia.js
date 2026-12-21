// -*- coding: utf-8 -*-
// Verifica la concordancia griega de los <wi> del texto español:
//
//   1. Artículo (G3588) ↔ sustantivo/adjetivo/participio: mismo caso,
//      género y número.
//   2. Artículo con texto propio que no concuerda con nada.
//   3. Sustantivo/adjetivo/participio que no concuerda con ningún artículo
//      del versículo (solo informativo).
//
// La morfología se toma del KJV2003 (herram/lib/morphology.js), que es la
// referencia actual del marcado Strong.
//
// Uso:
//   node herram/valida-gbfxml.mjs concordancia LIBRO [CAPÍTULO]
//   node herram/valida-gbfxml.mjs concordancia pedro2 3

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisVerse } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = path.join(__dirname, '..', '..', '..', 'libros')

function childNodesArr(el) {
  const a = []
  for (let i = 0; i < el.childNodes.length; i++) a.push(el.childNodes[i])
  return a
}

function textoPlano(n) {
  const out = []
  const w = (x) => {
    if (x.nodeType === 3) { out.push(x.nodeValue); return }
    if (x.nodeType !== 1 || x.tagName === 'rf') return
    for (const c of childNodesArr(x)) w(c)
  }
  w(n)
  return out.join(' ').replace(/\s+/g, ' ').trim()
}

// Descompone un código Robinson nominal en { pos, caso, genero, numero }.
// Formato: POS-CASO NÚMERO GÉNERO, con:
//   caso   G (genitivo) | D (dativo) | A (acusativo) | N (nominativo)
//           | V (vocativo, solo en algunos códigos)
//   número S (singular) | P (plural)
//   género M (masculino) | F (femenino) | N (neutro), omitido en algunos
// Ejemplos: T-GSF = artículo, genitivo, singular, femenino.
//           N-GPM = sustantivo, genitivo, plural, masculino.
//           T-NSM = artículo, nominativo, singular, masculino.
//
// Los participios traen tres partes (V-PNP-APM) y concuerdan con el artículo
// como cualquier adjetivo: «τοὺς πορευομένους» = «los que caminan». Si no se
// cuentan, todo participio sustantivado sale como falso positivo (2 Pe 2:10).
function analiza(morph) {
  if (!morph) return null
  const partes = morph.split('-')
  const pos = partes[0]
  if (!/^[A-Z]$/.test(pos)) return null

  if (pos === 'V') {
    if (partes.length !== 3) return null
    if (!/P/.test(partes[1])) return null // solo participios (V-*P?*)
    const forma = partes[2]
    if (forma.length !== 3) return null
    const [caso, numero, genero] = forma
    if (!'GDANV'.includes(caso) || !'SP'.includes(numero) || !'MFN'.includes(genero)) return null
    return { pos, caso, genero, numero }
  }

  if (partes.length !== 2) return null
  const resto = partes[1]
  if (resto.length < 2 || resto.length > 3) return null
  const caso = resto[0]
  const numero = resto[1]
  if (!'GDANV'.includes(caso) || !'SP'.includes(numero)) return null
  const generoLetra = resto.length === 3 ? resto[2] : ''
  const genero = 'MFN'.includes(generoLetra) ? generoLetra : ''
  return { pos, caso, genero, numero }
}

const NOMINAL = new Set(['N', 'A', 'R', 'P', 'D', 'T', 'V'])

function analizarLibro(libro, soloCap, verbose = false) {
  const info = BOOK_MAP[libro]
  if (!info) {
    console.error(`Libro desconocido: ${libro}`)
    process.exit(1)
  }
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) {
    console.error(`No existe ${archivo}`)
    process.exit(1)
  }
  const doc = new DOMParser().parseFromString(fs.readFileSync(archivo, 'utf-8'), 'application/xml')
  const svs = doc.getElementsByTagName('sv')
  let hallazgos = 0
  let versos = 0

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    const m = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!m) continue
    const cap = +m[1], ver = +m[2]
    if (soloCap && cap !== soloCap) continue
    versos++

    // Palabras del texto español con su Strong
    const palabras = []
    const es = sv.getElementsByTagName('t')
    const rbs = sv.getElementsByTagName('rb')
    const bloques = []
    for (let j = 0; j < es.length; j++) bloques.push(es[j])
    for (let j = 0; j < rbs.length; j++) bloques.push(rbs[j])
    for (const b of bloques) {
      if (b.getAttribute('xml:lang') !== 'es') continue
      const wis = b.getElementsByTagName('wi')
      for (let k = 0; k < wis.length; k++) {
        const w = wis[k]
        const v = w.getAttribute('value') || ''
        const mm = v.match(/^[A-Z]*(\d+),(\d+),?/)
        if (!mm) continue
        // El texto propio del <wi> (sin notas ni hijos <wi>)
        const txt = textoPlano(w)
        palabras.push({ strong: mm[1], pos: +mm[2], texto: txt, nodo: w })
      }
    }
    if (palabras.length === 0) continue

    // Un mismo Strong,posición no debe aparecer dos veces en el versículo
    // (el versículo puede venir partido en <t> y <rb>; se revisa una vez).
    const vistos = new Set()
    const unicas = []
    for (const p of palabras) {
      const clave = `G${p.strong},${p.pos}`
      if (vistos.has(clave)) continue
      vistos.add(clave)
      unicas.push(p)
    }

    const strongPositions = new Set(unicas.map(p => `G${p.strong}-${p.pos}`))
    const osis = KJV2003_PATH_TEMPLATE
      .replace('{book_kjv2003}', info.kjv2003)
      .replace('{chapter_padded}', String(cap).padStart(2, '0'))
    const morphMap = extractMorphFromOsisVerse(path.join(__dirname, '..', '..', '..', osis), ver, strongPositions)

    // Analiza cada palabra nominal
    const analizadas = []
    for (const p of unicas) {
      const mm = morphMap.get(`G${p.strong}-${p.pos}`)
      if (!mm) continue
      const a = analiza(mm.morph)
      if (!a) continue
      analizadas.push({ ...p, morph: mm.morph, lemma: mm.lemma || '', ...a })
    }
    if (analizadas.length === 0) continue

    const articulos = analizadas.filter(a => a.pos === 'T')
    const nucleos = analizadas.filter(a => ['N', 'A', 'R', 'V'].includes(a.pos))

    // Caso especial primero: dos artículos en el mismo <wi>. El marcado no
    // deja ver cuál rige a qué palabra. Es el hallazgo más fiable.
    for (const art of articulos) {
      const valorExt = art.nodo.getAttribute('value') || ''
      const pExt = valorExt.match(/^3588,(\d+),/)
      const mExt = pExt ? morphMap.get(`G3588-${pExt[1]}`) : null
      const dobles = childNodesArr(art.nodo).filter(x => x.nodeType === 1 && x.tagName === 'wi' &&
        /^3588,/.test(x.getAttribute('value') || ''))
      for (const interno of dobles) {
        const pInt = (interno.getAttribute('value') || '').match(/^3588,(\d+),/)
        const mInt = pInt ? morphMap.get(`G3588-${pInt[1]}`) : null
        const nucleoExt = mExt ? nucleos.find(n => concuerda(analiza(mExt.morph), n)) : null
        const nucleoInt = mInt ? nucleos.find(n => concuerda(analiza(mInt.morph), n)) : null
        // Un artículo que apadrina a otro sin texto propio es la convención
        // de anidar (REQ/10 §9): no es un hallazgo. Solo se reporta cuando
        // ambos tienen morfologías distintas, porque entonces son dos
        // artículos con destinos distintos metidos en el mismo <wi>.
        const distinta = mExt && mInt && mExt.morph !== mInt.morph
        if (distinta) {
          hallazgos++
          console.log(`  [${libro} ${cap}:${ver}] dos artículos en un <wi> con morfología distinta: G3588,${pExt ? pExt[1] : '?'} (${mExt.morph}) contiene G3588,${pInt ? pInt[1] : '?'} (${mInt.morph}) «${art.texto || '(vacío)'}»`)
          console.log(`      G3588,${pExt[1]} ${mExt.morph}: rige a ${nucleoExt ? `G${nucleoExt.strong},${nucleoExt.pos} «${nucleoExt.texto}» (${nucleoExt.morph})` : 'nada concordante'}`)
          console.log(`      G3588,${pInt[1]} ${mInt.morph}: rige a ${nucleoInt ? `G${nucleoInt.strong},${nucleoInt.pos} «${nucleoInt.texto}» (${nucleoInt.morph})` : 'nada concordante'}`)
        } else if (verbose) {
          console.log(`  · [${libro} ${cap}:${ver}] (informativo) G3588,${pExt ? pExt[1] : '?'} contiene G3588,${pInt ? pInt[1] : '?'}; misma morfología, anidación de REQ/10`)
        }
      }
    }

    for (const art of articulos) {
      // Si este artículo contiene otro G3588 dentro, ya se reportó arriba.
      const enDoble = childNodesArr(art.nodo).some(x => x.nodeType === 1 && x.tagName === 'wi' &&
        /^3588,/.test(x.getAttribute('value') || ''))
      if (enDoble) continue

      const concuerda = nucleos.filter(n =>
        n !== art &&
        n.genero && art.genero && n.genero === art.genero &&
        n.numero && art.numero && n.numero === art.numero &&
        n.caso && art.caso && n.caso === art.caso)

      // Regla fiable 2: el único artículo del versículo no concuerda con nada.
      // Si hay más artículos, el español puede no repetirlos y no es error.
      if (concuerda.length === 0) {
        if (articulos.length === 1) {
          hallazgos++
          console.log(`  [${libro} ${cap}:${ver}] G3588,${art.pos} ${art.morph} «${art.texto || '(vacío)'}»: único artículo del versículo y no concuerda con ningún sustantivo`)
        } else if (verbose) {
          console.log(`  · [${libro} ${cap}:${ver}] (informativo) G3588,${art.pos} ${art.morph} «${art.texto || '(vacío)'}» sin concordante; hay ${articulos.length} artículos en el versículo`)
        }
        continue
      }

      // Informativo: el español puede no repetir el artículo aunque el griego
      // sí lo haga, así que no se cuenta como hallazgo.
      if (verbose && art.texto) {
        const libres = concuerda.filter(n => !articulos.some(o => o !== art && o.texto && concuerdaCon(o, n)))
        if (libres.length === 0) {
          const ocupantes = concuerda.map(n => `G${n.strong},${n.pos} «${n.texto}» (${n.morph})`).join(', ')
          console.log(`  · [${libro} ${cap}:${ver}] (informativo) G3588,${art.pos} ${art.morph} «${art.texto}»: sin concordante libre: ${ocupantes}`)
        }
      }
    }
  }

  console.log(`\n${libro}${soloCap ? ' ' + soloCap : ''}: ${versos} versículos revisados, ${hallazgos} hallazgo(s)`)
  return hallazgos
}

function concuerdaCon(art, n) {
  return n.genero === art.genero && n.numero === art.numero && n.caso === art.caso
}

function concuerda(a, n) {
  if (!a || !n) return false
  return a.numero === n.numero && a.caso === n.caso &&
    (a.genero === '' || n.genero === '' || a.genero === n.genero)
}

function main(args) {
  const opciones = args.filter(a => a.startsWith('-'))
  const valores = args.filter(a => !a.startsWith('-'))
  if (valores.length === 0) {
    console.error('Uso: node herram/valida-gbfxml.mjs concordancia LIBRO [CAPÍTULO] [--verbose]')
    process.exit(1)
  }
  const libro = valores[0]
  const cap = valores[1] ? parseInt(valores[1], 10) : null
  const n = analizarLibro(libro, cap, opciones.includes('--verbose'))
  process.exitCode = n > 0 ? 1 : 0
}

export function run(args = []) { return main(args) }