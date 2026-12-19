// -*- coding: utf-8 -*-
// Utilidades para los CLI consolidados de herram/: delegan en los módulos
// internos de lib/comandos sin cambiar su salida ni su código de salida.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const HERROOT = path.join(__dirname, '..', '..')

export function esAyuda(args) {
  return args.includes('--help') || args.includes('-h')
}

export function ejecutar(subscript, args) {
  const script = path.join(__dirname, 'comandos', subscript)
  const r = spawnSync(process.execPath, [script, ...args], {
    stdio: 'inherit',
    cwd: HERROOT,
  })
  if (r.error) {
    console.error(`Error al ejecutar ${subscript}: ${r.error.message}`)
    return 1
  }
  return typeof r.status === 'number' ? r.status : 1
}

export function uso(titulo, lineas) {
  console.log(`Uso: node herram/${titulo} <subcomando> [opciones]`)
  console.log('')
  console.log('Subcomandos:')
  for (const [cmd, desc] of Object.entries(lineas)) {
    console.log(`  ${cmd.padEnd(20)} ${desc}`)
  }
}
