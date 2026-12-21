import * as libro from './libro.js'
import * as formato from './formato.js'
import * as marcado from './marcado.js'
import * as citas from './citas.js'
import * as analizar from '../g3588/anidacion.js'
import * as verificar from './anidados.js'
import * as concordancia from './concordancia.js'
import * as reporte from './reporte.js'
import * as indefinidos from './indefinidos.js'

const PASOS = [
  ['libro', libro],
  ['formato', formato],
  ['marcado', marcado],
  ['citas', citas],
  ['analizar', analizar],
  ['verificar', verificar],
  ['concordancia', concordancia],
  ['reporte', reporte],
  ['indefinidos', indefinidos],
]

function ultimo(texto, re) {
  const ms = [...texto.matchAll(re)]
  return ms.length ? ms[ms.length - 1] : null
}

function resumir(nombre, lineas) {
  const texto = lineas.join('\n')
  if (nombre === 'libro') {
    const dis = ultimo(texto, /Discrepancias reales:\s*(\d+)/g)
    const sin = ultimo(texto, /Versículos sin traducir:\s*(\d+)/g)
    const exc = ultimo(texto, /Excepciones documentadas:\s*(\d+)/g)
    const art = ultimo(texto, /Sustantivos etiquetados con palabra funcional:\s*(\d+)/g)
    const nDis = dis ? Number(dis[1]) : 0
    const nArt = art ? Number(art[1]) : 0
    return {
      total: nDis + nArt,
      detalle: `${nDis} discrepancias reales, ${sin ? sin[1] : '?'} sin traducir, ${exc ? exc[1] : '?'} excepciones, ${nArt} artículos`,
    }
  }
  if (nombre === 'formato') {
    const m = ultimo(texto, /Total:\s*(\d+)\s+hallazgo/g)
    const n = m ? Number(m[1]) : 0
    return { total: n, detalle: `${n} hallazgo(s)` }
  }
  if (nombre === 'marcado') {
    const m = ultimo(texto, /⚠\s*(\d+)\s+l[ií]nea/g)
    const n = m ? Number(m[1]) : 0
    return { total: n, detalle: `${n} hallazgo(s)` }
  }
  if (nombre === 'citas') {
    const rev = ultimo(texto, /Citas revisadas:\s*(\d+)/g)
    const falta = ultimo(texto, /Sin entrada en biblio\.gbfxml:\s*(.+)/g)
    const n = falta ? falta[1].split(',').length : 0
    return { total: n, detalle: `${rev ? rev[1] : '?'} citas revisadas, ${n} sin entrada` }
  }
  if (nombre === 'analizar') {
    const sep = ultimo(texto, /A separar:\s*(\d+)/g)
    const esp = ultimo(texto, /Especial \(revisar manual\):\s*(\d+)/g)
    const vac = ultimo(texto, /vac[ií]o a anidar en la palabra siguiente:\s*(\d+)/g)
    const fus = ultimo(texto, /Fusión correcta[^:]*:\s*(\d+)/g)
    const nSep = sep ? Number(sep[1]) : 0
    const nEsp = esp ? Number(esp[1]) : 0
    return {
      total: nSep + nEsp,
      detalle: `${nSep} a separar, ${nEsp} especiales, ${vac ? vac[1] : '?'} vacíos a anidar, ${fus ? fus[1] : '?'} fusión`,
    }
  }
  if (nombre === 'verificar') {
    const m = ultimo(texto, /Total:\s*(\d+)\s+hallazgo/g)
    const n = m ? Number(m[1]) : 0
    return { total: n, detalle: `${n} hallazgo(s)` }
  }
  if (nombre === 'concordancia') {
    const m = ultimo(texto, /(\d+)\s+hallazgo\(s\)/g)
    const n = m ? Number(m[1]) : 0
    return { total: n, detalle: `${n} hallazgo(s)` }
  }
  if (nombre === 'reporte') {
    const m = ultimo(texto, /A:\s*(\d+)\s+B:\s*(\d+)\s+D:\s*(\d+)\s+E:\s*(\d+)\s+F:\s*(\d+)\s+G:\s*(\d+)\s+H:\s*(\d+)/g)
    if (!m) return { total: 0, detalle: 'sin datos' }
    const vals = m.slice(1).map(Number)
    const n = vals.reduce((a, b) => a + b, 0)
    return {
      total: n,
      detalle: `A ${vals[0]}, B ${vals[1]}, D ${vals[2]}, E ${vals[3]}, F ${vals[4]}, G ${vals[5]}, H ${vals[6]}`,
    }
  }
  if (nombre === 'indefinidos') {
    const m = ultimo(texto, /Pendientes de revisar:\s*(\d+)/g)
    const n = m ? Number(m[1]) : 0
    return { total: n, detalle: `${n} pendiente(s)` }
  }
  return { total: 0, detalle: lineas.length ? lineas[lineas.length - 1] : '' }
}

export async function run(args = []) {
  let fallos = 0
  const resumenes = []
  const logOriginal = console.log
  const errOriginal = console.error
  for (const [nombre, modulo] of PASOS) {
    logOriginal(`\n=== validación: ${nombre} ===`)
    process.exitCode = 0
    const capturado = []
    console.log = (...a) => { capturado.push(a.map(String).join(' ')); logOriginal(...a) }
    console.error = (...a) => { capturado.push(a.map(String).join(' ')); errOriginal(...a) }
    try {
      await modulo.run(args)
    } catch (e) {
      logOriginal(`${nombre}: ${e.message}`)
      fallos++
    } finally {
      console.log = logOriginal
      console.error = errOriginal
    }
    const fallo = process.exitCode && process.exitCode !== 0
    if (fallo) fallos++
    resumenes.push({ nombre, fallo, ...resumir(nombre, capturado) })
  }

  const totalGeneral = resumenes.reduce((a, r) => a + r.total, 0)
  const anchoNombre = Math.max(...resumenes.map((r) => r.nombre.length), 8)
  const anchoTotal = Math.max(...resumenes.map((r) => String(r.total).length), 5)
  logOriginal('\n' + '='.repeat(78))
  logOriginal(`RESUMEN FINAL DE VALIDACIÓN: ${args.length ? args.join(' ') : 'NT'}`)
  logOriginal('='.repeat(78))
  for (const r of resumenes) {
    logOriginal(`${r.nombre.padEnd(anchoNombre)}  ${String(r.total).padStart(anchoTotal)}  ${r.detalle}${r.fallo ? '  [con hallazgos]' : ''}`)
  }
  logOriginal('-'.repeat(78))
  logOriginal(`${'TOTAL'.padEnd(anchoNombre)}  ${String(totalGeneral).padStart(anchoTotal)}  suma de totales de los pasos`)
  logOriginal('='.repeat(78))
  process.exitCode = fallos ? 1 : 0
}
