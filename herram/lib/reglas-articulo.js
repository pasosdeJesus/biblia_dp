// -*- coding: utf-8 -*-
// Reglas únicas y priorizadas para G3588 y anidación de <wi>.
// Fuente normativa: doc/gbfxml.md §3.3.2 (y §3.3 en general).
// Las herramientas importan estas funciones para no redefinir reglas.

// P3: artículo/preposición+artículo traducidos explícitamente en español.
export const ARTICULO_INICIAL = /^(el|la|los|las|lo)\b/i

// P2: relativo inicial que traduce el artículo griego en artículo + participio.
// Admite «que», «quien», «cual» y formas con artículo: «el que», «la que»...
export const RELATIVO_INICIAL = /^((?:(?:el|la|los|las)\s+)?(?:que|quien|quienes|cual|cuales))\b\s*/i

export function iniciaRelativo(texto) {
  const m = (texto || '').trim().match(RELATIVO_INICIAL)
  return m ? m[1] : null
}

// Devuelve { relativo, resto, consumido } si el texto empieza por relativo.
export function recortaRelativo(texto) {
  const raw = texto || ''
  const m = raw.match(/^(\s*)((?:(?:el|la|los|las)\s+)?(?:que|quien|quienes|cual|cuales))\b\s*/i)
  if (!m) return null
  return {
    relativo: m[2],
    resto: raw.slice(m[0].length),
    consumido: m[0].length,
  }
}

// Morfología Robinson: T-NSM, N-GPM, V-PAP-NSM, A-NUI, P-2DP, etc.
export function analizaMorf(m) {
  if (!m) return null
  let p = m.split('-')
  if (p.length === 3 && (p[2] === 'C' || p[2] === 'S')) p = [p[0], p[1]]
  if (p[0] === 'V') {
    if (p.length === 3) {
      const f = p[2]
      return { pos: 'V', mood: p[1].slice(-1), caso: f[0], num: f[1], gen: f[2] || '' }
    }
    return { pos: 'V', mood: p[1].slice(-1) }
  }
  if (p.length !== 2) return null
  const r = p[1]
  if (r === 'NUI') return { pos: 'A', numeral: true }
  if (p[0] === 'P' && /^[123]/.test(r)) return { pos: 'P', caso: r[1], num: r[2], gen: r[3] || '' }
  if (p[0] === 'S' && /^[123]/.test(r)) {
    // UTR/Robinson: S-1PNSF = posesivo, persona+poseedor, caso, número, género.
    let m = r.match(/^([123])([PS])([GDANV])([SP])([MFN])$/)
    if (m) return { pos: 'S', caso: m[3], num: m[4], gen: m[5], persona: m[1], poseedorNum: m[2] }
    // Sword 2.9: S-1NPF = omite el número del poseedor; conserva persona,
    // caso, número y género (aunque en G2251 Sword deja P en el número).
    m = r.match(/^([123])([GDANV])([SP])([MFN])$/)
    if (m) return { pos: 'S', caso: m[2], num: m[3], gen: m[4], persona: m[1] }
  }
  if (!/^[GDANV][SP][MFN]?$/.test(r)) return { pos: p[0], indecl: true }
  return { pos: p[0], caso: r[0], num: r[1], gen: r[2] || '' }
}

export function esParticipio(morph) {
  const m = analizaMorf(morph)
  return !!(m && m.pos === 'V' && m.mood === 'P')
}

// P4: ¿puede el artículo G3588 anidarse en el destino según la morfología?
// N/A/R/S/D/I por concordancia de caso/número/género; verbo participio o infinitivo,
// o nominativo en verbo finito concordante en número (R3 sujeto implícito);
// pronombre personal compatible. Sin morfología no se afirma que se pueda.
export function permiteArticulo(ca, co) {
  if (!ca || ca.pos !== 'T') return false
  if (!co) return false
  if (co.pos === 'V') {
    if (co.mood === 'P' || co.mood === 'N') return true
    // R3 (sujeto implícito): artículo nominativo en verbo finito concordante en número.
    return ['I', 'S', 'O', 'M'].includes(co.mood) && ca.caso === 'N' &&
      !!(ca.num && co.num && ca.num === co.num)
  }
  if (co.pos === 'P') {
    return !!(ca.caso && co.caso && ca.caso === co.caso && ca.num === co.num &&
      (!co.gen || !ca.gen || co.gen === ca.gen))
  }
  if (['N', 'A', 'R', 'S', 'D', 'I'].includes(co.pos)) {
    if (co.numeral || co.indecl) return true
    if (co.caso && ca.caso && co.caso !== ca.caso) return false
    if (co.num && ca.num && co.num !== ca.num) return false
    if (co.gen && ca.gen && co.gen !== ca.gen) return false
    return !!(co.caso && co.num)
  }
  return false
}
