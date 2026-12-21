import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { BOOK_MAP } from '../config.js'
import { extractMorphFromOsisChapter } from '../morphology.js'
import { getMorphException } from '../exceptions.js'
import { leerUtr } from './utr.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = path.join(__dirname, '..', '..', '..')
const OSIS_DIR = path.join(BASE, 'ref', 'sword_kjv', 'capitulos2003')

function capitulosOsis(info) {
  const prefijo = `${info.kjv2003}-`
  return fs.readdirSync(OSIS_DIR)
    .filter((f) => f.startsWith(prefijo) && f.endsWith('.osis.xml'))
    .map((f) => ({ archivo: f, cap: parseInt(f.slice(prefijo.length).replace(/\.osis\.xml$/, ''), 10) }))
    .filter((x) => Number.isInteger(x.cap))
    .sort((a, b) => a.cap - b.cap)
}

function revisarLibro(libro, verbose) {
  const info = BOOK_MAP[libro]
  if (!info || info.strongType !== 'G') return null
  const utr = leerUtr(libro)
  if (!utr) return null
  const diferencias = []
  const documentadas = []
  let comparados = 0
  for (const { archivo, cap } of capitulosOsis(info)) {
    const kjv = extractMorphFromOsisChapter(path.join(OSIS_DIR, archivo))
    for (const [ver, kmap] of kjv) {
      const umap = utr.get(`${cap}:${ver}`)
      if (!umap) continue
      for (const [clave, kv] of kmap) {
        const uv = umap.get(clave)
        if (!uv) continue
        comparados++
        if ((kv.morph || '') === (uv.morph || '')) continue
        const ex = getMorphException(libro, cap, ver, clave)
        const item = { libro, cap, ver, clave, kjv: kv.morph, tr: uv.morph, ex }
        if (ex && ex.kjv2003 === kv.morph && ex.tr === uv.morph) documentadas.push(item)
        else diferencias.push(item)
      }
    }
  }
  return { diferencias, documentadas, comparados }
}

function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Uso: node herram/compara-tr.mjs morfologia [LIBRO...] [--verbose]')
    console.log('Compara la morfología de KJV2003 (OSIS) con la del TR de Robinson (*.UTR).')
    console.log('Sale con código 1 si hay diferencias sin documentar en herram/data/excepciones.json.')
    return
  }
  const verbose = args.includes('--verbose')
  const libros = args.filter((a) => !a.startsWith('-'))
  const objetivo = libros.length ? libros : Object.keys(BOOK_MAP).filter((l) => BOOK_MAP[l].strongType === 'G')
  let totalDif = 0
  let totalDoc = 0
  let totalComp = 0
  for (const libro of objetivo) {
    const r = revisarLibro(libro, verbose)
    if (!r) continue
    totalComp += r.comparados
    totalDif += r.diferencias.length
    totalDoc += r.documentadas.length
    if (verbose) console.log(`${libro}: ${r.comparados} comparados, ${r.diferencias.length} sin documentar, ${r.documentadas.length} documentadas`)
    for (const d of r.diferencias) {
      console.log(`${d.libro} ${d.cap}:${d.ver} ${d.clave} KJV2003=${d.kjv || '(vacío)'} UTR=${d.tr || '(vacío)'}`)
    }
    for (const d of r.documentadas) {
      console.log(`${d.libro} ${d.cap}:${d.ver} ${d.clave} KJV2003=${d.kjv || '(vacío)'} UTR=${d.tr || '(vacío)'} [excepción documentada]`)
    }
  }
  console.log(`Total: ${totalComp} comparados, ${totalDif} diferencias sin documentar, ${totalDoc} documentadas.`)
  process.exitCode = totalDif ? 1 : 0
}

export function run(args = []) { return main(args) }