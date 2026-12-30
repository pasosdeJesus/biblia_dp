// -*- coding: utf-8 -*-
// Revisa errores frecuentes en <wi> anidados y en el artículo G3588:
//
//   separar             <wi> dentro de <wi> cuyo texto español tiene varias
//                       palabras no fusionables («su abundancia», «este tiempo»)
//   articulo-absorbido  G3588 vacío y el artículo traducido va dentro de la
//                       palabra («los nueve», «el trigo»)
//   articulo-relativo   G3588 + participio con relativo inicial («que escucha»,
//                       «el que…»): el relativo va en el <wi> de G3588
//                       (doc/gbfxml.md §3.3.2 R2), no se anida vacío
//   articulo-morfologia G3588 vacío anidado en una palabra con la que no
//                       concuerda (morfología Robinson del KJV2003)
//   articulo-prep       G3588 con texto propio seguido de una palabra que
//                       empieza por preposición española (revisar si la
//                       preposición va en el artículo, p. ej. «lo de» + «Dios»)
//   texto-difiere       texto español del versículo distinto a la versión
//                       base de git (se comprueba con --diff o --texto)
//
// Uso:
//   node herram/valida-gbfxml.mjs verificar             (todo el NT)
//   node herram/valida-gbfxml.mjs verificar mateo       (un libro)
//   node herram/valida-gbfxml.mjs verificar --diff      (solo versículos que
//                                                  cambiaron en git diff, más
//                                                  comprobación de texto)
//   node herram/valida-gbfxml.mjs verificar --texto mateo [--base=REF]
//   node herram/valida-gbfxml.mjs verificar --diff --base=REF
//   node herram/g3588.mjs corregir [LIBRO...] --apply  (corrige los
//                                articulo-prep y articulo-relativo seguros)
// Sale con código 1 si encuentra hallazgos.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { execFileSync } from 'child_process'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisChapter } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'
import { classify, findNestedWi } from '../g3588/anidacion.js'
import { getMorphException } from '../exceptions.js'
import { hijos, texto, esWi, es3588, vacio, valorPos } from '../gbfxml.js'
import {
  ARTICULO_INICIAL as ART,
  recortaRelativo,
  iniciaRelativo,
  analizaMorf,
  permiteArticulo,
  esParticipio,
} from '../reglas-articulo.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = process.env.VERIFICA_LIBROS || path.join(__dirname, '..', '..', '..', 'libros')
const ACEPTADOS_PATH = path.join(__dirname, '..', '..', 'data', 'anidados-aceptados.json')
let ACEPTADOS = {}
try { ACEPTADOS = JSON.parse(fs.readFileSync(ACEPTADOS_PATH, 'utf8')) } catch {}

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

function versiculosModificados(base) {
  const out = new Map()
  let diff = ''
  try {
    diff = execFileSync('git', ['diff', base, '--unified=0', '--', 'libros/'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (e) { return null }
  const cacheLineas = new Map()
  const svDeLinea = (libro, n) => {
    if (!cacheLineas.has(libro)) {
      const arch = path.join(LIBROS, `${libro}.gbfxml`)
      if (!fs.existsSync(arch)) { cacheLineas.set(libro, []); return null }
      const lineas = fs.readFileSync(arch, 'utf8').split('\n')
      const arr = new Array(lineas.length + 2)
      let sv = ''
      for (let i = 0; i < lineas.length; i++) {
        const m = lineas[i].match(/<sv id="([^"]+)"/)
        if (m) sv = m[1]
        arr[i + 1] = sv
      }
      cacheLineas.set(libro, arr)
    }
    return cacheLineas.get(libro)[n] || null
  }
  let actual = null
  for (const linea of diff.split('\n')) {
    let m = linea.match(/^\+\+\+ b\/libros\/([a-z0-9]+)\.gbfxml/)
    if (m) { actual = m[1]; continue }
    if (linea.startsWith('+++ /dev/null')) { actual = null; continue }
    m = linea.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/)
    if (m && actual) {
      const ini = parseInt(m[1], 10)
      const cant = m[2] === undefined ? 1 : parseInt(m[2], 10)
      if (!out.has(actual)) out.set(actual, new Set())
      const set = out.get(actual)
      for (let k = 0; k < Math.max(cant, 1); k++) {
        const sv = svDeLinea(actual, ini + k)
        if (sv) set.add(sv)
      }
    }
  }
  return out
}

function textoBloque(n) {
  let s = ''
  for (const c of hijos(n)) {
    if (c.nodeType === 3) s += c.nodeValue
    else if (c.nodeType === 1 && c.tagName !== 'rf' && c.tagName !== 'fr') s += textoBloque(c)
  }
  return s
}

function textoEspanol(sv) {
  const bloques = []
  const recorre = (n) => {
    for (const c of hijos(n)) {
      if (c.nodeType !== 1 || c.tagName === 'rf') continue
      const lang = c.getAttribute('xml:lang')
      if ((c.tagName === 't' || c.tagName === 'rb') && lang === 'es') {
        bloques.push(textoBloque(c))
        continue
      }
      recorre(c)
    }
  }
  recorre(sv)
  return bloques.join(' ').replace(/\s+/g, ' ').trim()
}

function textosEspanoles(doc) {
  const map = new Map()
  const svs = doc.getElementsByTagName('sv')
  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    if (id) map.set(id, textoEspanol(sv))
  }
  return map
}

function contenidoEnGit(libro, base) {
  try {
    return execFileSync('git', ['show', `${base}:libros/${libro}.gbfxml`], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch (e) {
    return null
  }
}

function compararTexto(libro, base, filtroVers) {
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) return []
  const viejo = contenidoEnGit(libro, base)
  if (viejo === null) {
    return [{ ref: '-', tipo: 'texto-no-verificable', detalle: `no se pudo leer ${base}:libros/${libro}.gbfxml` }]
  }
  const docViejo = new DOMParser().parseFromString(viejo, 'application/xml')
  const docNuevo = new DOMParser().parseFromString(fs.readFileSync(archivo, 'utf8'), 'application/xml')
  const tViejo = textosEspanoles(docViejo)
  const tNuevo = textosEspanoles(docNuevo)
  const ids = new Set([...tViejo.keys(), ...tNuevo.keys()])
  const hallazgos = []
  const contexto = (s, pos) => {
    const ini = Math.max(0, pos - 30)
    const fin = Math.min(s.length, pos + 50)
    return (ini > 0 ? '…' : '') + s.slice(ini, fin) + (fin < s.length ? '…' : '')
  }
  for (const id of ids) {
    if (filtroVers && !filtroVers.has(id)) continue
    const a = tViejo.get(id)
    const b = tNuevo.get(id)
    if (a === b) continue
    const ref = id.replace(/^[^-]+-/, '').replace('-', ':')
    if (a === undefined) hallazgos.push({ ref, tipo: 'texto-difiere', detalle: 'versículo nuevo en español' })
    else if (b === undefined) hallazgos.push({ ref, tipo: 'texto-difiere', detalle: 'versículo eliminado en español' })
    else {
      let i = 0
      while (i < a.length && i < b.length && a[i] === b[i]) i++
      hallazgos.push({ ref, tipo: 'texto-difiere', detalle: `«${contexto(a, i)}» → «${contexto(b, i)}»` })
    }
  }
  return hallazgos
}

const PREP_TEXTO = /^(de|del|a|al|en|con|por|para|sin|hacia|desde|ante|entre)\s/i
const RELATIVO_TEXTO = /\b(que|quien|quienes|cual|cuales)\b/i
const ARTICULO_SIMPLE = /^(el|la|los|las|lo|aquel|aquella|aquellos|aquellas)$/i
const POS_NO_PREP = new Set(['PREP', 'ADV', 'CONJ', 'PRT', 'INJ', 'COND', 'HEB', 'V'])

function escaparRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function aplicarPrepLibro(libro, filtroVers) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!info || !fs.existsSync(archivo)) return []
  const original = fs.readFileSync(archivo, 'utf8')
  const docViejo = new DOMParser().parseFromString(original, 'application/xml')
  const svs = docViejo.getElementsByTagName('sv')
  const candidatos = []
  const capMorphCache = new Map()
  const morphDeCap = (cap) => {
    if (!capMorphCache.has(cap)) {
      const osis = KJV2003_PATH_TEMPLATE
        .replace('{book_kjv2003}', info.kjv2003)
        .replace('{chapter_padded}', String(cap).padStart(2, '0'))
      capMorphCache.set(cap, extractMorphFromOsisChapter(path.join(__dirname, '..', '..', '..', osis)))
    }
    return capMorphCache.get(cap)
  }

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    if (filtroVers && !filtroVers.has(id)) continue
    const m = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!m) continue
    const cap = +m[1]
    const ver = +m[2]
    const wis = sv.getElementsByTagName('wi')
    for (let k = 0; k < wis.length; k++) {
      const w = wis[k]
      if (!esWi(w) || !es3588(w) || vacio(w)) continue
      const t = texto(w)
      if (!ARTICULO_SIMPLE.test(t)) continue
      if (w.getElementsByTagName('wi').length) continue
      const padre = w.parentNode
      if (!padre || padre.nodeType !== 1 || parenWi(padre)) continue
      const hermanos = hijos(padre)
      let j = hermanos.indexOf(w) + 1
      while (j < hermanos.length && hermanos[j].nodeType === 3 && !hermanos[j].nodeValue.trim()) j++
      const sig = hermanos[j]
      if (!sig || !esWi(sig) || es3588(sig)) continue
      if (sig.getElementsByTagName('wi').length) continue
      const nt = texto(sig)
      if (!PREP_TEXTO.test(nt)) continue
      const pm = nt.match(/^(\S+)\s+/)
      if (!pm) continue
      const s = valorPos(w.getAttribute('value'))
      const o = valorPos(sig.getAttribute('value'))
      if (!s || !o) continue
      const mv = morphDeCap(cap).get(ver)
      const mo = mv && mv.get(`G${o.strong}-${o.pos}`)
      if (!mo) continue
      if (POS_NO_PREP.has(mo.morph.split('-')[0])) continue
      candidatos.push({
        svId: id,
        ref: id.replace(/^[^-]+-/, '').replace('-', ':'),
        artVal: w.getAttribute('value'),
        sigVal: sig.getAttribute('value'),
        artTexto: t,
        sigTexto: nt,
        prefijo: pm[1],
      })
    }
  }

  if (!candidatos.length) return []
  let contenido = original
  const aplicados = []
  for (const c of candidatos) {
    const ini = contenido.indexOf(`<sv id="${c.svId}">`)
    if (ini < 0) continue
    const fin = contenido.indexOf('</sv>', ini)
    if (fin < 0) continue
    const bloque = contenido.slice(ini, fin + 5)
    const re = new RegExp(
      `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.artVal)}"[^>]*>)([\\s\\S]*?)(<\\/wi>)(\\s*)` +
      `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.sigVal)}"[^>]*>)([\\s\\S]*?)(<\\/wi>)`,
      'g'
    )
    let hecho = false
    const bloqueNuevo = bloque.replace(re, (todo, a1, a2, a3, a4, s1, s2, s3) => {
      if (hecho) return todo
      if (a2.trim() !== c.artTexto || s2.trim() !== c.sigTexto) return todo
      if (/</.test(a2) || /</.test(s2)) return todo
      const leadA = a2.match(/^\s*/)[0]
      const trailA = a2.match(/\s*$/)[0]
      const leadS = s2.match(/^\s*/)[0]
      const trailS = s2.match(/\s*$/)[0]
      const resto = c.sigTexto.slice(c.prefijo.length).replace(/^\s+/, '')
      const nuevoA = leadA + c.artTexto + ' ' + c.prefijo + trailA
      const nuevoS = leadS + resto + trailS
      hecho = true
      return a1 + nuevoA + a3 + a4 + s1 + nuevoS + s3
    })
    if (!hecho) continue
    contenido = contenido.slice(0, ini) + bloqueNuevo + contenido.slice(fin + 5)
    aplicados.push({
      ...c,
      artNuevo: `${c.artTexto} ${c.prefijo}`,
      sigNuevo: c.sigTexto.slice(c.prefijo.length).replace(/^\s+/, ''),
    })
  }
  if (!aplicados.length) return []

  const docNuevo = new DOMParser().parseFromString(contenido, 'application/xml')
  const tViejo = textosEspanoles(docViejo)
  const tNuevo = textosEspanoles(docNuevo)
  let textoIgual = tViejo.size === tNuevo.size
  if (textoIgual) {
    for (const [id, val] of tViejo) {
      if (tNuevo.get(id) !== val) { textoIgual = false; break }
    }
  }
  if (!textoIgual) {
    console.error(`No se escribió ${archivo}: el texto español cambiaría en la verificación.`)
    return []
  }
  fs.writeFileSync(archivo, contenido)
  return aplicados
}

// R2 (doc/gbfxml.md §3.3.2): pasa el relativo inicial («que», «el que»…) del
// <wi> del participio al <wi> de G3588, o separa el artículo vacío hermano.
// Formas que corrige:
//   <wi G191><wi G3588/>que escucha</wi>
//   <wi G3588/><wi G191>que escucha</wi>
// Solo con artículo T-* + participio V-*P* concordantes y si no cambia texto.
function aplicarRelativoLibro(libro, filtroVers) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!info || !fs.existsSync(archivo)) return []
  const original = fs.readFileSync(archivo, 'utf8')
  const docViejo = new DOMParser().parseFromString(original, 'application/xml')
  const svs = docViejo.getElementsByTagName('sv')
  const candidatos = []
  const capMorphCache = new Map()
  const morphDeCap = (cap) => {
    if (!capMorphCache.has(cap)) {
      const osis = KJV2003_PATH_TEMPLATE
        .replace('{book_kjv2003}', info.kjv2003)
        .replace('{chapter_padded}', String(cap).padStart(2, '0'))
      capMorphCache.set(cap, extractMorphFromOsisChapter(path.join(__dirname, '..', '..', '..', osis)))
    }
    return capMorphCache.get(cap)
  }

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    if (filtroVers && !filtroVers.has(id)) continue
    const m = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!m) continue
    const cap = +m[1]
    const ver = +m[2]
    const mv = morphDeCap(cap).get(ver)
    if (!mv) continue
    const ref = id.replace(/^[^-]+-/, '').replace('-', ':')
    const wis = sv.getElementsByTagName('wi')
    for (let k = 0; k < wis.length; k++) {
      const w = wis[k]
      if (!esWi(w) || !es3588(w) || !vacio(w)) continue
      const s = valorPos(w.getAttribute('value'))
      if (!s) continue
      const padre = w.parentNode
      let tipo = null
      let outer = null
      let outerTexto = ''
      if (padre && padre.nodeType === 1 && parenWi(padre) && !es3588(padre) &&
          iniciaRelativo(texto(padre))) {
        tipo = 'anidado'
        outer = padre
        outerTexto = texto(padre)
      } else if (padre && padre.nodeType === 1 && !es3588(padre)) {
        const hermanos = hijos(padre)
        let j = hermanos.indexOf(w) + 1
        while (j < hermanos.length && hermanos[j].nodeType === 3 && !hermanos[j].nodeValue.trim()) j++
        const sig = hermanos[j]
        if (sig && esWi(sig) && !es3588(sig) && iniciaRelativo(texto(sig))) {
          tipo = 'hermano'
          outer = sig
          outerTexto = texto(sig)
        }
      }
      if (!tipo || !outer) continue
      const o = valorPos(outer.getAttribute('value'))
      if (!o) continue
      const ma = mv.get(`G3588-${s.pos}`)
      const mo = mv.get(`G${o.strong}-${o.pos}`)
      if (!ma || !mo || !esParticipio(mo.morph)) continue
      if (!permiteArticulo(analizaMorf(ma.morph), analizaMorf(mo.morph))) continue
      const rel = recortaRelativo(outerTexto)
      if (!rel || !rel.resto.trim()) continue
      if (tipo === 'anidado' && outer.getElementsByTagName('wi').length !== 1) continue
      if (tipo === 'hermano' && outer.getElementsByTagName('wi').length !== 0) continue
      candidatos.push({
        svId: id,
        ref,
        tipo,
        artVal: w.getAttribute('value'),
        outerVal: outer.getAttribute('value'),
        rel: rel.relativo,
        resto: rel.resto,
      })
    }
  }

  if (!candidatos.length) return []
  let contenido = original
  const aplicados = []
  const REL = '(?:(?:el|la|los|las)\\s+)?(?:que|quien|quienes|cual|cuales)'
  for (const c of candidatos) {
    const ini = contenido.indexOf(`<sv id="${c.svId}">`)
    if (ini < 0) continue
    const fin = contenido.indexOf('</sv>', ini)
    if (fin < 0) continue
    const bloque = contenido.slice(ini, fin + 5)
    let hecho = false
    let bloqueNuevo = bloque
    if (c.tipo === 'anidado') {
      const re = new RegExp(
        `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.outerVal)}"[^>]*>)\\s*` +
        `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.artVal)}"[^>]*?)/>\\s*` +
        `(${REL})\\b\\s*([^<]*)</wi>`, 'gi'
      )
      bloqueNuevo = bloque.replace(re, (todo, outerOpen, innerAttrs, rel, resto) => {
        if (hecho || !rel || !resto.trim()) return todo
        hecho = true
        const artWi = `${innerAttrs}>${rel}</wi>`
        return `${artWi} ${outerOpen}${resto.trimStart()}</wi>`
      })
    } else {
      const re = new RegExp(
        `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.artVal)}"[^>]*?/>)(\\s*)` +
        `(<wi\\b[^>]*\\bvalue="${escaparRegex(c.outerVal)}"[^>]*>)\\s*` +
        `(${REL})\\b\\s*([^<]*)</wi>`, 'gi'
      )
      bloqueNuevo = bloque.replace(re, (todo, artTag, sep, outerOpen, rel, resto) => {
        if (hecho || !rel || !resto.trim()) return todo
        hecho = true
        const artOpen = artTag.replace(/\s*\/>$/, '>')
        return `${artOpen}${rel}</wi>${sep}${outerOpen}${resto.trimStart()}</wi>`
      })
    }
    if (!hecho) continue
    contenido = contenido.slice(0, ini) + bloqueNuevo + contenido.slice(fin + 5)
    aplicados.push({
      ...c,
      artNuevo: c.rel,
      outerNuevo: c.resto.trimStart(),
    })
  }
  if (!aplicados.length) return []

  const docNuevo = new DOMParser().parseFromString(contenido, 'application/xml')
  if (docNuevo.getElementsByTagName('parsererror').length) {
    console.error(`No se escribió ${archivo}: XML inválido tras aplicar R2.`)
    return []
  }
  const tViejo = textosEspanoles(docViejo)
  const tNuevo = textosEspanoles(docNuevo)
  let textoIgual = tViejo.size === tNuevo.size
  if (textoIgual) {
    for (const [id, val] of tViejo) {
      if (tNuevo.get(id) !== val) { textoIgual = false; break }
    }
  }
  if (!textoIgual) {
    console.error(`No se escribió ${archivo}: el texto español cambiaría en la verificación.`)
    return []
  }
  fs.writeFileSync(archivo, contenido)
  return aplicados
}

function revisarLibro(libro, filtroVers) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!info || !fs.existsSync(archivo)) { console.error(`Libro desconocido o sin archivo: ${libro}`); return null }
  const doc = new DOMParser().parseFromString(fs.readFileSync(archivo, 'utf8'), 'application/xml')
  const svs = doc.getElementsByTagName('sv')
  const hallazgos = []
  const pendientesMorf = [] // {ref, outerVal, innerVal, texto}
  const pendientesRel = []  // R2: artículo vacío + relativo (anidado o hermano)
  const pendientesPron = [] // R2: artículo vacío + pronombre personal (él/ella/ellos/ellas)
  const pendientesPrep = [] // {ref, cap, ver, artPos, sigStrong, sigPos, artTexto, sigTexto}

  const capMorphCache = new Map()
  const morphDeCap = (cap) => {
    if (!capMorphCache.has(cap)) {
      const osis = KJV2003_PATH_TEMPLATE
        .replace('{book_kjv2003}', info.kjv2003)
        .replace('{chapter_padded}', String(cap).padStart(2, '0'))
      capMorphCache.set(cap, extractMorphFromOsisChapter(path.join(__dirname, '..', '..', '..', osis)))
    }
    return capMorphCache.get(cap)
  }
  const morphConExcepcion = (cap, ver, clave, morph) => {
    const ex = getMorphException(libro, cap, ver, clave)
    return ex && ex.kjv2003 === morph ? ex.tr : morph
  }
  // R3 sujeto implícito: artículo nominativo anidado en verbo finito concordante.
  // Evita falsos positivos de articulo-absorbido cuando el texto empieza por un
  // clítico («lo hizo», «lo negó»).
  const esSujetoImplicito = (cap, ver, s, padre) => {
    const o = valorPos(padre.getAttribute('value'))
    if (!s || !o) return false
    const mv = morphDeCap(cap).get(ver)
    if (!mv) return false
    const maRaw = mv.get(`G3588-${s.pos}`)
    const moRaw = mv.get(`G${o.strong}-${o.pos}`)
    if (!maRaw || !moRaw) return false
    const maMorph = morphConExcepcion(cap, ver, `G3588-${s.pos}`, maRaw.morph)
    const moMorph = morphConExcepcion(cap, ver, `G${o.strong}-${o.pos}`, moRaw.morph)
    const co = analizaMorf(moMorph)
    return /^T-N/.test(maMorph) && !!co && co.pos === 'V' && permiteArticulo(analizaMorf(maMorph), co)
  }

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    if (filtroVers && !filtroVers.has(id)) continue
    const capver = id.replace(/^[^-]+-/, '').replace('-', ':')
    const m = id.match(/^[^-]+-(\d+)-(\d+)$/)
    const cap = m ? +m[1] : 0
    const ver = m ? +m[2] : 0

    // 1. Anidaciones palabra ⊃ palabra no fusionables (<wi 5216>su <wi 4051>...)
    // R2 (artículo dentro de palabra con relativo inicial) se reporta aparte
    // como articulo-relativo; no se duplica aquí como «separar».
    for (const n of findNestedWi(sv)) {
      const o = parseInt((n.outer.match(/^[A-Za-z]*(\d+),/) || [])[1] || '0', 10)
      const inn = parseInt((n.inner.match(/^[A-Za-z]*(\d+),/) || [])[1] || '0', 10)
      const esRelR2 = o !== 3588 && inn === 3588 && iniciaRelativo(n.text)
      if (!esRelR2 && classify(o, inn, n.text) === 'separar') {
        hallazgos.push({ ref: capver, tipo: 'separar', detalle: `<wi value="${n.outer}"> contiene <wi value="${n.inner}">  «${n.text}»` })
      }
    }

    // 2. Artículo vacío: R2 relativo, R4 artículo traducido, o morfología R5
    const wis = sv.getElementsByTagName('wi')
    for (let k = 0; k < wis.length; k++) {
      const w = wis[k]
      if (!esWi(w)) continue
      if (es3588(w) && vacio(w)) {
        const padre = w.parentNode
        const s = valorPos(w.getAttribute('value'))
        const dentroDePalabra = padre && padre.nodeType === 1 && parenWi(padre) && !es3588(padre)
        if (dentroDePalabra && iniciaRelativo(texto(padre))) {
          const o = valorPos(padre.getAttribute('value'))
          if (s && o) {
            pendientesRel.push({ ref: capver, cap, ver, tipo: 'anidado', artPos: s.pos, outerStrong: o.strong, outerPos: o.pos, texto: texto(padre) })
          }
        } else if (!(padre && padre.nodeType === 1 && es3588(padre))) {
          const hermanos = hijos(padre)
          const idx = hermanos.indexOf(w)
          let j = idx + 1
          while (j < hermanos.length && hermanos[j].nodeType === 3 && !hermanos[j].nodeValue.trim()) j++
          const sig = hermanos[j]
          if (sig && esWi(sig) && !es3588(sig) && iniciaRelativo(texto(sig))) {
            const o = valorPos(sig.getAttribute('value'))
            if (s && o) {
              pendientesRel.push({ ref: capver, cap, ver, tipo: 'hermano', artPos: s.pos, outerStrong: o.strong, outerPos: o.pos, texto: texto(sig) })
            }
          } else if (sig && sig.nodeType === 3 && ART.test(sig.nodeValue.trim())) {
            if (!esSujetoImplicito(cap, ver, s, padre)) {
              hallazgos.push({ ref: capver, tipo: 'articulo-absorbido', detalle: `G3588,${s ? s.pos : '?'} y «${sig.nodeValue.trim().slice(0, 30)}» (el artículo va en su propio <wi>)` })
            }
          } else if (sig && esWi(sig) && ART.test(texto(sig))) {
            if (!esSujetoImplicito(cap, ver, s, padre)) {
              hallazgos.push({ ref: capver, tipo: 'articulo-absorbido', detalle: `G3588,${s ? s.pos : '?'} antes de «${texto(sig).slice(0, 30)}» (el artículo va en su propio <wi>)` })
            }
          }
        }
        // morfología: artículo anidado dentro de una palabra (R5), salvo R2
        if (dentroDePalabra && !iniciaRelativo(texto(padre))) {
          const o = valorPos(padre.getAttribute('value'))
          if (s && o) {
            const tp = texto(padre)
            pendientesMorf.push({ ref: capver, cap, ver, artPos: s.pos, outerStrong: o.strong, outerPos: o.pos, texto: tp })
            if (/^(él|ella|ellos|ellas)\b/i.test(tp)) {
              pendientesPron.push({ ref: capver, cap, ver, artPos: s.pos, outerStrong: o.strong, outerPos: o.pos, texto: tp })
            }
          }
        }
      } else if (es3588(w) && !vacio(w)) {
        // 4. artículo con texto propio seguido de palabra con preposición inicial
        const t = texto(w)
        const padre = w.parentNode
        if (t && !RELATIVO_TEXTO.test(t) && padre && padre.nodeType === 1 && !parenWi(padre)) {
          const hermanos = hijos(padre)
          let j = hermanos.indexOf(w) + 1
          while (j < hermanos.length && hermanos[j].nodeType === 3 && !hermanos[j].nodeValue.trim()) j++
          const sig = hermanos[j]
          if (sig && esWi(sig) && !es3588(sig)) {
            const nt = texto(sig)
            if (PREP_TEXTO.test(nt)) {
              const s = valorPos(w.getAttribute('value'))
              const o = valorPos(sig.getAttribute('value'))
              if (s && o) pendientesPrep.push({ ref: capver, cap, ver, artPos: s.pos, sigStrong: o.strong, sigPos: o.pos, artTexto: t, sigTexto: nt })
            }
          }
        }
      }
    }
  }

  // 3. Morfología de los artículos anidados y de la preposición separada
  const porCap = new Map()
  for (const p of pendientesMorf) {
    if (!porCap.has(p.cap)) porCap.set(p.cap, [])
    porCap.get(p.cap).push(p)
  }
  for (const [cap, lista] of porCap) {
    const capMorph = morphDeCap(cap)
    for (const p of lista) {
      const mv = capMorph.get(p.ver)
      if (!mv) continue
      const maRaw = mv.get(`G3588-${p.artPos}`)
      const moRaw = mv.get(`G${p.outerStrong}-${p.outerPos}`)
      if (!maRaw || !moRaw) continue // sin morfología: no se afirma error
      const ma = { ...maRaw, morph: morphConExcepcion(cap, p.ver, `G3588-${p.artPos}`, maRaw.morph) }
      const mo = { ...moRaw, morph: morphConExcepcion(cap, p.ver, `G${p.outerStrong}-${p.outerPos}`, moRaw.morph) }
      if (!permiteArticulo(analizaMorf(ma.morph), analizaMorf(mo.morph))) {
        if (ACEPTADOS[`${libro}|${p.ref}|${p.artPos}`]) continue
        hallazgos.push({ ref: p.ref, tipo: 'articulo-morfologia', detalle: `G3588,${p.artPos} (${ma.morph}) anidado en G${p.outerStrong},${p.outerPos} (${mo.morph}) «${p.texto.replace(/\s+/g, ' ').slice(0, 30)}»` })
      }
    }
  }
  for (const p of pendientesRel) {
    const capMorph = morphDeCap(p.cap)
    const mv = capMorph.get(p.ver)
    if (!mv) continue
    const maRaw = mv.get(`G3588-${p.artPos}`)
    const moRaw = mv.get(`G${p.outerStrong}-${p.outerPos}`)
    if (!maRaw || !moRaw) continue
    const ma = { ...maRaw, morph: morphConExcepcion(p.cap, p.ver, `G3588-${p.artPos}`, maRaw.morph) }
    const mo = { ...moRaw, morph: morphConExcepcion(p.cap, p.ver, `G${p.outerStrong}-${p.outerPos}`, moRaw.morph) }
    if (!esParticipio(mo.morph)) continue
    if (!permiteArticulo(analizaMorf(ma.morph), analizaMorf(mo.morph))) continue
    const rel = recortaRelativo(p.texto)
    const frase = rel ? `«${rel.relativo}…»` : `«${p.texto.slice(0, 30)}»`
    const donde = p.tipo === 'anidado'
      ? `dentro de G${p.outerStrong},${p.outerPos}`
      : `antes de G${p.outerStrong},${p.outerPos}`
    hallazgos.push({
      ref: p.ref,
      tipo: 'articulo-relativo',
      detalle: `G3588,${p.artPos} (${ma.morph}) ${donde} (${mo.morph}) ${frase}: el relativo va en el <wi> de G3588 (R2)`,
    })
  }
  for (const p of pendientesPron) {
    const capMorph = morphDeCap(p.cap)
    const mv = capMorph.get(p.ver)
    if (!mv) continue
    const maRaw = mv.get(`G3588-${p.artPos}`)
    const moRaw = mv.get(`G${p.outerStrong}-${p.outerPos}`)
    if (!maRaw || !moRaw) continue
    const ma = { ...maRaw, morph: morphConExcepcion(p.cap, p.ver, `G3588-${p.artPos}`, maRaw.morph) }
    const mo = { ...moRaw, morph: morphConExcepcion(p.cap, p.ver, `G${p.outerStrong}-${p.outerPos}`, moRaw.morph) }
    if (!/^T-N[SP][MFN]$/.test(ma.morph)) continue
    const co = analizaMorf(mo.morph)
    if (!(co && ((co.pos === 'V' && co.mood === 'P') || co.pos === 'A'))) continue
    if (!permiteArticulo(analizaMorf(ma.morph), co)) continue
    hallazgos.push({
      ref: p.ref,
      tipo: 'articulo-pronombre',
      detalle: `G3588,${p.artPos} (${ma.morph}) dentro de G${p.outerStrong},${p.outerPos} (${mo.morph}) «${p.texto.slice(0, 40)}»: el pronombre personal va en el <wi> de G3588 (R2)`,
    })
  }
  for (const p of pendientesPrep) {
    const capMorph = morphDeCap(p.cap)
    const mv = capMorph.get(p.ver)
    if (!mv) continue
    const mo = mv.get(`G${p.sigStrong}-${p.sigPos}`)
    if (!mo) continue
    const pos = mo.morph.split('-')[0]
    if (['PREP', 'ADV', 'CONJ', 'PRT', 'INJ', 'COND', 'HEB', 'V'].includes(pos)) continue
    const artMin = p.artTexto.toLowerCase()
    const sigMin = p.sigTexto.toLowerCase()
    const duplicada = ['de', 'del', 'a', 'al', 'en', 'con', 'por', 'para', 'sin', 'hacia', 'desde', 'ante', 'entre']
      .some(x => artMin.split(/\s+/).includes(x) && sigMin.startsWith(x + ' '))
    hallazgos.push({
      ref: p.ref,
      tipo: 'articulo-prep',
      detalle: `G3588,${p.artPos} «${p.artTexto.slice(0, 20)}» + G${p.sigStrong},${p.sigPos} (${mo.morph}) «${p.sigTexto.slice(0, 30)}»: revisar si la preposición va en el artículo${duplicada ? ' (posible preposición duplicada)' : ''}`,
    })
  }

  return { libro, hallazgos }
}

function parenWi(n) { return n && n.nodeType === 1 && n.tagName === 'wi' }

function main(args) {
  const diff = args.includes('--diff')
  const aplicar = args.includes('--apply')
  const texto = args.includes('--texto') || diff
  const baseArg = args.find(a => a.startsWith('--base='))
  const base = baseArg ? baseArg.slice('--base='.length) : 'HEAD'
  const libros = args.filter(a => !a.startsWith('-'))
  const objetivo = libros.length ? libros : NT_BOOKS
  const filtro = diff ? versiculosModificados(base) : null
  if (diff && filtro === null) {
    console.error(`No se pudo ejecutar «git diff ${base} -- libros/».`)
    process.exitCode = 1
    return
  }

  if (aplicar) {
    for (const libro of objetivo) {
      if (filtro && !filtro.has(libro)) continue
      try {
        const cambios = aplicarPrepLibro(libro, filtro ? filtro.get(libro) : null)
        for (const c of cambios) {
          console.log(`✏️ ${libro} ${c.ref}: «${c.artTexto}» + «${c.sigTexto}» → «${c.artNuevo}» + «${c.sigNuevo}»`)
        }
        const cambiosRel = aplicarRelativoLibro(libro, filtro ? filtro.get(libro) : null)
        for (const c of cambiosRel) {
          console.log(`✏️ ${libro} ${c.ref} (R2): «${c.rel}» → <wi G3588>${c.rel}</wi> + <wi>${c.outerNuevo}</wi>`)
        }
      } catch (e) {
        console.error(`Error al aplicar en ${libro}: ${e.message}`)
        process.exitCode = 1
      }
    }
  }

  let total = 0
  for (const libro of objetivo) {
    if (filtro && !filtro.has(libro)) continue
    const filtroVers = filtro ? filtro.get(libro) : null
    const r = revisarLibro(libro, filtroVers)
    if (!r) continue
    const hallazgos = [...r.hallazgos]
    if (texto) hallazgos.push(...compararTexto(libro, base, filtroVers))
    if (hallazgos.length) {
      console.log(`\n📖 ${r.libro} (${hallazgos.length}):`)
      for (const h of hallazgos) console.log(`  ${h.ref} [${h.tipo}] ${h.detalle}`)
      total += hallazgos.length
    }
  }
  console.log(total ? `\nTotal: ${total} hallazgo(s).` : (diff ? '✅ Sin hallazgos en los versículos modificados.' : '✅ Sin hallazgos.'))
  process.exitCode = total ? 1 : 0
}

export function run(args = []) { return main(args) }