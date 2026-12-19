#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Compara el texto del TR de referencia con las ediciones griegas locales y
// avisa de los puntos donde hay que preferir una u otra.
//
// Jerarquía acordada (doc/fuentes.md §4 ter):
//   1. ref/www.byztxt.com/*.STV  → Stephanus, **autoridad para el texto**
//   2. ref/tr_parsed/*.UTR       → Robinson: Strong y morfología por palabra
//      (sus lecturas entre barras | A | B | son atribución por comparación,
//       no un dato del archivo; ver ref/tr_parsed/README.md)
//   3. ref/www.byztxt.com/ST-SCR/*.SS2 → Scrivener 1894
//
// Uso:
//   node herram/compara-tr.mjs diferencias             (todo el NT)
//   node herram/compara-tr.mjs diferencias pedro2      (un libro)
//   node herram/compara-tr.mjs diferencias pedro2 3    (un capítulo)
//
// Solo lectura.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { normalize } from '../text.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')

const CODIGO = {
  mateo: 'MT', marcos: 'MR', lucas: 'LU', juan: 'JOH', hechos: 'AC',
  romanos: 'RO', corintios1: '1CO', corintios2: '2CO', galatas: 'GA',
  efesios: 'EPH', filipenses: 'PHP', colosenses: 'COL',
  tesalonicenses1: '1TH', tesalonicenses2: '2TH', timoteo1: '1TI',
  timoteo2: '2TI', tito: 'TIT', filemon: 'PHM', hebreos: 'HEB',
  santiago: 'JAS', pedro1: '1PE', pedro2: '2PE', juan1: '1JO',
  juan2: '2JO', juan3: '3JO', judas: 'JUDE', apocalipsis: 'RE'
}

const BYZ = path.join(BASE, 'ref', 'www.byztxt.com')
const UTR = path.join(BASE, 'ref', 'tr_parsed')

// --- Stephanus (STV): texto fuera de barras = lectura de la edición ------

function leerStv(libro, cap) {
  const cod = CODIGO[libro]
  const f = cod && path.join(BYZ, `${cod}.STV`)
  if (!f || !fs.existsSync(f)) return null
  const lineas = fs.readFileSync(f, 'utf-8').replace(/\r/g, '').split('\n')
  const salida = {}
  let verso = null
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s+(.*)$/)
    if (m) {
      const c = parseInt(m[1], 10)
      if (cap && c !== cap) { verso = null; continue }
      verso = parseInt(m[2], 10)
      salida[verso] = [m[3]]
      continue
    }
    if (verso !== null && linea.trim()) salida[verso].push(linea.trim())
  }
  const res = {}
  for (const [v, partes] of Object.entries(salida)) {
    const frase = partes.join(' ')
    // Fuera de barras está la lectura de la edición; entre barras, la variante.
    const texto = frase.split('|')[0]
    const variantes = frase.split('|').slice(1).map((x) => x.trim()).filter(Boolean)
    res[v] = { texto: normalize(texto), variantes }
  }
  return res
}

// --- Robinson (UTR): tokeniza palabras con su Strong ----------------------

function leerUtr(libro, cap) {
  const f = path.join(UTR, `${libro}.UTR`)
  if (!fs.existsSync(f)) return null
  const lineas = fs.readFileSync(f, 'utf-8').replace(/\r/g, '').split('\n')
  const salida = {}
  let verso = null
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s*(.*)$/)
    if (m) {
      const c = parseInt(m[1], 10)
      if (cap && c !== cap) { verso = null; continue }
      verso = parseInt(m[2], 10)
      salida[verso] = [m[3]]
      continue
    }
    if (verso !== null && linea.trim()) salida[verso].push(linea.trim())
  }
  const res = {}
  for (const [v, partes] of Object.entries(salida)) {
    const bruto = partes.join(' ')
    // Separa por barras para distinguir la lectura base de las alternativas.
    const grupos = bruto.split('|').map((g) => g.trim())
    const tokens = (txt) => txt
      .replace(/\{[^}]*\}/g, ' ')
      .split(/\s+/)
      .filter((t) => /^\d+$/.test(t) && t.length > 2)
    res[v] = {
      base: tokens(grupos[0] || ''),
      alternativas: grupos.slice(1).map((g) => tokens(g))
    }
  }
  return res
}

function comparar(libro, cap) {
  const stv = leerStv(libro, cap)
  const utr = leerUtr(libro, cap)
  if (!stv || !utr) return []
  const hallazgos = []
  for (const v of Object.keys(utr)) {
    const a = utr[v]
    const s = stv[v]
    if (!s) continue
    if (a.alternativas.length === 0) continue
    // Cuenta las palabras del STV (sin Strong): aproximación por longitud.
    const palabrasStv = s.texto.split(/\s+/).filter(Boolean).length
    const base = a.base.length
    const alt = a.alternativas.map((x) => x.length)
    hallazgos.push({
      cap: '?', verso: v,
      base, alt, palabrasStv,
      variantesStv: s.variantes
    })
  }
  return hallazgos
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`Uso: node herram/compara-tr.mjs diferencias [libro] [capítulo]

Recorre el NT y señala los versículos donde el .UTR de Robinson trae lecturas
alternativas (| A | B |). Recuerda que la autoridad de texto es el STV
(Stephanus) y el .UTR se usa para Strong y morfología.`)
    return
  }
  const libro = args[0]
  const cap = args[1] ? parseInt(args[1], 10) : null
  const libros = libro ? [libro] : Object.keys(CODIGO)

  let total = 0
  for (const l of libros) {
    const h = comparar(l, cap)
    if (h.length === 0) continue
    console.log(`\n📖 ${l}: ${h.length} versículo(s) con lectura alternativa en el .UTR`)
    for (const x of h.slice(0, 20)) {
      console.log(`  ${x.verso}: base=${x.base} alternativas=${x.alt.join('/')} (STV≈${x.palabrasStv} palabras)`)
    }
    if (h.length > 20) console.log(`  … y ${h.length - 20} más`)
    total += h.length
  }
  console.log()
  console.log('='.repeat(72))
  console.log(`Total: ${total} versículo(s) con alternativas en el .UTR`)
  console.log('Texto del TR: *.STV (Stephanus). Strong/morfología: *.UTR (Robinson).')
  console.log('='.repeat(72))
}

main()
