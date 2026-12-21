// -*- coding: utf-8 -*-
export function hijos(el) {
  const a = []
  for (let i = 0; i < el.childNodes.length; i++) a.push(el.childNodes[i])
  return a
}

export function texto(n) {
  let s = ''
  for (const c of hijos(n)) {
    if (c.nodeType === 3) s += c.nodeValue
    else if (c.nodeType === 1 && c.tagName !== 'rf') s += texto(c)
  }
  return s.trim()
}

export function esWi(n) {
  return n.nodeType === 1 && n.tagName === 'wi'
}

export function es3588(n) {
  return /^3588,\d+[a-z]*,/.test(n.getAttribute('value') || '')
}

export function vacio(n) {
  return hijos(n).every((c) => (c.nodeType === 3 && !c.nodeValue.trim()) || (c.nodeType === 1 && c.tagName === 'rf'))
}

export function valorPos(v) {
  const m = (v || '').match(/^(\d+),(\d+[a-z]*),?/)
  return m ? { strong: m[1], pos: m[2] } : null
}
