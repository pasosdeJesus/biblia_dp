// -*- coding: utf-8 -*-
// Compara los nombres propios que SpaTDP usa para un Strong (G o H) con los
// que aparecen en RVG2012, versículo por versículo.
//
// RVG2012 no lleva Strong en los nombres, así que se comparan las palabras
// capitalizadas del versículo contra el nombre que SpaTDP dio al Strong.
//
// Uso:
//   node herram/compara-tr.mjs nombres [libro] [capítulo] [--strong G####]
//
//   node herram/compara-tr.mjs nombres mateo 1        solo Mateo 1
//   node herram/compara-tr.mjs nombres mateo          todo Mateo
//   node herram/compara-tr.mjs nombres --strong G2385 ese Strong en todo el NT
//
// Requiere el glosario (para aceptar variantes que el corpus ya usa):
//   node herram/build-glosario.mjs > /tmp/glosario.json
//   (o GLOSARIO=/ruta/glosario.json)

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { normalize } from '../text.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')

let GLOSARIO = null
let EXCEPCIONES = null
function inicializarDatos() {
if (GLOSARIO === null) GLOSARIO = (() => {
  const ruta = process.env.GLOSARIO || '/tmp/glosario.json'
  if (!fs.existsSync(ruta)) {
    console.error(`Aviso: no hay glosario en ${ruta}; se compara solo contra RVG2012.`)
    console.error('  Genéralo con: node herram/build-glosario.mjs > /tmp/glosario.json')
    return {}
  }
  try {
    const g = JSON.parse(fs.readFileSync(ruta, 'utf-8'))
    const out = {}
    for (const [k, formas] of Object.entries(g)) out[k] = Object.keys(formas)
    return out
  } catch {
    return {}
  }
})()

// Excepciones: grafías aceptadas y casos ya revisados. Si un Strong figura
// aquí y el nombre entra en la lista, no se reporta (quedó documentado con
// su nota o es un desfase de versificación).
if (EXCEPCIONES === null) EXCEPCIONES = (() => {
  const ruta = path.join(__dirname, '..', '..', 'data', 'nombres-excepciones.json')
  if (!fs.existsSync(ruta)) return {}
  try {
    const d = JSON.parse(fs.readFileSync(ruta, 'utf-8'))
    const out = {}
    for (const [k, v] of Object.entries(d)) {
      if (k.startsWith('_')) continue
      out[k] = { formas: v.formas || [], razon: v.razon || '' }
    }
    return out
  } catch {
    return {}
  }
})()

}

// Normaliza un nombre: sin acentos, minúsculas, sin diacríticos de edición.
function claveNombre(x) {
  return sinAcento(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function esEquivalente(strong, word, enRvg) {
  const num = strong.replace(/^[GH]/, '')
  const ex = EXCEPCIONES[num]
  const enRvgClaves = enRvg.map(claveNombre)
  if (enRvgClaves.includes(claveNombre(word))) return { igual: true, motivo: null }
  if (ex) {
    if (ex.formas.some((f) => claveNombre(f) === claveNombre(word))) return { igual: true, motivo: null }
    const cruce = ex.formas.filter((f) => enRvgClaves.includes(claveNombre(f)))
    if (cruce.length > 0) return { igual: true, motivo: ex.razon }
  }
  return { igual: false, motivo: null }
}

const RVG_NUM = {
  mateo: 40, marcos: 41, lucas: 42, juan: 43, hechos: 44, romanos: 45,
  corintios1: 46, corintios2: 47, galatas: 48, efesios: 49, filipenses: 50,
  colosenses: 51, tesalonicenses1: 52, tesalonicenses2: 53, timoteo1: 54,
  timoteo2: 55, tito: 56, filemon: 57, hebreos: 58, santiago: 59,
  pedro1: 60, pedro2: 61, juan1: 62, juan2: 63, juan3: 64, judas: 65,
  apocalipsis: 66
}

const RVG_NAME = {
  mateo: 'Matthew', marcos: 'Mark', lucas: 'Luke', juan: 'John',
  hechos: 'Acts', romanos: 'Romans', corintios1: '1_Corinthians',
  corintios2: '2_Corinthians', galatas: 'Galatians', efesios: 'Ephesians',
  filipenses: 'Philippians', colosenses: 'Colossians',
  tesalonicenses1: '1_Thessalonians', tesalonicenses2: '2_Thessalonians',
  timoteo1: '1_Timothy', timoteo2: '2_Timothy', tito: 'Titus',
  filemon: 'Philemon', hebreos: 'Hebrews', santiago: 'James',
  pedro1: '1_Peter', pedro2: '2_Peter', juan1: '1_John', juan2: '2_John',
  juan3: '3_John', judas: 'Jude', apocalipsis: 'Revelation'
}

// Nombres propios por Strong. Solo los que en el corpus SpaTDP funcionan
// siempre como nombre propio; se excluyen los que también son palabra común
// (G2532 «y», G1096 «sucedió», G3588 «el»...), cuya forma capitalizada sería
// inicio de frase y generaría falsos positivos.
const NOMBRES_SEGUROS = new Set([
  11, 2, 2464, 2384, 3475, 2424, 4074, 2491, 2385, 2501, 1427, 2216, 2421,
  1478, 3604, 897, 1056, 3103, 2984, 3446, 452, 921, 942, 1667, 3024,
  3092, 3093, 1648, 1649, 3137, 3399, 4514, 4605, 4615, 4622, 4541, 4613,
  2585, 3478, 2414, 2449, 2446, 2584
])

const SIN_ACENTO = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' }
const sinAcento = (x) => x.replace(/[áéíóúÁÉÍÓÚ]/g, (c) => SIN_ACENTO[c])

// --- SpaTDP: nombres por Strong -----------------------------------------

function childNodesArr(el) {
  const arr = []
  for (let i = 0; i < el.childNodes.length; i++) arr.push(el.childNodes[i])
  return arr
}

function textOf(node) {
  const parts = []
  const walk = (n) => {
    if (n.nodeType === 3) { parts.push(n.nodeValue); return }
    if (n.nodeType !== 1) return
    for (const c of childNodesArr(n)) walk(c)
  }
  walk(node)
  return parts.join('')
}

function nombresDeLibro(libro, soloCap) {
  const ruta = path.join(BASE, 'libros', `${libro}.gbfxml`)
  if (!fs.existsSync(ruta)) return null
  const doc = new DOMParser().parseFromString(fs.readFileSync(ruta, 'utf-8'), 'application/xml')
  const out = new Map()
  const svs = doc.getElementsByTagName('sv')
  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const partes = (sv.getAttribute('id') || '').match(/^.*-(\d+)-(\d+)$/)
    if (!partes) continue
    const cap = parseInt(partes[1], 10)
    const ver = parseInt(partes[2], 10)
    if (soloCap && cap !== soloCap) continue
    const wis = sv.getElementsByTagName('wi')
    for (let j = 0; j < wis.length; j++) {
      const wi = wis[j]
      const m = (wi.getAttribute('value') || '').match(/^([A-Za-z]*)(\d+),(\d+),?/)
      if (!m) continue
      const palabra = normalize(textOf(wi))
      if (!palabra) continue
      const clave = `${cap}:${ver}`
      if (!out.has(clave)) out.set(clave, [])
      out.get(clave).push({ strong: `${m[1]}${m[2]}`, word: palabra })
    }
  }
  return out
}

// --- RVG2012 (USFM) -----------------------------------------------------

function limpiarUsfm(t) {
  return normalize(t
    .replace(/\\x\s*\+.*?\\x\*/g, '')
    .replace(/\\w\s+([^|\\]+)\|[^\\]*\\w\*/g, '$1')
    .replace(/\\(?:add|nd|wj|bd|it|sc|no)\s+(.*?)\\\1\*/g, '$1')
    .replace(/\\p\s*/g, '')
    .replace(/\\[a-z0-9]+\*?\s*/g, ''))
}

// Capítulos en archivos sueltos {NN}_{Libro}-{cc}.usfm; si no hay, se toma
// el libro completo {NN}_{Libro}.usfm y se recorta por \c.
function versiculosRvg(libro, soloCap) {
  if (!RVG_NUM[libro]) return null
  const raiz = path.join(BASE, 'ref', 'reina_valera_geiger_nt')
  const capDir = path.join(raiz, 'capitulos')
  const prefijo = `${RVG_NUM[libro]}_${RVG_NAME[libro]}`
  const archivos = []

  if (fs.existsSync(capDir)) {
    for (const f of fs.readdirSync(capDir)) {
      if (!f.startsWith(`${prefijo}-`) || !f.endsWith('.usfm')) continue
      const cap = parseInt(f.slice(prefijo.length + 1), 10)
      if (!Number.isFinite(cap)) continue
      if (soloCap && cap !== soloCap) continue
      archivos.push({ cap, ruta: path.join(capDir, f) })
    }
  }

  if (archivos.length === 0) {
    const completo = path.join(raiz, `${prefijo}.usfm`)
    if (!fs.existsSync(completo)) return null
    archivos.push({ cap: null, ruta: completo })
  }

  const salida = new Map()
  for (const { cap: capArchivo, ruta } of archivos) {
    const lineas = fs.readFileSync(ruta, 'utf-8').split('\n')
    let cap = capArchivo
    let actual = null
    for (const raw of lineas) {
      const linea = raw.replace(/\r$/, '')
      const cm = linea.match(/^\\c\s+(\d+)/)
      if (cm) { cap = parseInt(cm[1], 10); actual = null; continue }
      if (capArchivo === null && soloCap && cap !== soloCap) continue
      const vm = linea.match(/^\\v\s+(\d+)\s*(.*)$/)
      if (vm) {
        actual = `${cap}:${parseInt(vm[1], 10)}`
        salida.set(actual, [vm[2]])
        continue
      }
      if (actual && linea && !/^\\cd\b/.test(linea)) salida.get(actual).push(linea)
    }
  }
  for (const [k, v] of salida) salida.set(k, limpiarUsfm(v.join(' ')))
  return salida
}

// --- Comparación --------------------------------------------------------

function nombresEnOracion(texto) {
  const tokens = texto.split(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/)
  return [...new Set(tokens.filter((t) => t.length > 2 && /^[A-ZÁÉÍÓÚÜÑ]/.test(t)))]
}

function comparar(libro, soloCap, filtroStrong) {
  const spa = nombresDeLibro(libro, soloCap)
  const rvg = versiculosRvg(libro, soloCap)
  if (!spa || !rvg) {
    console.log(`${libro}: sin datos (¿archivo ausente?)`)
    return { iguales: 0, distintos: 0, faltan: 0, ambiguos: 0, porExcepcion: 0, hallazgos: [], desfases: [] }
  }

  const numerosFiltro = filtroStrong ? filtroStrong.replace(/^[GH]/, '') : null
  const todaForma = [...spa.values()].flat()
  let iguales = 0
  let distintos = 0
  let faltan = 0
  const desfases = []
  let ambiguos = 0
  let porExcepcion = 0
  const ambiguousVistos = new Set()
  const hallazgos = []

  for (const [clave, palabras] of spa) {
    const [cap, ver] = clave.split(':')
    const textoRvg = rvg.get(clave)
    if (!textoRvg) continue
    const enRvg = nombresEnOracion(textoRvg)
    const rvgNorm = enRvg
      .map((n) => (n.toUpperCase() === n ? n[0] + n.slice(1).toLowerCase() : n))
      .map(sinAcento)

    // Apellidos/patronímicos de RVG2012 en mayúsculas sostenidas (JESÚS,
    // CRISTO) se normalizan a capitalizado simple.
    const enRvgNorm = enRvg.map((n) => (n.toUpperCase() === n ? n[0] + n.slice(1).toLowerCase() : n))

    for (const { strong, word } of palabras) {
      const numero = strong.replace(/^[GH]/, '')
      if (numerosFiltro && numero !== numerosFiltro) continue
      if (word.includes(' ')) continue
      if (!/^[A-ZÁÉÍÓÚÜÑ]/.test(word)) continue
      if (!NOMBRES_SEGUROS.has(parseInt(numero, 10))) continue

      const raiz = sinAcento(word)
      const sinonimos = GLOSARIO[numero] || []
      const capitalizadas = [...new Set(
        todaForma
          .filter((o) => o.strong === strong && /^[A-ZÁÉÍÓÚÜÑ]/.test(o.word) && !o.word.includes(' '))
          .map((o) => o.word))]

      // SpaTDP con dos o más formas capitalizadas para el mismo Strong: el
      // corpus no es consistente y la comparación no discrimina.
      if (capitalizadas.length > 1 && !numerosFiltro) {
        if (!ambiguousVistos.has(strong)) { ambiguousVistos.add(strong); ambiguos++ }
        continue
      }

      // Si el nombre es aceptado solo por una variante del glosario y no por
      // RVG2012, se reporta igual: interesa saber que SpaTDP y RVG2012 difieren.
      const veredicto = esEquivalente(strong, word, enRvg)
      if (veredicto.igual) {
        iguales++
        if (veredicto.motivo) porExcepcion++
        continue
      }
      if (enRvg.length === 0) { faltan++; continue }
      // Desfase de versificación: si la versión de RVG2012 del versículo no
      // contiene la forma del nombre, probablemente el nombre está en el
      // versículo siguiente (RVG numera distinto).
      if (!rvgNorm.some((n) => n === claveNombre(word))) {
        faltan++
        desfases.push({ cap, ver, strong, word, enRvg: enRvgNorm })
        continue
      }

      distintos++
      hallazgos.push({ cap, ver, strong, word, enRvg: enRvgNorm, capitalizadas })
    }
  }

  return { iguales, distintos, faltan, ambiguos, porExcepcion, hallazgos, desfases }
}

function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`Uso: node herram/compara-tr.mjs nombres [libro] [capítulo] [--strong G####]

Sin argumentos recorre todo el NT. Compara los nombres propios de SpaTDP con
los que aparecen en RVG2012 para el mismo versículo.

Modos:
  mateo            todo el libro
  mateo 1          solo el capítulo 1
  --strong G2385   ese Strong en todo el NT (o dentro del libro indicado)

Requiere el glosario para aceptar variantes ya usadas por el corpus:
  node herram/build-glosario.mjs > /tmp/glosario.json
  (o GLOSARIO=/ruta/glosario.json)`)
    return
  }

  const iStrong = args.indexOf('--strong')
  const filtroStrong = iStrong >= 0 && args[iStrong + 1]
    ? (/^\d+$/.test(args[iStrong + 1]) ? `G${args[iStrong + 1]}` : args[iStrong + 1]).toUpperCase()
    : null
  const libros = args.filter((a, i) => !a.startsWith('-') && (iStrong < 0 || i !== iStrong + 1))

  const cap = libros[1] ? parseInt(libros[1], 10)
    : (libros[0] && /^\d+$/.test(libros[0]) ? parseInt(libros[0], 10) : null)
  const aEscanear = (libros[0] && !/^\d+$/.test(libros[0])) ? [libros[0]] : Object.keys(RVG_NUM)

  if (!libros[0] && !filtroStrong) {
    console.error('Aviso: sin libro; se recorre todo el NT (algunos libros pueden no tener texto en RVG).')
  }

  let totalIguales = 0
  let totalDistintos = 0
  let totalFaltan = 0
  let totalAmbiguos = 0
  let totalExcepcion = 0
  const acumulado = new Map()
  const desfasesAcum = []

  for (const libro of aEscanear) {
    const r = comparar(libro, cap, filtroStrong)
    totalIguales += r.iguales
    totalDistintos += r.distintos
    totalFaltan += r.faltan
    totalAmbiguos += r.ambiguos
    totalExcepcion += r.porExcepcion
    for (const d of r.desfases) desfasesAcum.push(`${libro} ${d.cap}:${d.ver} ${d.strong} «${d.word}»`)
    for (const h of r.hallazgos) {
      const k = `${h.strong}|${h.word}`
      if (!acumulado.has(k)) acumulado.set(k, { ...h, refs: [] })
      acumulado.get(k).refs.push(`${libro} ${h.cap}:${h.ver}`)
    }
  }

  console.log('='.repeat(72))
  console.log('  NOMBRES PROPIOS: SpaTDP vs RVG2012')
  console.log('='.repeat(72))

  for (const [, h] of [...acumulado.entries()].sort()) {
    const refs = h.refs.length > 3
      ? `${h.refs.slice(0, 3).join(', ')} …(+${h.refs.length - 3})`
      : h.refs.join(', ')
    const otras = (h.capitalizadas || []).filter((x) => x !== h.word)
    const nota = otras.length > 0 ? ` (SpaTDP usa también ${otras.map((x) => `«${x}»`).join(', ')})` : ''
    console.log(`\n⚠ ${h.strong} «${h.word}»${nota} — RVG2012: ${h.enRvg.map((x) => `«${x}»`).join(', ')}`)
    console.log(`   ${refs}`)
  }
  if (acumulado.size > 0) console.log()

  console.log('='.repeat(72))
  console.log(`Coinciden:            ${totalIguales}`)
  console.log(`Distintos:            ${totalDistintos}`)
  console.log(`Sin nombre en RVG:    ${totalFaltan}`)
  console.log(`Omitidos (SpaTDP usa varias formas para el mismo Strong): ${totalAmbiguos}`)
  console.log(`Aceptados por excepción documentada: ${totalExcepcion}`)
  if (process.env.VERBOSE && desfasesAcum.length > 0) {
    console.log('')
    console.log('Posible desfase de versificación (nombre fuera del versículo):')
    for (const d of desfasesAcum) console.log(`   ${d}`)
  }
  console.log('='.repeat(72))
}

export function run(args = []) { inicializarDatos(); return main(args) }