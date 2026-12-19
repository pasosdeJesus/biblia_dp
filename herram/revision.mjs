#!/usr/bin/env node
// -*- coding: utf-8 -*-
// CLI unificado de revisión (REQ/14): extraer, reporte, participios.
import { ejecutar, esAyuda, uso } from './lib/cli.js'

const SUB = {
  extraer: 'parse-revision.mjs',
  reporte: 'make-report.mjs',
  participios: 'analizar-participios-sustantivados.mjs',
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

process.exit(ejecutar(SUB[cmd], args.slice(1)))
