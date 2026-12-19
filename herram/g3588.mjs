#!/usr/bin/env node
// -*- coding: utf-8 -*-
// CLI unificado para G3588, artículos y anidación (REQ/14).
import { ejecutar, esAyuda, uso } from './lib/cli.js'

const SUB = {
  analizar: 'analizar-anidacion.mjs',
  verificar: 'verifica-anidados.mjs',
  concordancia: 'verifica-concordancia.mjs',
  reporte: 'reporte-fase4.mjs',
  indefinidos: 'articulos-indefinidos.mjs',
  anidar: 'anida-3588.mjs',
  normalizar: 'normaliza-3588.mjs',
  particulas: 'ajusta-particulas.mjs',
  'sustantivo-funcion': 'arregla-sustantivo-funcion.mjs',
  separar: 'aplicar-separar.mjs',
}

const AYUDA = {
  analizar: 'clasifica <wi> anidados y vacíos (--solo separar|fusion|locucion|especial|anidar)',
  verificar: 'detecta/corrige anidación, artículo y R2 (--diff, --texto, --apply)',
  concordancia: 'concordancia artículo↔sustantivo (--verbose)',
  reporte: 'inventario Fase 4 A–H (--resumen)',
  indefinidos: 'busca un/una en G3588 (--verbose, --list)',
  anidar: 'anida artículos vacíos por R5 (--apply, --todos, --vacios, --articulos)',
  normalizar: 'normaliza G3588 (--apply, --solo-articulos, --solo-que, --solo-contracciones)',
  particulas: 'mueve partículas/relativos al <wi> (--apply, --todos, --verbose)',
  'sustantivo-funcion': 'corrige sustantivo etiquetado como palabra funcional (--dry-run)',
  separar: 'aplica decisiones de herram/data/separar.json',
}

const args = process.argv.slice(2)
const cmd = args[0]

if (!cmd || esAyuda(args) || !SUB[cmd]) {
  uso('g3588.mjs', AYUDA)
  process.exit(cmd && !esAyuda(args) ? 1 : 0)
}

let resto = args.slice(1)
let script = SUB[cmd]

if (cmd === 'anidar') {
  const modoVacios = resto.includes('--vacios')
  const modoArticulos = resto.includes('--articulos')
  if (modoVacios && modoArticulos) {
    console.error('g3588.mjs anidar: --vacios y --articulos son excluyentes')
    process.exit(1)
  }
  resto = resto.filter(a => a !== '--vacios' && a !== '--articulos')
  if (modoVacios) script = 'anida-vacios.mjs'
  else if (modoArticulos) script = 'anida-articulos.mjs'
}

process.exit(ejecutar(script, resto))
