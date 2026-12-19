#!/usr/bin/env node
// -*- coding: utf-8 -*-
// CLI unificado de validación GBFXML (REQ/14).
import { ejecutar, esAyuda, uso } from './lib/cli.js'

const SUB = {
  libro: 'validador.mjs',
  formato: 'diagnostico-formato.mjs',
  marcado: 'verifica-marcado.mjs',
  citas: 'verifica-citas.mjs',
}

const AYUDA = {
  libro: 'validación Strong/formato contra KJV/WLC y excepciones',
  formato: 'diagnóstico de formato (--fix corrige como corrector_formato)',
  marcado: 'detecta marcado GBFXML mal formado',
  citas: 'comprueba <citebib> contra biblio.gbfxml (--resumen)',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('valida-gbfxml.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

let resto = args.slice(1)
let script = SUB[cmd]
if (cmd === 'formato' && resto.includes('--fix')) {
  resto = resto.filter(a => a !== '--fix')
  script = 'corrector_formato.mjs'
}

process.exit(ejecutar(script, resto))
