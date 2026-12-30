// -*- coding: utf-8 -*-
// Reporte de la Fase 4 de REQ/10: casos de G3588 que necesitan decisión manual.
// Solo lectura: no modifica libros/*.gbfxml.
//
// Categorías (REQ/10 §9.4, §9.7, §9.9):
//   A. <wi 3588> contiene <wi 3588> (artículo dentro de artículo)
//   B. <wi 3588/> vacío sin ningún <wi> posterior en el bloque (truncamiento)
//   C. <wi 3588/> vacío entre dos <wi> con texto (sándwich, §9.7.1)
//   D. <wi 3588/> vacío seguido de palabras españolas antes del siguiente <wi>
//   E. <wi 3588/> vacío seguido de <wi> con texto: anidable automáticamente
//   H. G3588 traducido dentro de la palabra siguiente (artículo o relativo R2)
//
// Uso:
//   node herram/valida-gbfxml.mjs reporte [LIBRO...] [--resumen]
//   node herram/valida-gbfxml.mjs reporte pedro2
//   node herram/valida-gbfxml.mjs reporte --resumen

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { DOMParser } from '@xmldom/xmldom'
import { extractMorphFromOsisVerse } from '../morphology.js'
import { BOOK_MAP, KJV2003_PATH_TEMPLATE } from '../config.js'
import { ARTICULO_INICIAL as ART, iniciaRelativo } from '../reglas-articulo.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LIBROS = path.join(__dirname, '..', '..', '..', 'libros')

function hijos(el) {
  const a = []
  for (let i = 0; i < el.childNodes.length; i++) a.push(el.childNodes[i])
  return a
}

function textoPlano(n) {
  const out = []
  const w = (x) => {
    if (x.nodeType === 3) { out.push(x.nodeValue); return }
    if (x.nodeType !== 1 || x.tagName === 'rf' || x.tagName === 'fr') return
    for (const c of hijos(x)) w(c)
  }
  for (const c of hijos(n)) w(c)
  return out.join('').replace(/\s+/g, ' ').trim()
}

function esWi(n) {
  return n.nodeType === 1 && n.tagName === 'wi'
}

function strongDe(n) {
  const m = (n.getAttribute('value') || '').match(/^([A-Z]*)(\d+),(\d+),?/)
  return m ? { tipo: m[1], strong: m[2], pos: +m[3] } : null
}

function es3588(n) {
  if (!esWi(n)) return false
  const s = strongDe(n)
  return s && s.strong === '3588'
}

function tieneTexto(n) {
  return textoPlano(n).length > 0
}

function tieneLetras(s) {
  return /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(s || '')
}

// Bloques de texto español del versículo: <t xml:lang="es"> y <rb xml:lang="es">,
// sin entrar en notas <rf>/<fr>.
function bloquesEspanol(sv) {
  const bloques = []
  const recorre = (n) => {
    for (const c of hijos(n)) {
      if (c.nodeType !== 1) continue
      if (c.tagName === 'rf') continue
      const lang = c.getAttribute('xml:lang')
      if ((c.tagName === 't' || c.tagName === 'rb') && lang === 'es') {
        bloques.push(c)
        continue
      }
      recorre(c)
    }
  }
  recorre(sv)
  return bloques
}

function analizaLibro(libro, resumen) {
  const info = BOOK_MAP[libro]
  const archivo = path.join(LIBROS, `${libro}.gbfxml`)
  if (!fs.existsSync(archivo)) return null
  const doc = new DOMParser().parseFromString(fs.readFileSync(archivo, 'utf-8'), 'application/xml')
  const svs = doc.getElementsByTagName('sv')
  const hallazgos = { A: [], B: [], D: [], E: [], F: [], G: [], H: [] }

  for (let i = 0; i < svs.length; i++) {
    const sv = svs[i]
    const id = sv.getAttribute('id') || ''
    if (!id.includes('-')) continue
    const [, cap, ver] = id.match(/^[^-]+-(\d+)-(\d+)$/) || []
    if (!cap) continue
    const ref = `${cap}:${ver}`

    const bloques = bloquesEspanol(sv)
    if (bloques.length === 0) continue

    let morphMap = null
    const mapaMorfologico = () => {
      if (morphMap) return morphMap
      const osis = KJV2003_PATH_TEMPLATE
        .replace('{book_kjv2003}', info.kjv2003)
        .replace('{chapter_padded}', String(cap).padStart(2, '0'))
      const ss = new Set()
      for (const bloque of bloques) {
        const ws = bloque.getElementsByTagName('wi')
        for (let k = 0; k < ws.length; k++) {
          const s = strongDe(ws[k])
          if (s) ss.add(`G${s.strong}-${s.pos}`)
        }
      }
      morphMap = new Map()
      const m = extractMorphFromOsisVerse(path.join(__dirname, '..', '..', '..', osis), +ver, ss)
      for (const [k, v] of m) morphMap.set(k, v)
      return morphMap
    }
    const morfo = (strong, pos) => {
      const m = mapaMorfologico().get(`G${strong}-${pos}`)
      return m ? m.morph : ''
    }
    const formatoValido = (v) => {
      if (!v || !v.endsWith(',')) return false
      const p = v.slice(0, -1).split(',')
      if (p.length < 2) return false
      if (!/^\d+$/.test(p[0]) || !/^\d+[a-z]*$/.test(p[1])) return false
      if (p.length > 2 && p[2] === '') return false
      return true
    }
    const valorValido = (w) => (w.getAttribute('type') || 'G') !== 'G' || formatoValido(w.getAttribute('value'))

    for (const bloque of bloques) {
      // G. valor con formato inválido (falta coma final o coma doble)
      const todas = bloque.getElementsByTagName('wi')
      for (let k = 0; k < todas.length; k++) {
        const w = todas[k]
        if (!valorValido(w)) {
          hallazgos.G.push({ ref, detalle: `value="${w.getAttribute('value')}" «${textoPlano(w) || '(vacío)'}»` })
        }
      }

      // A. 3588 dentro de 3588 (cualquier profundidad)
      const wis = bloque.getElementsByTagName('wi')
      for (let k = 0; k < wis.length; k++) {
        const w = wis[k]
        if (!es3588(w)) continue
        const interiores = hijos(w).filter(es3588)
        for (const int of interiores) {
          const so = strongDe(w), si = strongDe(int)
          const mo = morfo('3588', so.pos)
          const mi = morfo('3588', si.pos)
          hallazgos.A.push({
            ref,
            detalle: `G3588,${so.pos} ${mo || '?'} contiene G3588,${si.pos} ${mi || '?'} «${textoPlano(w) || '(vacío)'}»`,
            distinta: mo && mi && mo !== mi,
          })
        }
      }

      const recorre = (n) => {
        for (const c of hijos(n)) {
          if (c.nodeType !== 1) continue
          if (c.tagName === 'rf') continue
          if (esWi(c) && es3588(c) && !tieneTexto(c)) analizaVacio(c)
          recorre(c)
        }
      }

      const analizaVacio = (n) => {
        if (!valorValido(n)) return
        const s = strongDe(n)
        const padre = n.parentNode
        const hermanos = hijos(padre)
        const idx = hermanos.indexOf(n)
        const siguientes = hermanos.slice(idx + 1)
        // El siguiente hermano significativo (ignorando texto en blanco)
        const prox = siguientes.find(x => !(x.nodeType === 3 && !x.nodeValue.trim()))

        const dentroDeWi = padre.nodeType === 1 && padre.tagName === 'wi'
        // H. el artículo (o el relativo «que» de R2) se traduce dentro de la
        // palabra; debe llevar su propio <wi> con texto (doc/gbfxml.md §3.3.2).
        const esArticulo3588 = dentroDeWi && padre.nodeType === 1 && es3588(padre)
        const spPadre = dentroDeWi && padre ? strongDe(padre) : null
        const padreInterrogativo = spPadre && spPadre.strong === '5101'
        // R3 sujeto implícito: artículo nominativo en verbo finito concordante;
        // el texto de la palabra puede empezar por clítico («lo hizo»).
        const artMorph = morfo('3588', s.pos)
        const padreMorph = spPadre ? morfo(spPadre.strong, spPadre.pos) : ''
        const esSujetoImplicito = /^T-N/.test(artMorph) && /^V-/.test(padreMorph) && artMorph.slice(-2, -1) === padreMorph.slice(-1)
        if (!esArticulo3588 && !padreInterrogativo) {
          if (dentroDeWi && !padreInterrogativo && iniciaRelativo(textoPlano(padre))) {
            hallazgos.H.push({ ref, detalle: `G3588,${s.pos} con relativo «${textoPlano(padre).slice(0, 40)}» dentro de un <wi>; el relativo va en el <wi> de G3588 (R2)` })
            return
          }
          if (prox && prox.nodeType === 3 && tieneLetras(prox.nodeValue) && iniciaRelativo(prox.nodeValue.trim())) {
            hallazgos.H.push({ ref, detalle: `G3588,${s.pos} con «${prox.nodeValue.trim().slice(0, 40)}» traducido en el texto (el relativo va en el <wi> de G3588, R2)` })
            return
          }
          if (prox && prox.nodeType === 3 && tieneLetras(prox.nodeValue) && ART.test(prox.nodeValue.trim()) && !esSujetoImplicito) {
            hallazgos.H.push({ ref, detalle: `G3588,${s.pos} con «${prox.nodeValue.trim().slice(0, 40)}» traducido en el texto${dentroDeWi ? ' dentro de un <wi>' : ''}` })
            return
          }
          if (prox && esWi(prox) && tieneTexto(prox) && iniciaRelativo(textoPlano(prox))) {
            hallazgos.H.push({ ref, detalle: `G3588,${s.pos} antes de «${textoPlano(prox).slice(0, 40)}» (el relativo va en el <wi> de G3588, R2)` })
            return
          }
          if (prox && esWi(prox) && tieneTexto(prox) && ART.test(textoPlano(prox)) && !esSujetoImplicito) {
            hallazgos.H.push({ ref, detalle: `G3588,${s.pos} antes de «${textoPlano(prox).slice(0, 40)}» (el artículo traducido va en el <wi> de la palabra)` })
            return
          }
        }
        // Anidación correcta (artículo dentro de su palabra): nada que hacer
        if (dentroDeWi && !(prox && esWi(prox) && tieneTexto(prox))) return

        // B. sin ningún <wi> posterior en el bloque
        if (!siguientes.some(esWi)) {
          hallazgos.B.push({
            ref,
            detalle: `G3588,${s.pos} al final del bloque; texto posterior: «${siguientes.map(x => x.nodeType === 3 ? x.nodeValue : '').join('').replace(/\s+/g, ' ').trim()}»`,
          })
          return
        }

        // E. seguido inmediatamente de un <wi> nominal (anidable) o F. de un
        // <wi> con otra categoría (manual: el artículo rige otra palabra)
        if (prox && esWi(prox) && tieneTexto(prox)) {
          const sp = strongDe(prox)
          const m = sp ? morfo(sp.strong, sp.pos) : ''
          const tipo = prox.getAttribute('type') || ''
          const donde = dentroDeWi ? ' dentro de un <wi>' : ''
          const detalle = `G3588,${s.pos} + ${sp ? `G${sp.strong},${sp.pos}` : `tipo ${tipo || '?'}`} ${m || '(sin morfología)'} «${textoPlano(prox)}»${donde}`
          if (sp && sp.strong === '3588') {
            hallazgos.F.push({ ref, detalle: `G3588,${s.pos} + G3588,${sp.pos} «${textoPlano(prox)}» (anidar crearía 3588 ⊃ 3588)` })
          } else if (sp && tipo === 'G' && valorValido(prox)) {
            hallazgos.E.push({ ref, detalle })
          } else {
            hallazgos.F.push({ ref, detalle: `G3588,${s.pos} + ${sp ? `G${sp.strong},${sp.pos}` : `type="${tipo}"`} «${textoPlano(prox)}»${donde} (el siguiente <wi> no es type="G" con Strong)` })
          }
          return
        }

        // D. texto español intercalado antes del siguiente <wi>
        const intercalado = []
        for (const x of siguientes) {
          if (esWi(x)) break
          if (x.nodeType === 3 && tieneLetras(x.nodeValue)) intercalado.push(x.nodeValue.trim())
        }
        if (intercalado.length) {
          hallazgos.D.push({
            ref,
            detalle: `G3588,${s.pos} seguido de «${intercalado.join(' ').replace(/\s+/g, ' ')}»`,
          })
        }
      }

      recorre(bloque)
    }
  }

  const totales = Object.fromEntries(Object.entries(hallazgos).map(([k, v]) => [k, v.length]))
  if (resumen) return { libro, totales }

  const lineas = []
  lineas.push(`### ${info.display} (${libro})`)
  const titulos = {
    A: 'A. `3588 ⊃ 3588` (artículo dentro de artículo)',
    B: 'B. `<wi 3588/>` sin `<wi>` posterior (truncamiento, §9.4)',
    D: 'D. `<wi 3588/>` con palabras españolas intercaladas (§9.7.2)',
    E: 'E. `<wi 3588/>` anidable automáticamente (sigue un `<wi>` type="G")',
    F: 'F. `<wi 3588/>` seguido de otro artículo, continuación o sin Strong (manual)',
    G: 'G. `value` con formato inválido (falta coma final o coma doble)',
    H: 'H. artículo G3588 traducido dentro de la palabra (`los nueve`)',
  }
  for (const cat of ['A', 'B', 'D', 'E', 'F', 'G', 'H']) {
    const h = hallazgos[cat]
    lineas.push('')
    lineas.push(`**${titulos[cat]}** — ${h.length}`)
    if (h.length === 0) { lineas.push(''); continue }
    for (const x of h) {
      const marca = cat === 'A' ? (x.distinta ? ' ⚠ morfología distinta' : ' ℹ misma morfología') : ''
      lineas.push(`- ${x.ref} — ${x.detalle}${marca}`)
    }
  }
  return { libro, totales, markdown: lineas.join('\n') + '\n' }
}

function main(args) {
  const resumen = args.includes('--resumen')
  const libros = args.filter(a => !a.startsWith('-'))
  const objetivo = libros.length
    ? libros
    : Object.keys(BOOK_MAP).filter(l => BOOK_MAP[l].strongType === 'G' && fs.existsSync(path.join(LIBROS, `${l}.gbfxml`)))

  const totales = { A: 0, B: 0, D: 0, E: 0, F: 0, G: 0, H: 0 }
  const porLibro = []
  if (!resumen) {
    console.log('='.repeat(70))
    console.log('  REPORTE FASE 4 — REQ/10 (solo lectura)')
    console.log('='.repeat(70))
  }
  for (const libro of objetivo) {
    const r = analizaLibro(libro, resumen)
    if (!r) {
      console.error(`Libro desconocido o sin archivo: ${libro}`)
      continue
    }
    for (const k of Object.keys(totales)) totales[k] += r.totales[k]
    porLibro.push({ libro, ...r.totales })
    if (!resumen && Object.values(r.totales).some(n => n > 0)) console.log('\n' + r.markdown)
  }

  console.log('\n' + '='.repeat(70))
  console.log('RESUMEN POR LIBRO (A / B / D / E / F / G / H)')
  for (const r of porLibro) {
    const suma = r.A + r.B + r.D + r.E + r.F + r.G + r.H
    if (suma === 0) continue
    console.log(`  ${r.libro.padEnd(16)} ${String(r.A).padStart(3)} ${String(r.B).padStart(3)} ${String(r.D).padStart(3)} ${String(r.E).padStart(3)} ${String(r.F).padStart(3)} ${String(r.G).padStart(3)} ${String(r.H).padStart(3)}`)
  }
  console.log('  ' + '-'.repeat(34))
  console.log(`  ${'TOTAL'.padEnd(16)} ${String(totales.A).padStart(3)} ${String(totales.B).padStart(3)} ${String(totales.D).padStart(3)} ${String(totales.E).padStart(3)} ${String(totales.F).padStart(3)} ${String(totales.G).padStart(3)} ${String(totales.H).padStart(3)}`)
  console.log(`\n  A: ${totales.A}  B: ${totales.B}  D: ${totales.D}  E: ${totales.E}  F: ${totales.F}  G: ${totales.G}  H: ${totales.H}`)
}

export function run(args = []) { return main(args) }