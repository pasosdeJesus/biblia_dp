#!/usr/bin/env node
// -*- coding: utf-8 -*-
import { esAyuda, uso, ejecutarRun } from './lib/cli.js'
import * as libro from './lib/validators/libro.js'
import * as formato from './lib/validators/formato.js'
import * as formatoFix from './lib/validators/formato-fix.js'
import * as marcado from './lib/validators/marcado.js'
import * as citas from './lib/validators/citas.js'
import * as analizar from './lib/g3588/anidacion.js'
import * as verificar from './lib/validators/anidados.js'
import * as concordancia from './lib/validators/concordancia.js'
import * as reporte from './lib/validators/reporte.js'
import * as indefinidos from './lib/validators/indefinidos.js'
import * as todo from './lib/validators/todo.js'

const SUB = {
  libro,
  formato,
  marcado,
  citas,
  analizar,
  verificar,
  concordancia,
  reporte,
  indefinidos,
  todo,
}

const AYUDA = {
  libro: 'validación Strong/formato contra KJV/WLC y excepciones',
  formato: 'diagnóstico de formato (--fix corrige como corrector_formato)',
  marcado: 'detecta marcado GBFXML mal formado',
  citas: 'comprueba <citebib> contra biblio.gbfxml (--resumen)',
  analizar: 'clasifica <wi> anidados y vacíos G3588 (--solo CAT)',
  verificar: 'detecta anidación, artículo, R2 y texto (solo lectura)',
  concordancia: 'concordancia artículo↔sustantivo (--verbose)',
  reporte: 'inventario Fase 4 de G3588 A–H (--resumen)',
  indefinidos: 'revisa un/una en <wi> de G3588 (--verbose, --list)',
  todo: 'ejecuta todas las validaciones sobre los libros indicados',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('valida-gbfxml.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

let resto = args.slice(1)
if (cmd === 'formato' && resto.includes('--fix')) {
  resto = resto.filter((a) => a !== '--fix')
  await ejecutarRun(formatoFix.run, resto)
} else if (cmd === 'verificar' && resto.includes('--apply')) {
  console.error('valida-gbfxml.mjs verificar es de solo lectura; use: node herram/g3588.mjs corregir [LIBRO...] --apply')
  process.exit(1)
} else {
  await ejecutarRun(SUB[cmd].run, resto)
}
