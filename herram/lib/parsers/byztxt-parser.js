// -*- coding: utf-8 -*-
// Lector de las ediciones griegas de ref/www.byztxt.com para la revisión:
//
//   *.STV          Byzantine Textform (Robinson-Pierpont)
//   ST-SCR/*.SS2   Scrivener 1894 (el TR que refleja el KJV)
//   *.W27          Westcott-Hort / NA27, con variantes entre «| ... |»
//
// Los tres ficheros comparten formato: un encabezado de versículo
// «     C:V texto» y líneas de continuación indentadas. Están en
// transliteración ASCII (h=η, w=ω, y=θ, c=χ, f=φ, x=ξ, q=ψ).
//
// Notación de variantes (Scrivener y W27): «| lectura | variante |» o
// «| | [lectura] |». El texto seguido (fuera de barras) es la lectura base;
// lo que va entre barras se devuelve aparte como variante, para que el
// reporte pueda mostrarlo sin confundirlo con el texto corriente.

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')
const BYZ = path.join(BASE, 'ref', 'www.byztxt.com')

// Código de fichero por libro del proyecto (los que están disponibles hoy).
const CODIGO = {
  mateo: 'MT', marcos: 'MR', lucas: 'LU', juan: 'JOH', hechos: 'AC',
  romanos: 'RO', corintios1: '1CO', corintios2: '2CO', galatas: 'GA',
  efesios: 'EPH', filipenses: 'PHP', colosenses: 'COL',
  tesalonicenses1: '1TH', tesalonicenses2: '2TH', timoteo1: '1TI',
  timoteo2: '2TI', tito: 'TIT', filemon: 'PHM', hebreos: 'HEB',
  santiago: 'JAS', pedro1: '1PE', pedro2: '2PE', juan1: '1JO',
  juan2: '2JO', juan3: '3JO', judas: 'JUDE', apocalipsis: 'RE'
}

export function booksAvailable() {
  return Object.keys(CODIGO).filter((b) => fs.existsSync(ruta(b, 'STV')))
}

function ruta(libro, edicion) {
  const cod = CODIGO[libro]
  if (!cod) return null
  if (edicion === 'SCR') return path.join(BYZ, 'ST-SCR', `${cod}.SS2`)
  return path.join(BYZ, `${cod}.${edicion}`)
}

// Separa «base | lectura | variante |» en texto y alternativas.
//
// Convención de las ediciones de byztxt: el primer segmento (índice 0) es
// texto común; a partir de ahí se alternan la lectura de esa edición y una
// alternativa. Cuando el segmento aparece vacío («| |») es porque la edición
// omite lo que la alternativa dice; cuando va entre corchetes («[hmwn]») es
// una lectura dudosa de esa edición.
function separarVariantes(frase) {
  const partes = frase.split('|')
  if (partes.length === 1) return { texto: frase.replace(/\s+/g, ' ').trim(), variantes: [] }
  const limpiar = (x) => x.replace(/\s+/g, ' ').trim()
  let texto = limpiar(partes[0])
  const variantes = []
  for (let i = 1; i < partes.length; i++) {
    const p = limpiar(partes[i])
    // Las posiciones impares son la lectura de la edición; las pares, la
    // alternativa de otra edición. Un segmento impar no vacío continúa el
    // texto; uno vacío significa que esa edición no trae esas palabras.
    if (i % 2 === 1) {
      if (p) texto += (texto ? ' ' : '') + p.replace(/^\[|\]$/g, '')
      const siguiente = limpiar(partes[i + 1] || '')
      if (siguiente) variantes.push(siguiente.replace(/^\[|\]$/g, ''))
    }
  }
  return { texto: texto.trim(), variantes }
}

/**
 * Devuelve { <versículo>: { texto, variantes } } del capítulo pedido.
 * Devuelve null si la edición no tiene ese libro.
 */
export function leerEdicion(libro, cap, edicion) {
  const f = ruta(libro, edicion)
  if (!f || !fs.existsSync(f)) return null
  const lineas = fs.readFileSync(f, 'utf-8').replace(/\r/g, '').split('\n')
  const salida = {}
  let verso = null
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s+(.*)$/)
    if (m) {
      const c = parseInt(m[1], 10)
      if (c !== cap) { verso = null; continue }
      verso = parseInt(m[2], 10)
      salida[verso] = { partes: [m[3]] }
      continue
    }
    if (verso !== null && linea.trim()) salida[verso].partes.push(linea.trim())
  }
  // El formato alterna lecturas con barras: «base | a | b |» significa que
  // «a» es la lectura de esta edición y «b» una alternativa (o al revés),
  // y «| | [x] |» marca el segmento vacío como el omitido. Se unen los
  // segmentos en la posición que corresponde a la edición para no partir
  // el texto base por la mitad.
  const res = {}
  for (const v of Object.keys(salida)) res[v] = separarVariantes(salida[v].partes.join(' '))
  return res
}

/** Extrae STV, Scrivener 1894 y W27 de un capítulo. */
export function leerEdicionesGriegas(libro, cap) {
  return {
    stv: leerEdicion(libro, cap, 'STV'),
    scr: leerEdicion(libro, cap, 'SCR'),
    w27: leerEdicion(libro, cap, 'W27')
  }
}
