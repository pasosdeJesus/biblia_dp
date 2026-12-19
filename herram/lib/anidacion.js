// -*- coding: utf-8 -*-
// Módulo de anidación compartido. El analizador vive en comandos/ y su
// ejecución directa está protegida; aquí se reexporta para uso de librerías
// y de nuevos CLI.
export { classify, findNestedWi } from './comandos/analizar-anidacion.mjs'
