#!/usr/bin/env node
// -*- coding: utf-8 -*-
import { esAyuda, uso, ejecutarRun } from './lib/cli.js'
import * as numeracion from './lib/tr/numeracion.js'
import * as ediciones from './lib/tr/ediciones.js'
import * as diferencias from './lib/tr/diferencias.js'
import * as nombres from './lib/tr/nombres.js'
import * as morfologia from './lib/tr/morfologia.js'

const SUB = {
  numeracion,
  ediciones,
  diferencias,
  nombres,
  morfologia,
}

const AYUDA = {
  numeracion: 'compara posiciones Strong de SpaTDP con Stephanus (STV)',
  ediciones: 'compara ediciones TR (STV/SCR/W27)',
  diferencias: 'lecturas alternativas en ref/tr_parsed/*.UTR',
  nombres: 'compara nombres propios SpaTDP↔RVG (--strong G####)',
  morfologia: 'compara morfología KJV2003 vs TR/UTR (--verbose)',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('compara-tr.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

await ejecutarRun(SUB[cmd].run, args.slice(1))
