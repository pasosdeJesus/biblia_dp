// -*- coding: utf-8 -*-
//
// Busca <wi> de G3588 que llevan un artículo INDETERMINADO («un/una/unos/
// unas»). El artículo griego ὁ/ἡ/τό es determinado por definición (Wallace,
// Robertson, BDF §252-273), así que un indefinido dentro de ese <wi> casi
// siempre significa que:
//
//   (a) el <wi> quedó desplazado de su palabra griega, o
//   (b) el indefinido es elección del español y la palabra debería ir en el
//       <wi> del sustantivo, no en el del artículo.
//
// Clasifica cada caso con la morfología Robinson de KJV2003:
//   T-*   artículo determinado griego  → sospechoso
//   P-*   pronombre personal            → sospechoso
//   otro / sin fila                     → revisar a mano
//
// Lo que la base KJV2003 no marca (variantes del TR) no aparece en Robinson;
// esas se documentan en herram/data/articulos-tr.json.
//
// Uso:
//   node herram/valida-gbfxml.mjs indefinidos [libro] [--verbose]
//   node herram/valida-gbfxml.mjs indefinidos --list   (una línea por caso)

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

const NOMBRE_KJV = {
  mateo: 'Matthew', marcos: 'Mark', lucas: 'Luke', juan: 'John', hechos: 'Acts',
  romanos: 'Romans', corintios1: 'I_Corinthians', corintios2: 'II_Corinthians',
  galatas: 'Galatians', efesios: 'Ephesians', filipenses: 'Philippians',
  colosenses: 'Colossians', tesalonicenses1: 'I_Thessalonians',
  tesalonicenses2: 'II_Thessalonians', timoteo1: 'I_Timothy',
  timoteo2: 'II_Timothy', tito: 'Titus', filemon: 'Philemon', hebreos: 'Hebrews',
  santiago: 'James', pedro1: 'I_Peter', pedro2: 'II_Peter', juan1: 'I_John',
  juan2: 'II_John', juan3: 'III_John', judas: 'Jude', apocalipsis: 'Revelation'
}

const INDEFINIDO = /^\s*(un|una|unos|unas)\b/i

const cacheMorfo = new Map()
// Mapa «Strong,posición» → morfología Robinson del capítulo.
function morfologia(libro, cap) {
  const clave = `${libro}-${cap}`
  if (cacheMorfo.has(clave)) return cacheMorfo.get(clave)
  const nombre = NOMBRE_KJV[libro]
  const archivo = path.join(__dirname, '..', '..', '..', 'ref', 'sword_kjv', 'capitulos2003',
    `${nombre}-${String(cap).padStart(2, '0')}.osis.xml`)
  const mapa = new Map()
  if (nombre && fs.existsSync(archivo)) {
    const texto = fs.readFileSync(archivo, 'utf-8').split(/[\r\n]+/).join(' ')
    for (const m of texto.matchAll(/<w\b([^>]*)>/g)) {
      const attrs = m[1]
      const morphs = (attrs.match(/robinson:[A-Z0-9-]+/g) || []).map(x => x.slice(9))
      const srcs = ((attrs.match(/src="([^"]*)"/) || [])[1] || '')
        .trim().split(/\s+/).filter(Boolean).map(Number)
      const strongs = [...((attrs.match(/lemma="([^"]*)"/) || [])[1] || '')
        .matchAll(/strong:G(\d+)/g)].map(x => Number(x[1]))
      strongs.forEach((s, k) => {
        mapa.set(`${s},${srcs[k] ?? srcs[0]}`, morphs[k] || '')
      })
    }
  }
  cacheMorfo.set(clave, mapa)
  return mapa
}

function childNodesArr(el) {
  const a = []
  for (let i = 0; i < el.childNodes.length; i++) a.push(el.childNodes[i])
  return a
}

function svOf(node) {
  let p = node
  while (p && p.nodeType === 1 && p.tagName !== 'sv') p = p.parentNode
  return p && p.tagName === 'sv' ? p : null
}

function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`Uso: node herram/valida-gbfxml.mjs indefinidos [libro] [--list] [--verbose]

Sin libro revisa todo el NT. Muestra los <wi> de G3588 cuyo texto empieza por
«un/una/unos/unas». --list da una línea TSV por caso; --verbose añade la
morfología Robinson y la línea del fichero.`)
    return
  }
  const list = args.includes('--list')
  const verbose = args.includes('--verbose')
  const libros = args.filter(a => !a.startsWith('-'))
  const booksToScan = libros.length ? libros : NT_BOOKS

  const tr = (() => {
    const p = path.join(__dirname, '..', '..', 'data', 'articulos-tr.json')
    if (!fs.existsSync(p)) return {}
    const j = JSON.parse(fs.readFileSync(p, 'utf-8'))
    delete j._comment
    delete j._como_se_usa
    return j
  })()

  let total = 0
  let trCount = 0
  const porLibro = {}

  for (const libro of booksToScan) {
    const filepath = path.join(__dirname, '..', '..', '..', 'libros', `${libro}.gbfxml`)
    if (!fs.existsSync(filepath)) continue
    const src = fs.readFileSync(filepath, 'utf-8')
    const lineas = src.split('\n')
    const doc = new DOMParser().parseFromString(src, 'application/xml')
    const svs = doc.getElementsByTagName('sv')
    for (let i = 0; i < svs.length; i++) {
      const sv = svs[i]
      const id = sv.getAttribute('id') || ''
      const mv = id.match(/-(\d+)-(\d+)$/)
      if (!mv) continue
      const cap = Number(mv[1])
      const ver = Number(mv[2])
      const wis = sv.getElementsByTagName('wi')
      for (let j = 0; j < wis.length; j++) {
        const w = wis[j]
        const value = w.getAttribute('value') || ''
        const m = value.match(/^(G)?(\d+),(\d+)/)
        if (!m || Number(m[2]) !== 3588) continue
        const texto = w.textContent.trim()
        if (!INDEFINIDO.test(texto)) continue

        const clave = `3588,${m[3]}`
        const morph = morfologia(libro, cap).get(clave) || ''
        const tag = `<wi type="G" value="${value}">${w.textContent}</wi>`
        let linea = -1
        for (let k = 0; k < lineas.length; k++) {
          if (lineas[k].includes(tag)) { linea = k + 1; break }
        }
        const registrada = tr?.[libro]?.[cap]?.[ver]?.articulo === value

        total++
        porLibro[libro] = (porLibro[libro] || 0) + 1
        if (registrada) trCount++

        if (list) {
          console.log(`${libro}\t${cap}:${ver}\t${linea}\t${value}\t${texto}\t${morph || 'sin-fila'}\t${registrada ? 'TR' : 'SOSPECHOSO'}`)
        } else if (verbose) {
          console.log(`${libro} ${cap}:${ver}  línea ${linea}  <wi ${value}>${texto}</wi>  ${morph || 'sin fila Robinson'}${registrada ? '  [artículo del TR, documentado]' : ''}`)
        }
      }
    }
  }

  if (!list) {
    console.log()
    console.log('='.repeat(70))
    for (const b in porLibro) console.log(`  ${b.padEnd(18)} ${String(porLibro[b]).padStart(4)}`)
    console.log('='.repeat(70))
    console.log(`Total <wi> de G3588 con «un/una/unos/unas»: ${total}`)
    console.log(`Documentados como artículo del TR (herram/data/articulos-tr.json): ${trCount}`)
    console.log(`Pendientes de revisar: ${total - trCount}`)
    console.log('='.repeat(70))
  }
}

export function run(args = []) { return main(args) }