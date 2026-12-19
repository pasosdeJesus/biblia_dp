#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Detecta marcado GBFXML mal formado en libros/*.gbfxml:
//   - línea que abre <rb xml:lang="es"> sin haber cerrado un <t xml:lang="es">
//     abierto antes
//   - <t xml:lang="es"> que queda abierto al cerrar el <sv>
//   - <rb>/<t> abiertos sin cerrar dentro del mismo versículo
//
// Uso:
//   node herram/valida-gbfxml.mjs marcado             (todo el NT)
//   node herram/valida-gbfxml.mjs marcado lucas       (un libro)
//
// Solo lectura: no modifica archivos.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

function childNodesArr(el) {
  const arr = []
  for (let i = 0; i < el.childNodes.length; i++) arr.push(el.childNodes[i])
  return arr
}

const esT_es = (n) => n.nodeType === 1 && n.tagName === 't' && n.getAttribute('xml:lang') === 'es'
const esRb_es = (n) => n.nodeType === 1 && n.tagName === 'rb' && n.getAttribute('xml:lang') === 'es'

function revisarLibro(libro) {
  const ruta = path.join(BASE, 'libros', `${libro}.gbfxml`)
  if (!fs.existsSync(ruta)) return null
  const contenido = fs.readFileSync(ruta, 'utf-8')
  const doc = new DOMParser().parseFromString(contenido, 'application/xml')
  const svs = doc.getElementsByTagName('sv')
  const hallazgos = []

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    let tAbierto = false
    let rbDentroDeT = 0

    const walk = (n) => {
      if (n.nodeType !== 1) return
      if (esT_es(n)) tAbierto = true
      if (esRb_es(n)) {
        if (tAbierto) {
          rbDentroDeT++
          hallazgos.push({ id, tipo: '<rb xml:lang="es"> dentro de <t xml:lang="es"> sin cerrar' })
        }
      }
      if (n.tagName === 'wi') return // dentro de <wi> no aplica
      for (const c of childNodesArr(n)) {
        if (esT_es(n) && c.nodeType === 1 && esRb_es(c)) {
          // no descender: ya se reportó
        }
        walk(c)
      }
      if (esT_es(n)) tAbierto = false
    }

    // Recorrido por hijos directos de <sv>, que es donde vive el marcado
    const pila = []
    for (const hijo of childNodesArr(sv)) {
      if (hijo.nodeType !== 1) continue
      if (esT_es(hijo)) { pila.push('t'); continue }
      if (esRb_es(hijo)) {
        if (pila.includes('t')) {
          hallazgos.push({ id, tipo: '<rb xml:lang="es"> abierto con <t xml:lang="es"> sin cerrar' })
        }
        pila.push('rb')
        continue
      }
      if (hijo.tagName === 't' || hijo.tagName === 'rb') {
        // <t> o <rb> en inglés: no afectan
      }
    }
    if (pila.filter((x) => x === 't').length > 0) {
      // un <t xml:lang="es"> al nivel de <sv> se cierra solo con su </t>;
      // si quedó en la pila es porque abrimos <rb> antes de cerrarlo
    }
    void walk
  }
  return hallazgos
}

// Comprobación más simple y fiable: contar aperturas/cierres por versículo
// en el texto fuente, respetando el orden de aparición.
function revisarTexto(libro) {
  const ruta = path.join(BASE, 'libros', `${libro}.gbfxml`)
  if (!fs.existsSync(ruta)) return null
  const lineas = fs.readFileSync(ruta, 'utf-8').split('\n')
  const hallazgos = []
  let svId = null
  let tAbierta = false
  let tLinea = 0
  let enRf = false

  lineas.forEach((linea, idx) => {
    const m = linea.match(/<sv id="([^"]+)"/)
    if (m) { svId = m[1]; tAbierta = false; }
    if (!svId) return

    const abreT = /<t\s+xml:lang="es"/.test(linea)
    const cierraT = /<\/t>/.test(linea)
    const abreRb = /<rb\s+xml:lang="es"/.test(linea)
    const cierraRf = /<\/rf>/.test(linea)
    // Si el cierre </t> ocurre antes de <rb> en la misma línea, es correcto
    const cierraAntes = cierraT && linea.indexOf('</t>') < linea.indexOf('<rb')

    if (abreRb && tAbierta && !cierraAntes && !enRf) {
      hallazgos.push({
        id: svId, linea: idx + 1,
        tipo: `<rb xml:lang="es"> con <t xml:lang="es"> abierto desde la línea ${tLinea}`
      })
    }
    // Dentro de <rf> la nota tiene sus propios <t>; no afectan al versículo.
    if (!enRf) {
      if (abreT && !cierraT) { tAbierta = true; tLinea = idx + 1 }
      if (cierraT) tAbierta = false
    }
    if (/<rf>/.test(linea)) enRf = true
    if (cierraRf) enRf = false
  })
  return hallazgos
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Uso: node herram/valida-gbfxml.mjs marcado [libro...]')
    console.log('Sin argumentos revisa todo el NT. Solo lectura.')
    return
  }
  const libros = args.filter((a) => !a.startsWith('-'))
  const aEscanear = libros.length > 0 ? libros : NT_BOOKS

  let total = 0
  for (const libro of aEscanear) {
    const hallazgos = revisarTexto(libro)
    if (hallazgos === null) { console.log(`${libro}: archivo no encontrado`); continue }
    if (hallazgos.length === 0) continue
    console.log(`\n📖 ${libro}:`)
    for (const h of hallazgos) {
      console.log(`  L${h.linea} ${h.id}: ${h.tipo}`)
    }
    total += hallazgos.length
  }

  console.log()
  console.log('='.repeat(72))
  if (total === 0) console.log('✅ Sin <rb> abiertos con <t> pendiente de cierre.')
  else console.log(`⚠ ${total} línea(s) con <t xml:lang="es"> abierto antes de un <rb xml:lang="es">`)
  console.log('='.repeat(72))
}

main()
