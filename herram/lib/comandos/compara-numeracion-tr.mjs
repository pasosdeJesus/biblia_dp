#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Compara la numeración de posiciones que SpaTDP asigna a cada Strong con la
// secuencia de palabras del Textus Receptus de Stephanus (*.STV), que es la
// referencia de texto acordada (doc/fuentes.md §4 ter).
//
// Para cada versículo:
//   1. Lee el STV y numera sus palabras (1..N).
//   2. Lee SpaTDP y agrupa sus <wi> por Strong, con su posición.
//   3. Informa:
//      - palabras del STV sin Strong en SpaTDP (posiciones faltantes)
//      - Strongs de SpaTDP con posición fuera del rango del STV
//      - casos en que la misma posición del STV recibe palabras distintas
//        (posiciones repetidas)
//      - diferencias de número de palabras entre STV y SpaTDP
//
// Uso:
//   node herram/compara-tr.mjs numeracion             (todo el NT)
//   node herram/compara-tr.mjs numeracion pedro2      (un libro)
//   node herram/compara-tr.mjs numeracion pedro2 3    (un capítulo)
//
// Solo lectura.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')
const BYZ = path.join(BASE, 'ref', 'www.byztxt.com')

const CODIGO = {
  mateo: 'MT', marcos: 'MR', lucas: 'LU', juan: 'JOH', hechos: 'AC',
  romanos: 'RO', corintios1: '1CO', corintios2: '2CO', galatas: 'GA',
  efesios: 'EPH', filipenses: 'PHP', colosenses: 'COL',
  tesalonicenses1: '1TH', tesalonicenses2: '2TH', timoteo1: '1TI',
  timoteo2: '2TI', tito: 'TIT', filemon: 'PHM', hebreos: 'HEB',
  santiago: 'JAS', pedro1: '1PE', pedro2: '2PE', juan1: '1JO',
  juan2: '2JO', juan3: '3JO', judas: 'JUDE', apocalipsis: 'RE'
}

// --- STV: palabras por versículo -----------------------------------------

function leerStv(libro, capFiltro) {
  const cod = CODIGO[libro]
  const f = cod && path.join(BYZ, `${cod}.STV`)
  if (!f || !fs.existsSync(f)) return null
  const lineas = fs.readFileSync(f, 'utf-8').replace(/\r/g, '').split('\n')
  const salida = new Map()
  let clave = null
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s+(.*)$/)
    if (m) {
      const c = parseInt(m[1], 10)
      if (capFiltro && c !== capFiltro) { clave = null; continue }
      clave = `${c}:${parseInt(m[2], 10)}`
      salida.set(clave, [m[3]])
      continue
    }
    if (clave !== null && linea.trim()) salida.get(clave).push(linea.trim())
  }
  const res = new Map()
  for (const [k, partes] of salida) {
    // Fuera de barras está la lectura de la edición; las variantes no cuentan.
    const texto = partes.join(' ').split('|')[0]
    const palabras = texto.split(/\s+/).filter((w) => /[a-z]/i.test(w))
    res.set(k, palabras)
  }
  return res
}

// --- SpaTDP: posiciones por versículo ------------------------------------

function leerSpatdp(libro, capFiltro) {
  const f = path.join(BASE, 'libros', `${libro}.gbfxml`)
  if (!fs.existsSync(f)) return null
  const doc = new DOMParser().parseFromString(fs.readFileSync(f, 'utf-8'), 'application/xml')
  const svs = doc.getElementsByTagName('sv')
  const res = new Map()
  for (let i = 0; i < svs.length; i++) {
    const id = (svs[i].getAttribute('id') || '').match(/^.*-(\d+)-(\d+)$/)
    if (!id) continue
    const cap = parseInt(id[1], 10)
    if (capFiltro && cap !== capFiltro) continue
    const clave = `${cap}:${parseInt(id[2], 10)}`
    const items = []
    const wis = svs[i].getElementsByTagName('wi')
    for (let j = 0; j < wis.length; j++) {
      const v = wis[j].getAttribute('value') || ''
      const m = v.match(/^([A-Za-z]*)(\d+),(\d+)(?:n)?,?/)
      if (!m) continue
      items.push({ strong: `${m[1]}${m[2]}`, pos: parseInt(m[3], 10) })
    }
    res.set(clave, items)
  }
  return res
}

// --- Comparación ---------------------------------------------------------

function compararLibro(libro, capFiltro) {
  const stv = leerStv(libro, capFiltro)
  const spa = leerSpatdp(libro, capFiltro)
  if (!stv || !spa) return null
  const hallazgos = []

  for (const [clave, palabrasStv] of stv) {
    const items = spa.get(clave)
    if (!items || items.length === 0) continue // versículo sin traducir
    const nStv = palabrasStv.length
    const posiciones = new Map()
    for (const it of items) {
      if (!posiciones.has(it.pos)) posiciones.set(it.pos, [])
      posiciones.get(it.pos).push(it.strong)
    }
    const repetidas = [...posiciones.entries()].filter(([, s]) => s.length > 1)
    // Un versículo sin <wi> (sin traducir) no se evalúa: ya lo reporta el validador.
    const sinMarcado = items.length === 0
    const fueraRango = [...posiciones.keys()].filter((p) => p > nStv)
    const faltantes = []
    for (let p = 1; p <= nStv; p++) if (!posiciones.has(p)) faltantes.push(p)

    if (repetidas.length || fueraRango.length || faltantes.length) {
      const [cap, ver] = clave.split(':')
      hallazgos.push({ cap, ver, nStv, repetidas, fueraRango, faltantes })
    }
  }
  return hallazgos
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`Uso: node herram/compara-tr.mjs numeracion [libro] [capítulo]

Compara las posiciones Strong de SpaTDP con la numeración de palabras del
Textus Receptus de Stephanus (*.STV), que es la referencia de texto.
Reporta posiciones repetidas, fuera de rango y posiciones sin Strong.`)
    return
  }
  const libro = args[0]
  const cap = args[1] ? parseInt(args[1], 10) : null
  const libros = libro ? [libro] : Object.keys(CODIGO)

  let totalVersos = 0
  let totalRep = 0
  let totalFuera = 0
  let totalFalta = 0
  for (const l of libros) {
    const h = compararLibro(l, cap)
    if (!h || h.length === 0) continue
    console.log(`\n📖 ${l} (${h.length} versículo(s)):`)
    for (const x of h.slice(0, 25)) {
      const partes = []
      if (x.repetidas.length) {
        partes.push(`repetidas ${x.repetidas.map(([p, s]) => `${p}:${[...new Set(s)].join('/')}`).join(', ')}`)
        totalRep += x.repetidas.length
      }
      if (x.fueraRango.length) {
        partes.push(`fuera de rango ${x.fueraRango.join(',')}`)
        totalFuera += x.fueraRango.length
      }
      if (x.faltantes.length) {
        partes.push(`sin Strong ${x.faltantes.join(',')}`)
        totalFalta += x.faltantes.length
      }
      console.log(`  ${x.cap}:${x.ver} [STV ${x.nStv} palabras] ${partes.join(' | ')}`)
    }
    if (h.length > 25) console.log(`  … y ${h.length - 25} más`)
    totalVersos += h.length
  }

  console.log()
  console.log('='.repeat(72))
  console.log(`Versículos con diferencias: ${totalVersos}`)
  console.log(`Posiciones repetidas:       ${totalRep}`)
  console.log(`Posiciones fuera de rango:  ${totalFuera}`)
  console.log(`Posiciones sin Strong:      ${totalFalta}`)
  console.log('='.repeat(72))
}

main()
