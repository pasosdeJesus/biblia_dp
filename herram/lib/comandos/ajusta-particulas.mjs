#!/usr/bin/env node
// -*- coding: utf-8 -*-
// Mueve al <wi> la palabra española que realiza una palabra griega y que hoy
// queda suelta entre etiquetas. Solo dos reglas, las que no dependen de
// interpretación (REQ/10 §9 y revisión de 2 Pedro 3:13-14):
//
//   1. Relativo español («que», «quien», «cual»…) adyacente a un <wi> cuyo
//      Strong es relativo (R-*) según la morfología del KJV2003.
//   2. Palabra suelta al inicio del bloque adyacente a un <wi> cuyo Strong es
//      artículo (T-*) o relativo (R-*).
//
// No toca nada más: los añadidos reales del español («hay», «Su» cuando el
// griego no lo pide, etc.) se quedan fuera y se revisan a mano.
//
// Uso:
//   node herram/g3588.mjs particulas LIBRO [--apply] [--verbose]
//   node herram/g3588.mjs particulas --todos

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisVerse } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = path.join(__dirname, '..', '..', '..', 'libros')

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

const RELATIVOS = /^(que|quien|quienes|cual|cuales)$/i

function childNodesArr(el) {
  const a = []
  for (let i = 0; i < el.childNodes.length; i++) a.push(el.childNodes[i])
  return a
}

// ¿La palabra suelta es solo un relativo? (sin comas, comillas ni puntos)
function esRelativoSuelto(txt) {
  return RELATIVOS.test(txt)
}

function posYNm(valor) {
  const m = (valor || '').match(/^[A-Z]*(\d+),(\d+),/)
  return m ? { strong: m[1], pos: m[2] } : null
}

// Procesa una línea de texto: devuelve la línea con los movimientos aplicados.
// Trabaja sobre el texto crudo entre etiquetas para no reescribir el archivo.
function ajustarLibro(libro, aplicar, verbose) {
  const info = BOOK_MAP[libro]
  if (!info) {
    console.error(`Libro desconocido: ${libro}`)
    return 0
  }
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) {
    console.error(`No existe ${archivo}`)
    return 0
  }
  const original = fs.readFileSync(archivo, 'utf-8')
  let cambios = 0

  // Patrón 1: <wi ...>texto</wi> que|quien|cual (relativo suelto después)
  //           <wi ...>texto</wi> que  ->  <wi ...>texto que</wi>
  // Solo si el Strong del <wi> es relativo.
  const cambiosTexto = []
  const lineas = original.split('\n')
  const svs = [...original.matchAll(/<sv id="([^"]+)">([\s\S]*?)<\/sv>/g)]

  for (const m of svs) {
    const id = m[1]
    const mm = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!mm) continue
    const cap = +mm[1], ver = +mm[2]
    const cuerpo = m[2]

    // Solo versículos con palabras sueltas candidatas
    const candidatos = cuerpo.match(/(?:<\/wi>|^)\s*(que|quien|quienes|cual|cuales)\b/gi) ||
                       cuerpo.match(/\b(que|quien|quienes|cual|cuales)\s*(?=<wi)/gi)
    if (!candidatos) continue

    // Morfología de los Strong del versículo
    const strongs = [...cuerpo.matchAll(/<wi type="G" value="(\d+),(\d+),/g)]
      .map(x => `${x[1]}-${x[2]}`)
    if (strongs.length === 0) continue
    const osis = KJV2003_PATH_TEMPLATE
      .replace('{book_kjv2003}', info.kjv2003)
      .replace('{chapter_padded}', String(cap).padStart(2, '0'))
    const morphMap = extractMorphFromOsisVerse(
      path.join(__dirname, '..', '..', '..', osis), ver, new Set(strongs.map(s => `G${s}`)))

    let nuevo = cuerpo

    // Regla 1: relativo suelto justo después de </wi>
    nuevo = nuevo.replace(
      /(<wi type="G" value="(\d+),(\d+),"[^>]*>)([^<]*)<\/wi>(\s*)(que|quien|quienes|cual|cuales)(?=[\s,.;:¿?¡!»]|\s*<)/gi,
      (todo, apertura, strong, pos, texto, espacio, rel) => {
        const morph = morphMap.get(`G${strong}-${pos}`)
        if (!morph || !/^R-/.test(morph.morph)) return todo
        if (/[.,;:]$/.test(texto.trim())) return todo
        cambiosTexto.push({ libro, cap, ver, strong, pos, rel, morf: morph.morph, dir: 'después', texto })
        return `${apertura}${texto} ${rel.toLowerCase()}</wi>${espacio}`
      })

    if (nuevo !== cuerpo) {
      const inicio = m.index + m[0].indexOf(cuerpo)
      cambiosTexto.push({ reemplazo: { inicio, fin: inicio + cuerpo.length, nuevo } })
    }
  }

  const reemplazos = cambiosTexto.filter(x => x.reemplazo).map(x => x.reemplazo)
  const detalle = cambiosTexto.filter(x => !x.reemplazo)
  cambios = detalle.length

  let salida = original
  for (const r of reemplazos.sort((a, b) => b.inicio - a.inicio)) {
    salida = salida.slice(0, r.inicio) + r.nuevo + salida.slice(r.fin)
  }

  if (verbose) {
    for (const d of detalle) {
      console.log(`  ${d.libro} ${d.cap}:${d.ver} G${d.strong},${d.pos} ${d.morf} «${d.texto}» + «${d.rel}» (${d.dir})`)
    }
  }

  // Verificación: mismo texto español y mismos Strong
  const textoPlano = t => [...t.matchAll(/<(t|rb) xml:lang="es">([\s\S]*?)<\/\1>/g)]
    .map(x => x[2].replace(/<rf>[\s\S]*?<\/rf>/g, ' ').replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ').trim()).join(' ')
  const strongsDe = t => [...t.matchAll(/value="([A-Z]*\d+,\d+,)"/g)].map(x => x[1]).sort().join(' ')

  if (textoPlano(original) !== textoPlano(salida)) {
    console.log(`${libro}: ERROR el texto español cambió; no se escribe`)
    return 0
  }
  if (strongsDe(original) !== strongsDe(salida)) {
    console.log(`${libro}: ERROR cambió el conjunto de Strong; no se escribe`)
    return 0
  }
  const doc = new DOMParser().parseFromString(salida, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    console.log(`${libro}: ERROR XML inválido en el resultado; no se escribe`)
    return 0
  }

  console.log(`${libro}: ${cambios} movimiento(s)${aplicar ? '' : ' (simulación)'}`)
  if (aplicar && cambios > 0) {
    fs.writeFileSync(archivo, salida)
    console.log(`${libro}: escrito`)
  }
  return cambios
}

function main() {
  const args = process.argv.slice(2)
  const aplicar = args.includes('--apply')
  const verbose = args.includes('--verbose')
  const todos = args.includes('--todos')
  const libros = args.filter(a => !a.startsWith('-'))

  if (todos) {
    let total = 0
    for (const libro of NT_BOOKS) total += ajustarLibro(libro, aplicar, verbose)
    console.log(`\nTotal: ${total} movimiento(s)${aplicar ? '' : ' (simulación)'}`)
    return
  }

  if (libros.length === 0) {
    console.error('Uso: node herram/g3588.mjs particulas LIBRO [--apply] [--verbose] | --todos [--apply]')
    process.exit(1)
  }
  for (const libro of libros) ajustarLibro(libro, aplicar, verbose)
}

main()
