#!/usr/bin/env node
// -*- coding: utf-8 -*-
import { esAyuda, uso, ejecutarRun } from './lib/cli.js'
import * as anida from './lib/g3588/anida.js'
import * as anidaArticulos from './lib/g3588/anida-articulos.js'
import * as anidaVacios from './lib/g3588/anida-vacios.js'
import * as normalizar from './lib/g3588/normalizar.js'
import * as particulas from './lib/g3588/particulas.js'
import * as sustantivoFuncion from './lib/g3588/sustantivo-funcion.js'
import * as separar from './lib/g3588/separar.js'
import * as conciliar from './lib/g3588/conciliar.js'
import * as separarArticulo from './lib/g3588/separar-articulo.js'
import * as separarPronombre from './lib/g3588/separar-pronombre.js'
import * as anidados from './lib/validators/anidados.js'

const SUB = {
  anidar: anida,
  normalizar,
  particulas,
  'sustantivo-funcion': sustantivoFuncion,
  separar,
  conciliar,
  'separar-articulo': separarArticulo,
  'separar-pronombre': separarPronombre,
  corregir: anidados,
}

const AYUDA = {
  anidar: 'anida artículos vacíos por R5 (--apply, --todos, --vacios, --articulos)',
  normalizar: 'normaliza G3588 (--apply, --solo-articulos, --solo-que, --solo-contracciones)',
  particulas: 'mueve partículas y relativos al <wi> (--apply, --todos, --verbose)',
  'sustantivo-funcion': 'corrige sustantivo etiquetado como palabra funcional (--dry-run)',
  separar: 'aplica decisiones de herram/data/separar.json',
  conciliar: 'reanida G3588 vacío en el <wi> de su dueño griego (--apply, --verbose)',
  'separar-articulo': 'separa el artículo inicial en su <wi> R4 (--apply, --verbose)',
  'separar-pronombre': 'separa prefijos (pronombre/relativo/prep.) iniciales en su <wi> (--apply, --verbose, --solo=)',
  corregir: 'aplica R2 y artículo-prep (--apply, --diff, --texto, --base=REF)',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('g3588.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

let resto = args.slice(1)
let modulo = SUB[cmd]
if (cmd === 'anidar') {
  const modoVacios = resto.includes('--vacios')
  const modoArticulos = resto.includes('--articulos')
  if (modoVacios && modoArticulos) {
    console.error('g3588.mjs anidar: --vacios y --articulos son excluyentes')
    process.exit(1)
  }
  resto = resto.filter((a) => a !== '--vacios' && a !== '--articulos')
  if (modoVacios) modulo = anidaVacios
  else if (modoArticulos) modulo = anidaArticulos
}

await ejecutarRun(modulo.run, resto)
