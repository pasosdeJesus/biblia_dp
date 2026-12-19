#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Verifica que cada <citebib id="X"/> de los libros GBFXML tenga su
// correspondiente <bib id="X"> en libros/biblio.gbfxml.
//
// Uso:
//   node herram/valida-gbfxml.mjs citas            (todo el NT y bibliografía)
//   node herram/valida-gbfxml.mjs citas marcos     (un libro)
//
// También reporta los <citebib id=""/> vacíos: el XSLT los convierte en
// referencias.html#bib_ sin destino.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = path.join(__dirname, '..', '..', '..', 'libros')

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

function idsDeclarados() {
  const biblio = path.join(LIBROS, 'biblio.gbfxml')
  if (!fs.existsSync(biblio)) return null
  const contenido = fs.readFileSync(biblio, 'utf-8')
  const ids = new Set()
  for (const m of contenido.matchAll(/<bib\s+id="([^"]+)"/g)) ids.add(m[1])
  return ids
}

function citasDeLibro(libro) {
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) return null
  const lineas = fs.readFileSync(archivo, 'utf-8').split('\n')
  const citas = []
  lineas.forEach((linea, i) => {
    for (const m of linea.matchAll(/<citebib\s+id="([^"]*)"/g)) {
      citas.push({ id: m[1], linea: i + 1 })
    }
  })
  return citas
}

function main() {
  const args = process.argv.slice(2)
  const libros = args.filter(a => !a.startsWith('-'))
  const soloResumen = args.includes('--resumen')
  const aEscanear = libros.length > 0 ? libros : NT_BOOKS

  for (const libro of aEscanear) {
    if (!NT_BOOKS.includes(libro)) {
      console.error(`Libro desconocido: ${libro}. Válidos: ${NT_BOOKS.join(', ')}`)
      process.exit(1)
    }
  }

  const declarados = idsDeclarados()
  if (!declarados) {
    console.error('No se encontró libros/biblio.gbfxml')
    process.exit(1)
  }

  let librosConProblemas = 0
  let totalCitas = 0
  const faltantesGlobal = new Map()

  for (const libro of aEscanear) {
    const citas = citasDeLibro(libro)
    if (citas === null) {
      console.log(`${libro}: archivo no encontrado`)
      continue
    }
    totalCitas += citas.length
    const faltantes = citas.filter(c => !declarados.has(c.id))
    if (faltantes.length === 0) continue
    librosConProblemas++
    if (!soloResumen) {
      console.log(`\n📖 ${libro}:`)
    }
    for (const c of faltantes) {
      if (!soloResumen) {
        console.log(`  L${c.linea}: <citebib id="${c.id}"/> sin <bib id="${c.id}">`)
      }
      faltantesGlobal.set(c.id, (faltantesGlobal.get(c.id) || 0) + 1)
    }
  }

  console.log()
  console.log('='.repeat(70))
  console.log(`Citas revisadas: ${totalCitas}`)
  if (faltantesGlobal.size === 0) {
    console.log('✅ Todas las citas tienen entrada en biblio.gbfxml.')
  } else {
    const detalle = [...faltantesGlobal.entries()]
      .map(([id, n]) => `${id} (${n})`).join(', ')
    console.log(`⚠ Sin entrada en biblio.gbfxml: ${detalle}`)
    console.log(`Libros afectados: ${librosConProblemas}`)
  }
  console.log('='.repeat(70))

  if (faltantesGlobal.size > 0) process.exitCode = 1
}

main()
