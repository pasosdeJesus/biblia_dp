#!/usr/bin/env node
// -*- coding: utf-8 -*-
import { esAyuda, uso, ejecutarRun } from './lib/cli.js'
import * as extraer from './lib/revision/extraer.js'
import * as reporte from './lib/revision/reporte.js'
import * as participios from './lib/revision/participios.js'

const SUB = {
  extraer,
  reporte,
  participios,
}

const AYUDA = {
  extraer: 'extrae LIBRO CAP a JSON (WEB/SpaTDP/KJV/RVG/griego)',
  reporte: 'genera Markdown desde el JSON de extraer',
  participios: 'detecta participios sustantivados sin relativo',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('revision.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

await ejecutarRun(SUB[cmd].run, args.slice(1))
