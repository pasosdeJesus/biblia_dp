import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisChapter } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'
import { getMorphException } from '../exceptions.js'
import { hijos, texto, esWi, es3588, vacio, valorPos } from '../gbfxml.js'
import { analizaMorf, permiteArticulo, iniciaRelativo, recortaRelativo, ARTICULO_INICIAL } from '../reglas-articulo.js'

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
  'mateo|15:26|1',
  'mateo|25:12|1',
  'marcos|6:24|10',
  'hechos|18:6|22',
  'romanos|8:5|1',
  'pedro1|3:10|1',
])

const EXCLUSIONES_RELATIVO = new Set([
  'mateo|18:30|1',
  'mateo|25:18|1',
  'hechos|2:41|1',
  'hechos|13:1|7',
])

const EXCLUSIONES_PREP = new Set([
  'juan|8:17|6',
  'hechos|19:7|3',
  'corintios1|15:10|11',
  'efesios|5:33|4',
])

const PREP_PREFIX = /^(\s*)(?:(?:(?:de|a|en|con|por|para|sin|desde|hasta|ante|bajo|sobre|entre|hacia|contra|según|segun|tras)\s+(?:el|la|los|las|lo)\b\s*(?:(?:que|quien|quienes|cual|cuales)\b\s*)?)|(?:(?:del|al)\b\s*(?:(?:que|quien|quienes|cual|cuales)\b\s*)?)|(?:(?:de|a|en|con|por|para|sin|desde|hasta|ante|bajo|sobre|entre|hacia|contra|según|segun|tras)\s+(?:(?:que|quien|quienes|cual|cuales)\b\s*)?)|(?:(?:de|a|en|con|por|para|sin|desde|hasta|ante|bajo|sobre|entre|hacia|contra|según|segun|tras)\s+))/i

function recortaPreposicion(raw) {
  const m = (raw || '').match(PREP_PREFIX)
  if (!m) return null
  const prefijo = m[0].trim()
  if (!prefijo) return null
  return { prefijo, resto: raw.slice(m[0].length) }
}

const PRONOMBRE_INICIAL = /^(él|ella|ellos|ellas|esto|eso|estos|esos|aquel|aquella|aquellos|aquellas|este|esta|estos|estas)\b/i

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

function procesarLibro(libro, aplicar, solo) {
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
    const gcPosiciones = new Set()
    for (let q = 0; q < wis.length; q++) {
      const vv = wis[q].getAttribute('value') || ''
      if (vv && !wiPorValor.has(vv)) wiPorValor.set(vv, wis[q])
      if ((wis[q].getAttribute('type') || '') === 'GC') {
        const gcVal = vv.match(/^(\d+[a-z]*)$/)
        if (gcVal) gcPosiciones.add(gcVal[1])
      }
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
      const ref = `${cap}:${ver}`
      const clave = `${libro}|${ref}|${s.pos}`
      if (EXCLUSIONES.has(clave)) { excluidos.push(clave); continue }
      const co = analizaMorf(mo.morph)
      if (permiteArticulo(analizaMorf(ma.morph), co)) {
        const textoPadreNorm = textoPadre.replace(/\s+/g, ' ').trim()
        const esInline = /^T-N[SP][MFN]$/.test(ma.morph) &&
          co && ((co.pos === 'V' && co.mood === 'P') || co.pos === 'A') &&
          /^(él|ella|ellos|ellas)\s+\S/i.test(textoPadreNorm)
        if (!esInline) continue
        if (solo && solo !== 'inline') continue
        ops.push({
          svId: id,
          ref,
          tipo: 'inline',
          artVal: `3588,${s.pos},`,
          ownerVal: `${o.strong},${o.pos},`,
          ownerPos: o.pos,
        })
        continue
      }
      const dueno = elegirDueno(ma.morph, mv, s.pos)
      if (!dueno) continue
      const target = wiPorValor.get(`${dueno.strong},${dueno.pos},`)
      if (!target) continue
      const targetTexto = texto(target).replace(/\s+/g, ' ').trim()
      if (iniciaRelativo(targetTexto)) {
        if (solo && solo !== 'relativo') continue
        const ca = analizaMorf(ma.morph)
        const cd = analizaMorf(dueno.morph)
        const coincide = !!(cd && ca &&
          (!ca.caso || !cd.caso || ca.caso === cd.caso) &&
          (!ca.num || !cd.num || ca.num === cd.num) &&
          (!ca.gen || !cd.gen || ca.gen === cd.gen))
        const esRelativo = cd && ((cd.pos === 'V' && cd.mood === 'P') || cd.pos === 'A') && coincide
        if (!esRelativo) { omitidos.push({ ref, artPos: s.pos, motivo: 'relativo: dueño no concordante' }); continue }
        if (EXCLUSIONES_RELATIVO.has(clave)) { excluidos.push(clave); continue }
        if (target === padre) { omitidos.push({ ref, artPos: s.pos, motivo: 'relativo: artículo dentro del dueño' }); continue }
        const hijosElemRel = hijos(target).filter(c => c.nodeType === 1)
        if (hijosElemRel.length) { omitidos.push({ ref, artPos: s.pos, motivo: 'relativo: destino con hijos' }); continue }
        if (gcPosiciones.has(dueno.pos)) { omitidos.push({ ref, artPos: s.pos, motivo: 'relativo: destino con GC' }); continue }
        const rel = recortaRelativo(texto(target))
        if (!rel || !rel.resto.trim()) { omitidos.push({ ref, artPos: s.pos, motivo: 'relativo sin resto' }); continue }
        if (target.parentNode && target.parentNode.nodeType === 1 && target.parentNode.tagName === 'wi') {
          omitidos.push({ ref, artPos: s.pos, motivo: 'relativo: dueño anidado en <wi>' })
          continue
        }
        ops.push({
          svId: id,
          ref,
          tipo: 'relativo',
          artVal: `3588,${s.pos},`,
          ownerVal: `${dueno.strong},${dueno.pos},`,
          ownerPos: dueno.pos,
        })
        continue
      }
      const prep = recortaPreposicion(texto(target))
      if (prep) {
        if (solo && solo !== 'prep') continue
        if (EXCLUSIONES_PREP.has(clave)) { excluidos.push(clave); continue }
        const ca = analizaMorf(ma.morph)
        const cd = analizaMorf(dueno.morph)
        const coincide = !!(cd && ca &&
          (!ca.caso || !cd.caso || ca.caso === cd.caso) &&
          (!ca.num || !cd.num || ca.num === cd.num) &&
          (!ca.gen || !cd.gen || ca.gen === cd.gen))
        const duenoValido = cd && (cd.pos === 'V' ? (cd.mood === 'P' && coincide) : true)
        if (!duenoValido) { omitidos.push({ ref, artPos: s.pos, motivo: 'prep: dueño no válido' }); continue }
        if (!prep.resto.trim()) { omitidos.push({ ref, artPos: s.pos, motivo: 'prep sin resto' }); continue }
        if (target === padre) { omitidos.push({ ref, artPos: s.pos, motivo: 'prep: artículo dentro del dueño' }); continue }
        const hijosElemPrep = hijos(target).filter(c => c.nodeType === 1)
        if (hijosElemPrep.length) { omitidos.push({ ref, artPos: s.pos, motivo: 'prep: destino con hijos' }); continue }
        if (gcPosiciones.has(dueno.pos)) { omitidos.push({ ref, artPos: s.pos, motivo: 'prep: destino con GC' }); continue }
        if (target.parentNode && target.parentNode.nodeType === 1 && target.parentNode.tagName === 'wi') {
          omitidos.push({ ref, artPos: s.pos, motivo: 'prep: dueño anidado en <wi>' })
          continue
        }
        ops.push({
          svId: id,
          ref,
          tipo: 'prep',
          artVal: `3588,${s.pos},`,
          ownerVal: `${dueno.strong},${dueno.pos},`,
          ownerPos: dueno.pos,
        })
        continue
      }
      if (!PRONOMBRE_INICIAL.test(targetTexto)) continue
      const hijosElem = hijos(target).filter(c => c.nodeType === 1)
      if (hijosElem.length) { omitidos.push({ ref, artPos: s.pos, motivo: 'destino con hijos' }); continue }
      const ownerPos = dueno.pos
      const posTipo = dueno.morph.split('-')[0]
      const gc = gcPosiciones.has(ownerPos)
      let tipo
      if (gc) tipo = 'gc'
      else if (posTipo === 'N' || posTipo === 'P') tipo = 'r5'
      else if (posTipo === 'V' || posTipo === 'A') tipo = 'split'
      else { omitidos.push({ ref, artPos: s.pos, motivo: 'pos dueño ' + posTipo }); continue }
      if (solo && tipo !== solo) continue
      ops.push({
        svId: id,
        ref,
        tipo,
        artVal: `3588,${s.pos},`,
        ownerVal: `${dueno.strong},${dueno.pos},`,
        ownerPos,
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
      if (op.tipo === 'relativo') {
        const elemReRel = new RegExp(`${escaparRegex(ownerOpen)}([\\s\\S]*?)</wi>`)
        const mElemRel = bloque.match(elemReRel)
        if (!mElemRel) { omitidos.push({ ...op, motivo: 'relativo: elemento dueño no encontrado' }); continue }
        const mRel = recortaRelativo(mElemRel[1])
        if (!mRel || !mRel.resto.trim()) { omitidos.push({ ...op, motivo: 'relativo sin resto' }); continue }
        if (bloque.split(mElemRel[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'relativo: elemento destino no único' }); continue }
        const elemNuevo = `<wi type="G" value="${op.artVal}">${mRel.relativo}</wi>\n${ownerOpen}${mRel.resto}</wi>`
        bloque = bloque.replace(artTag, '')
        bloque = bloque.replace(mElemRel[0], elemNuevo)
        aplicados.push(op)
        continue
      }
      if (op.tipo === 'prep') {
        const elemRePrep = new RegExp(`${escaparRegex(ownerOpen)}([\\s\\S]*?)</wi>`)
        const mElemPrep = bloque.match(elemRePrep)
        if (!mElemPrep) { omitidos.push({ ...op, motivo: 'prep: elemento dueño no encontrado' }); continue }
        const mPrep = recortaPreposicion(mElemPrep[1])
        if (!mPrep || !mPrep.resto.trim()) { omitidos.push({ ...op, motivo: 'prep sin resto' }); continue }
        if (bloque.split(mElemPrep[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'prep: elemento destino no único' }); continue }
        const elemNuevo = `<wi type="G" value="${op.artVal}">${mPrep.prefijo}</wi>\n${ownerOpen}${mPrep.resto}</wi>`
        bloque = bloque.replace(artTag, '')
        bloque = bloque.replace(mElemPrep[0], elemNuevo)
        aplicados.push(op)
        continue
      }
      if (op.tipo === 'inline') {
        const elemReInline = new RegExp(`${escaparRegex(ownerOpen)}([\\s\\S]*?)</wi>`)
        const mElemInline = bloque.match(elemReInline)
        if (!mElemInline) { omitidos.push({ ...op, motivo: 'elemento dueño no encontrado' }); continue }
        if (!mElemInline[1].startsWith(artTag)) { omitidos.push({ ...op, motivo: 'artículo no es hijo inicial' }); continue }
        const innerSinArt = mElemInline[1].slice(artTag.length)
        const mArt = innerSinArt.match(/^(\s*)(él|ella|ellos|ellas)(\s+)([\s\S]*?)(\s*)$/i)
        if (!mArt) { omitidos.push({ ...op, motivo: 'texto destino no separable' }); continue }
        const prefijo = mArt[2]
        const resto = mArt[4]
        const cola = mArt[5]
        if (!resto.trim()) { omitidos.push({ ...op, motivo: 'resto vacío' }); continue }
        if (bloque.split(mElemInline[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'elemento destino no único' }); continue }
        const elemNuevo = `<wi type="G" value="${op.artVal}">${prefijo}</wi>\n${ownerOpen}${resto}${cola}</wi>`
        bloque = bloque.replace(mElemInline[0], elemNuevo)
        aplicados.push(op)
        continue
      }
      if (op.tipo === 'r5') {
        const ownerNuevo = /\/>$/.test(ownerOpen)
          ? ownerOpen.replace(/\/>$/, `><wi type="G" value="${op.artVal}"/></wi>`)
          : ownerOpen.replace(/>$/, `><wi type="G" value="${op.artVal}"/>`)
        bloque = bloque.replace(artTag, '')
        bloque = bloque.replace(ownerOpen, ownerNuevo)
        aplicados.push(op)
        continue
      }
      const elemRe = new RegExp(`${escaparRegex(ownerOpen)}([\\s\\S]*?)</wi>`)
      const mElem = bloque.match(elemRe)
      if (!mElem) { omitidos.push({ ...op, motivo: 'elemento dueño no encontrado' }); continue }
      if (op.tipo === 'gc') {
        const gcRe = new RegExp(`<wi type="GC" value="${escaparRegex(op.ownerPos)}">([\\s\\S]*?)</wi>`)
        const mGc = bloque.match(gcRe)
        if (!mGc) { omitidos.push({ ...op, motivo: 'GC no encontrado' }); continue }
        if (!/^\s*(él|ella|ellos|ellas|esto|eso|estos|esos|aquel|aquella|aquellos|aquellas|este|esta|estos|estas)(\s+que)?\s*$/i.test(mElem[1])) {
          omitidos.push({ ...op, motivo: 'GC destino no es solo prefijo' })
          continue
        }
        if (bloque.split(mElem[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'elemento destino no único' }); continue }
        if (bloque.split(mGc[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'elemento GC no único' }); continue }
        const nuevoTargetOpen = ownerOpen.replace(/value="[^"]*"/, `value="${op.artVal}"`)
        const gcNuevo = `<wi type="G" value="${op.ownerVal}">${mGc[1]}</wi>`
        bloque = bloque.replace(artTag, '')
        bloque = bloque.replace(ownerOpen, nuevoTargetOpen)
        bloque = bloque.replace(mGc[0], gcNuevo)
        aplicados.push(op)
        continue
      }
      const mArt = mElem[1].match(/^(\s*)(él|ella|ellos|ellas|esto|eso|estos|esos|aquel|aquella|aquellos|aquellas|este|esta|estos|estas)(\s+que\b)?(\s+)([\s\S]*?)(\s*)$/i)
      if (!mArt || (mArt[1] !== '' && mArt[1].trim() !== '')) {
        omitidos.push({ ...op, motivo: 'texto destino no separable' })
        continue
      }
      const prefijo = mArt[2] + (mArt[3] || '')
      const resto = mArt[5]
      const cola = mArt[6]
      if (!resto.trim() || resto.trim().toLowerCase() === 'que') {
        omitidos.push({ ...op, motivo: 'resto vacío o solo que' })
        continue
      }
      if (bloque.split(mElem[0]).length - 1 !== 1) { omitidos.push({ ...op, motivo: 'elemento destino no único' }); continue }
      const elemNuevo = `<wi type="G" value="${op.artVal}">${prefijo}</wi>\n${ownerOpen}${resto}${cola}</wi>`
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
  const gcPorSv = new Map()
  for (const op of aplicados) {
    if (op.tipo !== 'gc') continue
    gcPorSv.set(op.svId, (gcPorSv.get(op.svId) || 0) + 1)
  }
  let textoCambia = 0
  let firmaCambia = 0
  let wiCambia = 0
  for (let i = 0; i < svA.length; i++) {
    const id = svA[i].getAttribute('id') || ''
    if (textoEspanol(svA[i]) !== textoEspanol(svB[i])) textoCambia++
    if (firma(svA[i]) !== firma(svB[i])) firmaCambia++
    const nA = svA[i].getElementsByTagName('wi').length
    const nB = svB[i].getElementsByTagName('wi').length
    const esperado = nA - (gcPorSv.get(id) || 0)
    if (nB !== esperado) wiCambia++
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
  const soloArg = args.find(a => a.startsWith('--solo='))
  const solo = soloArg ? soloArg.slice('--solo='.length) : null
  const libros = args.filter(a => !a.startsWith('-'))
  const objetivo = libros.length ? libros : NT_BOOKS
  let total = 0
  let totalExcl = 0
  let totalOmit = 0
  for (const libro of objetivo) {
    const r = procesarLibro(libro, aplicar, solo)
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
