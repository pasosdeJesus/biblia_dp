#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Anida los <wi/> vacíos de G3588 dentro del <wi> de la palabra española que
// rigen, según REQ/10.md §9:
//
//   <wi type="G" value="3588,6,"/><wi type="G" value="5258,7,">sueño</wi>
//      ↓
//   <wi type="G" value="5258,7,"><wi type="G" value="3588,6,"/>sueño</wi>
//
// Solo actúa cuando el vacío va seguido INMEDIATAMENTE del <wi> con texto, en
// la misma línea. No toca los G3588 con texto propio, ni los que tienen
// palabras intercaladas, ni los que no tienen <wi> después (REQ/10 §9.4).
//
// Uso:
//   node herram/anida-3588.mjs LIBRO           (simulación)
//   node herram/anida-3588.mjs LIBRO --apply   (escribe)
//   node herram/anida-3588.mjs --todos         (simulación de todo el NT)

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisVerse } from './lib/morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from './lib/config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = process.env.ANIDA_LIBROS || path.join(__dirname, '..', 'libros')

// Morfología Robinson del KJV2003 para decidir si el artículo puede anidarse
// sobre la palabra que sigue (concordancia de caso/género/número o verbo
// participial/de infinitivo). Sin morfología no se anida: queda para manual.
function analizaMorf(m) {
  if (!m) return null
  const p = m.split('-')
  if (p[0] === 'V') {
    if (p.length === 3) {
      const f = p[2]
      return { pos: 'V', mood: p[1].slice(-1), caso: f[0], num: f[1], gen: f[2] || '' }
    }
    return { pos: 'V', mood: p[1].slice(-1) }
  }
  if (p.length !== 2) return null
  const r = p[1]
  if (r === 'NUI') return { pos: 'A', numeral: true }
  return { pos: p[0], caso: r[0], num: r[1], gen: r[2] || '' }
}

function permiteArticulo(ca, co) {
  if (!ca || ca.pos !== 'T') return false
  if (!co) return false
  if (co.pos === 'V') return co.mood === 'P' || co.mood === 'N'
  if (co.pos === 'P') return !!(ca.caso && co.caso && ca.caso === co.caso && ca.num === co.num)
  if (['N', 'A', 'R'].includes(co.pos)) {
    if (co.numeral) return true
    if (co.caso && ca.caso && co.caso !== ca.caso) return false
    if (co.num && ca.num && co.num !== ca.num) return false
    if (co.gen && ca.gen && co.gen !== ca.gen) return false
    return !!(co.caso && co.num)
  }
  return false
}

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

// Un <wi/> vacío de G3588 seguido del <wi> con texto, aunque haya salto de
// línea entre ambos: el <wi> que sigue conserva su atributo y su texto, y el
// artículo se le antepone. Solo se considera el artículo suelto (no ya anidado).
// No se anida cuando el siguiente <wi> es otro 3588
// (crearía un `3588 ⊃ 3588`), cuando ese <wi> ya empieza con un 3588 anidado
// (dos artículos en un <wi>: propiedad ambigua, va a revisión manual) ni
// cuando es `type="GC"` (continuación).
const PATRON = /<wi type="G" value="(3588,\d+[a-z]*,)"\/>\s*(<wi type="G" value="(\d+),(\d+[a-z]*),"[^>]*?(?<!\/)>)(?!<wi type="G" value="3588,)/g

function firmas(texto) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) return null
  const out = new Map()
  const svs = doc.getElementsByTagName('sv')
  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    const vals = []
    for (let j = 0; j < sv.getElementsByTagName('wi').length; j++) {
      const w = sv.getElementsByTagName('wi')[j]
      const v = (w.getAttribute('value') || '').replace(/,$/, '')
      if (v) vals.push(v)
    }
    out.set(id, vals.sort().join(' '))
  }
  return out
}

function procesar(libro, aplicar) {
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) {
    console.error(`No existe ${archivo}`)
    return null
  }
  const original = fs.readFileSync(archivo, 'utf-8')

  // Solo se anida un 3588 que esté suelto (profundidad 0). Un 3588 ya
  // anidado dentro de otro <wi> tiene dueño y no se re-anida (REQ/10 §9).
  let cambios = 0
  let out = ''
  let ultimo = 0
  let pos = 0
  let prof = 0
  const actualizarProf = (hasta) => {
    const seg = original.slice(pos, hasta)
    for (const t of seg.matchAll(/<wi\b[^>]*>|<\/wi>/g)) {
      if (t[0] === '</wi>') prof--
      else if (!/\/>$/.test(t[0])) prof++
    }
    pos = hasta
  }
  // Rangos de versículo para consultar la morfología del KJV2003
  const rangos = []
  for (const sv of original.matchAll(/<sv id="([^"]+)">/g)) {
    const fin = original.indexOf('</sv>', sv.index)
    rangos.push({ id: sv[1], inicio: sv.index, fin: fin < 0 ? original.length : fin })
  }
  let rSig = 0
  const morphCache = new Map()
  const morphDe = (id) => {
    if (morphCache.has(id)) return morphCache.get(id)
    const info = BOOK_MAP[libro]
    const mm = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!info || !mm) { morphCache.set(id, null); return null }
    const block = original.slice(rangos[rSig].inicio, rangos[rSig].fin)
    const sts = new Set()
    for (const v of block.matchAll(/value="(\d+)[a-z]*,(\d+[a-z]*),/g)) {
      sts.add(`G${v[1]}-${v[2].replace(/[a-z]+$/, '')}`)
    }
    const osis = KJV2003_PATH_TEMPLATE
      .replace('{book_kjv2003}', info.kjv2003)
      .replace('{chapter_padded}', String(mm[1]).padStart(2, '0'))
    let m = new Map()
    try { m = extractMorphFromOsisVerse(path.join(__dirname, '..', osis), +mm[2], sts) } catch (e) {}
    morphCache.set(id, m)
    return m
  }
  let omitidosMorf = 0
  let omitidosArt = 0
  const ARTICULO_INICIAL = /^(el|la|los|las|lo)\b/i
  for (const m of original.matchAll(PATRON)) {
    actualizarProf(m.index)
    while (rSig < rangos.length - 1 && m.index > rangos[rSig].fin) rSig++
    const svId = rangos[rSig] && m.index >= rangos[rSig].inicio && m.index <= rangos[rSig].fin ? rangos[rSig].id : ''
    if (prof === 0 && m[3] !== '3588') {
      const mm = morphDe(svId)
      const artPos = m[1].split(',')[1].replace(/[a-z]+$/, '')
      const objPos = m[4].replace(/[a-z]+$/, '')
      const ma = mm ? mm.get(`G3588-${artPos}`) : null
      const mo = mm ? mm.get(`G${m[3]}-${objPos}`) : null
      const textoSig = original.slice(m.index + m[0].length).split(/[<\n]/)[0].trim()
      if (ARTICULO_INICIAL.test(textoSig)) {
        // Si el español traduce el artículo en la palabra siguiente («los nueve»),
        // el artículo debe llevar su propio <wi> con texto.
        omitidosArt++
      } else if (permiteArticulo(ma ? analizaMorf(ma.morph) : null, mo ? analizaMorf(mo.morph) : null)) {
        cambios++
        out += original.slice(ultimo, m.index) + `${m[2]}<wi type="G" value="${m[1]}"/>`
        ultimo = m.index + m[0].length
      } else {
        omitidosMorf++
      }
    }
    pos = m.index + m[0].length
    prof++
  }
  out += original.slice(ultimo)
  const salida = out

  const fa = firmas(original)
  const fb = firmas(salida)
  if (!fa || !fb) {
    console.log(`${libro}: ERROR al parsear antes o después; no se escribe`)
    return null
  }
  const rotos = [...fa.keys()].filter(k => fa.get(k) !== fb.get(k))
  const wiAntes = (original.match(/<wi[\s>]/g) || []).length
  const wiDespues = (salida.match(/<wi[\s>]/g) || []).length
  if (rotos.length > 0 || wiAntes !== wiDespues) {
    console.log(`${libro}: ERROR: firma o número de <wi> cambió (${wiAntes} -> ${wiDespues}, ${rotos.length} versículos). No se escribe.`)
    return null
  }

  const notas = []
  if (omitidosMorf) notas.push(`${omitidosMorf} omitido(s) por morfología`)
  if (omitidosArt) notas.push(`${omitidosArt} omitido(s) por artículo traducido`)
  console.log(`${libro}: ${cambios} artículo(s) anidados, ${wiAntes} <wi>, firma Strong idéntica${notas.length ? ', ' + notas.join(', ') : ''}`)
  if (aplicar && cambios > 0) {
    fs.writeFileSync(archivo, salida)
    console.log(`${libro}: escrito`)
  }
  return cambios
}

function main() {
  const args = process.argv.slice(2)
  const aplicar = args.includes('--apply')
  const todos = args.includes('--todos')
  const libros = args.filter(a => !a.startsWith('-'))

  if (todos) {
    let total = 0
    for (const libro of NT_BOOKS) {
      const n = procesar(libro, aplicar)
      if (n) total += n
    }
    console.log(`\nTotal: ${total} artículo(s) anidados${aplicar ? '' : ' (simulación)'}`)
    return
  }

  if (libros.length === 0) {
    console.error('Uso: node herram/anida-3588.mjs LIBRO [--apply] | --todos [--apply]')
    process.exit(1)
  }
  for (const libro of libros) {
    if (!NT_BOOKS.includes(libro)) {
      console.error(`Libro desconocido: ${libro}`)
      process.exit(1)
    }
    procesar(libro, aplicar)
  }
}

main()
