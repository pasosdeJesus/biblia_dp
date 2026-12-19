#!/usr/bin/env node
// -*- coding: utf-8 -*-
// CLI unificado de comparaciones contra el Textus Receptus (REQ/14).
import { ejecutar, esAyuda, uso } from './lib/cli.js'

const SUB = {
  numeracion: 'compara-numeracion-tr.mjs',
  ediciones: 'compara-ediciones-tr.mjs',
  diferencias: 'diferencias-tr.mjs',
  nombres: 'compara-nombres.mjs',
}

const AYUDA = {
  numeracion: 'compara posiciones Strong de SpaTDP con Stephanus (STV)',
  ediciones: 'compara ediciones TR (STV/SCR/W27)',
  diferencias: 'lecturas alternativas en ref/tr_parsed/*.UTR',
  nombres: 'compara nombres propios SpaTDP↔RVG (--strong G####)',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('compara-tr.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

process.exit(ejecutar(SUB[cmd], args.slice(1)))
