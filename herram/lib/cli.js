// -*- coding: utf-8 -*-
export function esAyuda(args) {
  return args.includes('--help') || args.includes('-h')
}

export function uso(titulo, lineas) {
  console.log(`Uso: node herram/${titulo} <subcomando> [opciones]`)
  console.log('')
  console.log('Subcomandos:')
  for (const [cmd, desc] of Object.entries(lineas)) {
    console.log(`  ${cmd.padEnd(20)} ${desc}`)
  }
}

export async function ejecutarRun(run, args = []) {
  const resultado = await run(args)
  if (typeof resultado === 'number') process.exitCode = resultado
  return resultado
}
