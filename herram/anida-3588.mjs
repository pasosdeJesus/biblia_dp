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

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = path.join(__dirname, '..', 'libros')

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

// Un <wi/> vacío de G3588 seguido del <wi> con texto, aunque haya salto de
// línea entre ambos: el <wi> que sigue conserva su atributo y su texto, y el
// artículo se le antepone. No se anida cuando el siguiente <wi> es otro 3588
// (crearía un `3588 ⊃ 3588`) ni cuando es `type="GC"` (continuación).
const PATRON = /<wi type="G" value="(3588,\d+[a-z]*,)"\/>\s*(<wi type="G" value="(\d+),(\d+[a-z]*),"[^>]*?(?<!\/)>)/g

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
  let cambios = 0
  const salida = original.replace(PATRON, (m, articulo, apertura, siguiente) => {
    if (siguiente === '3588') return m
    cambios++
    return `${apertura}<wi type="G" value="${articulo}"/>`
  })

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

  console.log(`${libro}: ${cambios} artículo(s) anidados, ${wiAntes} <wi>, firma Strong idéntica`)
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
