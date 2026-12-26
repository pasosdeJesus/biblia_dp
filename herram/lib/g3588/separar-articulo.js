import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisChapter } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'
import { getMorphException } from '../exceptions.js'
import { hijos, texto, esWi, es3588, vacio, valorPos } from '../gbfxml.js'
import { analizaMorf, permiteArticulo, iniciaRelativo, ARTICULO_INICIAL } from '../reglas-articulo.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = process.env.VERIFICA_LIBROS || path.join(__dirname, '..', '..', '..', 'libros')

const NT_BOOKS = [
  'mateo', 'marcos', 'lucas', 'juan', 'hechos', 'romanos',
  'corintios1', 'corintios2', 'galatas', 'efesios', 'filipenses',
  'colosenses', 'tesalonicenses1', 'tesalonicenses2', 'timoteo1',
  'timoteo2', 'tito', 'filemon', 'hebreos', 'santiago', 'pedro1',
  'pedro2', 'juan1', 'juan2', 'juan3', 'judas', 'apocalipsis'
]

const EXCLUSIONES = new Set([
  'mateo|5:37|10',
  'mateo|15:12|13',
  'marcos|7:20|4',
  'lucas|6:41|16',
  'lucas|12:57|8',
  'lucas|12:48|1',
  'hechos|7:27|4',
  'hechos|8:12|7',
])

function textoEspanol(sv) {
  const bloques = []
  const recorre = (n) => {
    for (const c of hijos(n)) {
      if (c.nodeType !== 1 || c.tagName === 'rf') continue
      const lang = c.getAttribute('xml:lang')
      if ((c.tagName === 't' || c.tagName === 'rb') && lang === 'es') {
        bloques.push(textoBloque(c))
        continue
      }
      recorre(c)
    }
  }
  recorre(sv)
  return bloques.join(' ').replace(/\s+/g, ' ').trim()
}

function textoBloque(n) {
  let s = ''
  for (const c of hijos(n)) {
    if (c.nodeType === 3) s += c.nodeValue
    else if (c.nodeType === 1 && c.tagName !== 'rf' && c.tagName !== 'fr') s += textoBloque(c)
  }
  return s
}

function firma(sv) {
  const wis = sv.getElementsByTagName('wi')
  const arr = []
  for (let i = 0; i < wis.length; i++) {
    const t = wis[i].getAttribute('type') || ''
    if (t === 'HN' || t === 'HC') continue
    const v = wis[i].getAttribute('value') || ''
    const m = v.match(/^[A-Z]*(\d+),(\d+),?/)
    if (m) arr.push(`${m[1]},${m[2]}`)
  }
  return arr.sort().join(';')
}

function morfCap(libro, cap, cache) {
  const key = `${libro}-${cap}`
  if (!cache.has(key)) {
    const info = BOOK_MAP[libro]
    const osis = KJV2003_PATH_TEMPLATE
      .replace('{book_kjv2003}', info.kjv2003)
      .replace('{chapter_padded}', String(cap).padStart(2, '0'))
    cache.set(key, extractMorphFromOsisChapter(path.join(__dirname, '..', '..', '..', osis)))
  }
  return cache.get(key)
}

function morfConExcepcion(libro, cap, ver, clave, morph) {
  const ex = getMorphException(libro, cap, ver, clave)
  return ex && ex.kjv2003 === morph ? ex.tr : morph
}

function elegirDueno(ma, mv, artPos) {
  const ca = analizaMorf(ma)
  const ap = parseInt(artPos.replace(/[a-z]/g, ''), 10)
  const cand = []
  for (const [k, v] of mv) {
    const mm = k.match(/^G(\d+)-(\d+)([a-z]?)$/)
    if (!mm || mm[1] === '3588') continue
    if (!permiteArticulo(ca, analizaMorf(v.morph))) continue
    cand.push({ strong: mm[1], pos: mm[2] + mm[3], posNum: parseInt(mm[2], 10), morph: v.morph })
  }
  const fwd = cand.filter(x => x.posNum > ap).sort((a, b) => a.posNum - b.posNum)
  if (fwd.length) return { ...fwd[0], direccion: 'adelante', dist: fwd[0].posNum - ap }
  const bwd = cand.filter(x => x.posNum < ap).sort((a, b) => b.posNum - a.posNum)
  if (bwd.length) return { ...bwd[0], direccion: 'atras', dist: ap - bwd[0].posNum }
  return null
}

function escaparRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function procesarLibro(libro, aplicar) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!info || !fs.existsSync(archivo)) return null
  const original = fs.readFileSync(archivo, 'utf8')
  const docOld = new DOMParser().parseFromString(original, 'application/xml')
  if (docOld.getElementsByTagName('parsererror').length) return { libro, error: 'XML inválido' }
  const lines = original.split('\n')
  const cacheMorph = new Map()
  const ops = []
  const excluidos = []
  const omitidos = []

  let svId = null
  let svStart = -1
  const svRanges = []
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/<sv id="([^"]+)">/)
    if (m) { svId = m[1]; svStart = i; continue }
    if (svId && lines[i].includes('</sv>')) {
      svRanges.push({ id: svId, ini: svStart, fin: i })
      svId = null
    }
  }

  const svs = docOld.getElementsByTagName('sv')
  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    const mm = id.match(/^[^-]+-(\d+)-(\d+)$/)
    if (!mm) continue
    const cap = +mm[1]
    const ver = +mm[2]
    const mvRaw = morfCap(libro, cap, cacheMorph).get(ver)
    if (!mvRaw) continue
    const mv = new Map()
    for (const [k, v] of mvRaw) {
      mv.set(k, { ...v, morph: morfConExcepcion(libro, cap, ver, k, v.morph) })
    }
    const wis = sv.getElementsByTagName('wi')
    const wiPorValor = new Map()
    for (let q = 0; q < wis.length; q++) {
      const vv = wis[q].getAttribute('value') || ''
      if (vv && !wiPorValor.has(vv)) wiPorValor.set(vv, wis[q])
    }
    for (let k = 0; k < wis.length; k++) {
      const w = wis[k]
      if (!esWi(w) || !es3588(w) || !vacio(w)) continue
      const padre = w.parentNode
      if (!padre || padre.nodeType !== 1 || padre.tagName !== 'wi' || es3588(padre)) continue
      const textoPadre = texto(padre)
      if (iniciaRelativo(textoPadre)) continue
      const s = valorPos(w.getAttribute('value'))
      const o = valorPos(padre.getAttribute('value'))
      if (!s || !o) continue
      const ma = mv.get(`G3588-${s.pos}`)
      const mo = mv.get(`G${o.strong}-${o.pos}`)
      if (!ma || !mo) continue
      if (permiteArticulo(analizaMorf(ma.morph), analizaMorf(mo.morph))) continue
      const ref = `${cap}:${ver}`
      const clave = `${libro}|${ref}|${s.pos}`
      if (EXCLUSIONES.has(clave)) { excluidos.push(clave); continue }
      const dueno = elegirDueno(ma.morph, mv, s.pos)
      if (!dueno) continue
      const target = wiPorValor.get(`${dueno.strong},${dueno.pos},`)
      if (!target) continue
      const targetTexto = texto(target).replace(/\s+/g, ' ').trim()
      if (iniciaRelativo(targetTexto)) continue
      if (!ARTICULO_INICIAL.test(targetTexto)) continue
      const hijosElem = hijos(target).filter(c => c.nodeType === 1)
      if (hijosElem.length) { omitidos.push({ ref, artPos: s.pos, motivo: 'destino con hijos' }); continue }
      ops.push({
        svId: id,
        ref,
        artVal: `3588,${s.pos},`,
        ownerVal: `${dueno.strong},${dueno.pos},`,
      })
    }
  }

  const porSv = new Map()
  for (const op of ops) {
    if (!porSv.has(op.svId)) porSv.set(op.svId, [])
    porSv.get(op.svId).push(op)
  }
  const aplicados = []
  const bloquesNuevos = new Map()
  for (const r of svRanges) {
    const lista = porSv.get(r.id)
    if (!lista) continue
    let bloque = lines.slice(r.ini, r.fin + 1).join('\n')
    for (const op of lista) {
      const artTag = `<wi type="G" value="${op.artVal}"/>`
      if (bloque.split(artTag).length - 1 !== 1) {
        omitidos.push({ ...op, motivo: 'tag 3588 no único' })
        continue
      }
      const tags = bloque.match(/<wi\b[^>]*>/g) || []
      const cands = tags.filter(t => new RegExp(`\\bvalue="${escaparRegex(op.ownerVal)}"`).test(t))
      if (cands.length !== 1) {
        omitidos.push({ ...op, motivo: `tag dueño ${cands.length}` })
        continue
      }
      const ownerOpen = cands[0]
      const elemRe = new RegExp(`${escaparRegex(ownerOpen)}([\\s\\S]*?)</wi>`)
      const mElem = bloque.match(elemRe)
      if (!mElem) { omitidos.push({ ...op, motivo: 'elemento dueño no encontrado' }); continue }
      const contenidoRaw = mElem[1]
      const mArt = contenidoRaw.match(/^(\s*)(los|las|el|la|lo)\b(\s+)([\s\S]*?)(\s*)$/i)
      if (!mArt || (mArt[1] !== '' && mArt[1].trim() !== '')) {
        omitidos.push({ ...op, motivo: 'texto destino no separable' })
        continue
      }
      const articulo = mArt[2]
      const resto = mArt[4]
      const cola = mArt[5]
      if (!resto.trim()) { omitidos.push({ ...op, motivo: 'resto vacío' }); continue }
      const elemNuevo = `<wi type="G" value="${op.artVal}">${articulo}</wi>\n${ownerOpen}${resto}${cola}</wi>`
      if (bloque.split(mElem[0]).length - 1 !== 1) {
        omitidos.push({ ...op, motivo: 'elemento destino no único' })
        continue
      }
      bloque = bloque.replace(artTag, '')
      bloque = bloque.replace(mElem[0], elemNuevo)
      aplicados.push(op)
    }
    bloquesNuevos.set(r.id, bloque)
  }
  const salida = []
  let cursor = 0
  for (const r of svRanges) {
    salida.push(...lines.slice(cursor, r.ini))
    const b = bloquesNuevos.get(r.id)
    salida.push(...(b !== undefined ? b.split('\n') : lines.slice(r.ini, r.fin + 1)))
    cursor = r.fin + 1
  }
  salida.push(...lines.slice(cursor))

  const contenido = salida.join('\n')
  const docNew = new DOMParser().parseFromString(contenido, 'application/xml')
  if (docNew.getElementsByTagName('parsererror').length) return { libro, error: 'XML inválido tras separar' }
  const svA = docOld.getElementsByTagName('sv')
  const svB = docNew.getElementsByTagName('sv')
  if (svA.length !== svB.length) return { libro, error: 'cambia nº de sv' }
  let textoCambia = 0
  let firmaCambia = 0
  let wiCambia = 0
  for (let i = 0; i < svA.length; i++) {
    if (textoEspanol(svA[i]) !== textoEspanol(svB[i])) textoCambia++
    if (firma(svA[i]) !== firma(svB[i])) firmaCambia++
    if (svA[i].getElementsByTagName('wi').length !== svB[i].getElementsByTagName('wi').length) wiCambia++
  }
  if (textoCambia || firmaCambia || wiCambia) {
    return { libro, error: `verificación fallida: texto=${textoCambia}, firma=${firmaCambia}, wi=${wiCambia}` }
  }
  if (aplicar && aplicados.length) fs.writeFileSync(archivo, contenido)
  return { libro, aplicados: aplicados.length, excluidos: excluidos.length, omitidos: omitidos.length, detalleOmitidos: omitidos }
}

function main(args) {
  const aplicar = args.includes('--apply')
  const verbose = args.includes('--verbose')
  const libros = args.filter(a => !a.startsWith('-'))
  const objetivo = libros.length ? libros : NT_BOOKS
  let total = 0
  let totalExcl = 0
  let totalOmit = 0
  for (const libro of objetivo) {
    const r = procesarLibro(libro, aplicar)
    if (!r) { console.error(`Libro desconocido o sin archivo: ${libro}`); continue }
    if (r.error) { console.error(`✗ ${r.libro}: ${r.error}`); continue }
    total += r.aplicados
    totalExcl += r.excluidos
    totalOmit += r.omitidos
    if (r.aplicados || r.excluidos || r.omitidos || verbose) {
      console.log(`${libro}: separados=${r.aplicados} excluidos=${r.excluidos} omitidos=${r.omitidos}`)
    }
    if (verbose) for (const o of r.detalleOmitidos || []) console.log(`  omitido ${o.ref}: ${o.motivo}`)
  }
  console.log(`Total: separados=${total} excluidos=${totalExcl} omitidos=${totalOmit}`)
  if (!aplicar) console.log('(simulación; añade --apply para escribir)')
  else console.log('Aplicado')
}

export function run(args = []) { return main(args) }
