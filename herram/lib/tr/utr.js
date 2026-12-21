import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const UTR_DIR = path.join(__dirname, '..', '..', '..', 'ref', 'tr_parsed')

export function tokenizarUtr(texto) {
  const segmentos = texto.split('|').map((s) => s.trim())
  const base = segmentos.filter((_, i) => i === 0 || i % 2 === 1).join(' ')
  const tokens = []
  const re = /\[?([^\s{}|[\]]+)\s+(\d+)(?:\s+(\d+))?\s+\{([A-Za-z0-9-]+)\}\]?/g
  let m
  while ((m = re.exec(base))) tokens.push({ form: m[1], strong: m[2], morph: m[4] })
  return tokens
}

export function leerUtr(libro) {
  const archivo = path.join(UTR_DIR, `${libro}.UTR`)
  if (!fs.existsSync(archivo)) return null
  const lineas = fs.readFileSync(archivo, 'utf-8').replace(/\r/g, '').split('\n')
  const porVerso = new Map()
  let actual = null
  let partes = []
  const cerrar = () => {
    if (!actual) return
    const tokens = tokenizarUtr(partes.join(' '))
    const mapa = new Map()
    tokens.forEach((t, i) => mapa.set(`G${t.strong}-${i + 1}`, t))
    porVerso.set(actual, mapa)
  }
  for (const linea of lineas) {
    const m = linea.match(/^\s*(\d+):(\d+)\s*(.*)$/)
    if (m) {
      cerrar()
      actual = `${parseInt(m[1], 10)}:${parseInt(m[2], 10)}`
      partes = [m[3] || '']
    } else if (actual && linea.trim()) {
      partes.push(linea.trim())
    }
  }
  cerrar()
  return porVerso
}
