// -*- coding: utf-8 -*-
// Mide cuánto se desvía la numeración de posiciones de SpaTDP respecto a cada
// edición griega disponible, para decidir cuál conviene como referencia.
//
// Ediciones comparadas:
//   STV  ref/www.byztxt.com/*.STV        Stephanus 1550
//   SCR  ref/www.byztxt.com/ST-SCR/*.SS2 Scrivener 1894
//   UTR  ref/tr_parsed/*.UTR             Robinson (lectura base, sin barras)
//
// Métrica por versículo: posiciones repetidas + fuera de rango + sin Strong,
// igual que herram/compara-tr.mjs numeracion.
//
// Uso: node herram/compara-tr.mjs ediciones

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')
const BYZ = path.join(BASE, 'ref', 'www.byztxt.com')
const UTR = path.join(BASE, 'ref', 'tr_parsed')

const CODIGO = {
  mateo: 'MT', marcos: 'MR', lucas: 'LU', juan: 'JOH', hechos: 'AC',
  romanos: 'RO', corintios1: '1CO', corintios2: '2CO', galatas: 'GA',
  efesios: 'EPH', filipenses: 'PHP', colosenses: 'COL',
  tesalonicenses1: '1TH', tesalonicenses2: '2TH', timoteo1: '1TI',
  timoteo2: '2TI', tito: 'TIT', filemon: 'PHM', hebreos: 'HEB',
  santiago: 'JAS', pedro1: '1PE', pedro2: '2PE', juan1: '1JO',
  juan2: '2JO', juan3: '3JO', judas: 'JUDE', apocalipsis: 'RE'
}

// Palabras por versículo de cada edición (solo la lectura base).
function palabrasPorVersiculo(archivo, esUtr) {
  if (!archivo || !fs.existsSync(archivo)) return null
  const lineas = fs.readFileSync(archivo, 'utf-8').replace(/\r/g, '').split('\n')
  const res = new Map()
  let clave = null
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s+(.*)$/)
    if (m) { clave = `${m[1]}:${m[2]}`; res.set(clave, [m[3]]); continue }
    if (clave && linea.trim()) res.get(clave).push(linea.trim())
  }
  const out = new Map()
  for (const [k, partes] of res) {
    let texto = partes.join(' ')
    if (esUtr) texto = texto.replace(/\{[^}]*\}/g, ' ')
    // Fuera de barras está la lectura base de la edición.
    texto = texto.split('|')[0]
    const palabras = esUtr
      ? texto.split(/\s+/).filter((w) => /^\d+$/.test(w) && w.length > 2)
      : texto.split(/\s+/).filter((w) => /[a-z]/i.test(w))
    out.set(k, palabras)
  }
  return out
}

function leerSpatdp() {
  const res = new Map()
  for (const libro of Object.keys(CODIGO)) {
    const f = path.join(BASE, 'libros', `${libro}.gbfxml`)
    if (!fs.existsSync(f)) continue
    const doc = new DOMParser().parseFromString(fs.readFileSync(f, 'utf-8'), 'application/xml')
    const svs = doc.getElementsByTagName('sv')
    for (let i = 0; i < svs.length; i++) {
      const id = (svs[i].getAttribute('id') || '').match(/^.*-(\d+)-(\d+)$/)
      if (!id) continue
      const items = []
      const wis = svs[i].getElementsByTagName('wi')
      for (let j = 0; j < wis.length; j++) {
        const v = wis[j].getAttribute('value') || ''
        const m = v.match(/^([A-Za-z]*)(\d+),(\d+)(?:n)?,?/)
        if (m) items.push({ strong: `${m[1]}${m[2]}`, pos: parseInt(m[3], 10) })
      }
      if (items.length === 0) continue
      res.set(`${libro}|${parseInt(id[1], 10)}:${parseInt(id[2], 10)}`, items)
    }
  }
  return res
}

function evaluar(spa, edicion) {
  let versos = 0
  let repetidas = 0
  let fuera = 0
  let faltan = 0
  let versosConProblema = 0
  for (const [clave, items] of spa) {
    const [libro, ref] = clave.split('|')
    const cod = CODIGO[libro]
    const mapa = edicion(cod)
    if (!mapa) continue
    const palabras = mapa.get(ref)
    if (!palabras || palabras.length === 0) continue
    versos++
    const pos = new Map()
    for (const it of items) {
      if (!pos.has(it.pos)) pos.set(it.pos, new Set())
      pos.get(it.pos).add(it.strong)
    }
    const rep = [...pos.values()].filter((s) => s.size > 1).length
    const fura = [...pos.keys()].filter((p) => p > palabras.length).length
    let fal = 0
    for (let p = 1; p <= palabras.length; p++) if (!pos.has(p)) fal++
    if (rep || fura || fal) versosConProblema++
    repetidas += rep
    fuera += fura
    faltan += fal
  }
  return { versos, versosConProblema, repetidas, fuera, faltan }
}

function main(args) {
  const spa = leerSpatdp()
  const cache = {}
  const cargar = (tipo) => (cod) => {
    if (!cod) return null
    const k = tipo + cod
    if (cache[k] !== undefined) return cache[k]
    let archivo = null
    if (tipo === 'STV') archivo = path.join(BYZ, `${cod}.STV`)
    if (tipo === 'SCR') archivo = path.join(BYZ, 'ST-SCR', `${cod}.SS2`)
    if (tipo === 'UTR') archivo = path.join(UTR, `${Object.keys(CODIGO).find((l) => CODIGO[l] === cod)}.UTR`)
    cache[k] = palabrasPorVersiculo(archivo, tipo === 'UTR')
    return cache[k]
  }

  console.log('='.repeat(72))
  console.log('  DIVERGENCIA DE NUMERACIÓN SpaTDP vs EDICIONES DEL TR')
  console.log('='.repeat(72))
  for (const tipo of ['STV', 'SCR', 'UTR']) {
    const r = evaluar(spa, cargar(tipo))
    console.log(`\n${tipo}:`)
    console.log(`  versículos evaluados:      ${r.versos}`)
    console.log(`  versículos con problema:   ${r.versosConProblema}`)
    console.log(`  posiciones repetidas:      ${r.repetidas}`)
    console.log(`  posiciones fuera de rango: ${r.fuera}`)
    console.log(`  posiciones sin Strong:     ${r.faltan}`)
  }
  console.log()
  console.log('='.repeat(72))
}

export function run(args = []) { return main(args) }