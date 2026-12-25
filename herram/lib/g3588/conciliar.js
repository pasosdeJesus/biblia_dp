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

function osisGrupos(libro, cap, cache) {
  const key = `${libro}-${cap}`
  if (!cache.has(key)) {
    const info = BOOK_MAP[libro]
    const osis = KJV2003_PATH_TEMPLATE
      .replace('{book_kjv2003}', info.kjv2003)
      .replace('{chapter_padded}', String(cap).padStart(2, '0'))
    const content = fs.readFileSync(path.join(__dirname, '..', '..', '..', osis), 'utf8')
    const verseGroups = new Map()
    const re = /\$\$\$[^:\n]+:(\d+)\s+([\s\S]*?)(?=\$\$\$|$)/gi
    let m
    while ((m = re.exec(content))) {
      const verseNum = parseInt(m[1], 10)
      const grupos = new Map()
      const wTags = m[2].match(/<w [^>]+>/g) || []
      for (const tag of wTags) {
        const sm = tag.match(/src="([\d\s pn]+)"/)
        const lm = tag.match(/lemma="([^"]*)"/)
        if (!sm || !lm) continue
        const tokens = sm[1].trim().split(/\s+/).filter(Boolean)
        const strongs = (lm[1].match(/strong:G\d+/g) || []).map(s => s.replace('strong:G', ''))
        if (tokens.length <= 1) continue
        for (let i = 0; i < tokens.length; i++) {
          const st = strongs[i] || ''
          for (let j = 0; j < tokens.length; j++) {
            if (i !== j && strongs[j]) grupos.set(`G${st}-${tokens[i]}`, `G${strongs[j]}-${tokens[j]}`)
          }
        }
      }
      verseGroups.set(verseNum, grupos)
    }
    cache.set(key, verseGroups)
  }
  return cache.get(key)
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
  if (fwd.length) {
    const d = fwd[0].posNum - ap
    let intermedio = ''
    for (const [k, v] of mv) {
      const mm = k.match(/^G(\d+)-(\d+)([a-z]?)$/)
      if (mm && parseInt(mm[2], 10) === ap + 1) intermedio = v.morph
    }
    return { ...fwd[0], direccion: 'adelante', dist: d, intermedio }
  }
  const bwd = cand.filter(x => x.posNum < ap).sort((a, b) => b.posNum - a.posNum)
  if (bwd.length) return { ...bwd[0], direccion: 'atras', dist: ap - bwd[0].posNum, intermedio: '' }
  return null
}

function procesarLibro(libro, aplicar, verbose) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!info || !fs.existsSync(archivo)) return null
  const original = fs.readFileSync(archivo, 'utf8')
  const docOld = new DOMParser().parseFromString(original, 'application/xml')
  if (docOld.getElementsByTagName('parsererror').length) return { libro, error: 'XML inválido' }
  const lines = original.split('\n')
  const movimientos = []
  const manuales = []
  const cacheMorph = new Map()
  const cacheGrupos = new Map()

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
      const clave = k
      const morph = morfConExcepcion(libro, cap, ver, clave, v.morph)
      mv.set(k, { ...v, morph })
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
      const dueno = elegirDueno(ma.morph, mv, s.pos)
      if (!dueno) {
        manuales.push({ ref, artPos: s.pos, ma: ma.morph, outer: `${o.strong},${o.pos}`, outerMorph: mo.morph, texto: textoPadre.slice(0, 40), motivo: 'sin dueño' })
        continue
      }
      const targetNode = wiPorValor.get(`${dueno.strong},${dueno.pos},`)
      const targetTexto = targetNode ? texto(targetNode) : ''
      if (targetTexto && iniciaRelativo(targetTexto)) {
        manuales.push({ ref, artPos: s.pos, ma: ma.morph, outer: `${o.strong},${o.pos}`, outerMorph: mo.morph, texto: targetTexto.slice(0, 40), motivo: 'R2 destino' })
        continue
      }
      if (targetTexto && (ARTICULO_INICIAL.test(targetTexto) || /^(él|ella|ellos|ellas|esto|eso|estos|esos|aquel|aquella|aquellos|aquellas|este|esta|estos|estas)\b/i.test(targetTexto))) {
        manuales.push({ ref, artPos: s.pos, ma: ma.morph, outer: `${o.strong},${o.pos}`, outerMorph: mo.morph, texto: targetTexto.slice(0, 40), motivo: 'R4 destino' })
        continue
      }
      if (targetTexto && /^(de|del|a|al|en|con|por|para|sin|hacia|desde|entre)\b/i.test(targetTexto)) {
        manuales.push({ ref, artPos: s.pos, ma: ma.morph, outer: `${o.strong},${o.pos}`, outerMorph: mo.morph, texto: targetTexto.slice(0, 40), motivo: 'preposición destino' })
        continue
      }
      const grupos = osisGrupos(libro, cap, cacheGrupos).get(ver) || new Map()
      const grupo = grupos.get(`G3588-${s.pos}`)
      const ownerKey = `G${dueno.strong}-${dueno.pos}`
      const posIntermedio = (dueno.intermedio || '').split('-')[0]
      let confianza = null
      if (grupo && grupo === ownerKey) confianza = 'grupo'
      else if (!grupo && dueno.direccion === 'adelante' && dueno.dist === 1) confianza = 'dist1'
      else if (!grupo && dueno.direccion === 'adelante' && dueno.dist === 2 && ['CONJ', 'PRT', 'ADV'].includes(posIntermedio)) confianza = 'dist2-particula'
      if (!confianza) {
        manuales.push({ ref, artPos: s.pos, ma: ma.morph, outer: `${o.strong},${o.pos}`, outerMorph: mo.morph, texto: textoPadre.slice(0, 40), motivo: grupo && grupo !== ownerKey ? 'grupo difiere' : `${dueno.direccion} d=${dueno.dist}` })
        continue
      }
      movimientos.push({
        svId: id,
        ref,
        artVal: `3588,${s.pos},`,
        ownerVal: `${dueno.strong},${dueno.pos},`,
        ownerStrong: dueno.strong,
        confianza,
        ownerPos: dueno.pos,
        artPos: s.pos,
        ma: ma.morph,
        direccion: dueno.direccion,
        outer: `${o.strong},${o.pos}`,
        outerMorph: mo.morph,
      })
    }
  }

  const porSv = new Map()
  for (const mv of movimientos) {
    if (!porSv.has(mv.svId)) porSv.set(mv.svId, [])
    porSv.get(mv.svId).push(mv)
  }
  const omitidos = []
  const aplicados = []
  for (const r of svRanges) {
    const lista = porSv.get(r.id)
    if (!lista) continue
    let bloque = lines.slice(r.ini, r.fin + 1).join('\n')
    for (const mv of lista) {
      const artTag = `<wi type="G" value="${mv.artVal}"/>`
      if (bloque.split(artTag).length - 1 !== 1) {
        omitidos.push({ ...mv, motivo: 'tag 3588 no único o con atributos' })
        continue
      }
      const tags = bloque.match(/<wi\b[^>]*>/g) || []
      const candidatos = tags.filter(t => new RegExp(`\\bvalue="${mv.ownerVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(t))
      if (candidatos.length !== 1) {
        omitidos.push({ ...mv, motivo: `tag dueño ${candidatos.length} coincidencias` })
        continue
      }
      const ownerTag = candidatos[0]
      let ownerNuevo
      if (/\/>$/.test(ownerTag)) {
        ownerNuevo = ownerTag.replace(/\/>$/, `><wi type="G" value="${mv.artVal}"/></wi>`)
      } else {
        ownerNuevo = ownerTag.replace(/>$/, `><wi type="G" value="${mv.artVal}"/>`)
      }
      bloque = bloque.replace(artTag, '')
      bloque = bloque.replace(ownerTag, ownerNuevo)
      aplicados.push(mv)
    }
    const reemplazo = bloque.split('\n')
    lines.splice(r.ini, r.fin - r.ini + 1, ...reemplazo)
  }

  const contenido = lines.join('\n')
  const docNew = new DOMParser().parseFromString(contenido, 'application/xml')
  if (docNew.getElementsByTagName('parsererror').length) return { libro, error: 'XML inválido tras conciliar' }
  let textoCambia = 0
  let firmaCambia = 0
  const svA = docOld.getElementsByTagName('sv')
  const svB = docNew.getElementsByTagName('sv')
  if (svA.length !== svB.length) return { libro, error: 'cambia nº de sv' }
  for (let i = 0; i < svA.length; i++) {
    if (textoEspanol(svA[i]) !== textoEspanol(svB[i])) textoCambia++
    if (firma(svA[i]) !== firma(svB[i])) firmaCambia++
  }
  if (textoCambia || firmaCambia) {
    return { libro, error: `verificación fallida: texto=${textoCambia}, firma=${firmaCambia}`, movimientos: aplicados.length }
  }
  if (aplicar && aplicados.length) fs.writeFileSync(archivo, contenido)
  const res = {
    libro,
    movidos: aplicados.length,
    manuales: manuales.length,
    omitidos: omitidos.length,
  }
  if (verbose) {
    res.detalleManuales = manuales
    res.detalleOmitidos = omitidos
    res.ejemplos = aplicados.slice(0, 5)
  }
  return res
}

function main(args) {
  const aplicar = args.includes('--apply')
  const verbose = args.includes('--verbose')
  const libros = args.filter(a => !a.startsWith('-'))
  const objetivo = libros.length ? libros : NT_BOOKS
  let totalMov = 0
  let totalMan = 0
  let totalOmit = 0
  const manuales = []
  for (const libro of objetivo) {
    const r = procesarLibro(libro, aplicar, verbose)
    if (!r) { console.error(`Libro desconocido o sin archivo: ${libro}`); continue }
    if (r.error) { console.error(`✗ ${r.libro}: ${r.error}`); continue }
    totalMov += r.movidos
    totalMan += r.manuales
    totalOmit += r.omitidos
    if (r.movidos || r.manuales || r.omitidos || verbose) {
      console.log(`${libro}: movidos=${r.movidos} manuales=${r.manuales} omitidos=${r.omitidos}`)
    }
    if (verbose) {
      for (const m of r.ejemplos || []) console.log(`  ejemplo ${m.ref}: G3588,${m.artPos} (${m.ma}) de G${m.outer} (${m.outerMorph}) → G${m.ownerStrong},${m.ownerPos} (${m.direccion})`)
      for (const m of r.detalleManuales || []) manuales.push({ libro, ...m })
      for (const m of r.detalleOmitidos || []) console.log(`  omitido ${m.ref}: ${m.motivo}`)
    }
  }
  console.log(`Total: movidos=${totalMov} manuales=${totalMan} omitidos=${totalOmit}`)
  if (verbose && manuales.length) {
    console.log('Manuales:')
    for (const m of manuales) console.log(`  ${m.libro} ${m.ref} G3588,${m.artPos} (${m.ma}) en G${m.outer} (${m.outerMorph}) «${m.texto}»${m.motivo ? ` [${m.motivo}]` : ''}`)
  }
  if (!aplicar) console.log('(simulación; añade --apply para escribir)')
  else console.log('Aplicado')
}

export function run(args = []) { return main(args) }
