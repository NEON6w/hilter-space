'use strict'
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const DIGITS = '0123456789'

const MATH_BLOCKS = {
    bold: [0x1D400,0x1D41A,0x1D7CE], italic: [0x1D434,0x1D44E,null], boldItalic: [0x1D468,0x1D482,null],
    script: [0x1D49C,0x1D4B6,null], boldScript: [0x1D4D0,0x1D4EA,null], fraktur: [0x1D504,0x1D51E,null],
    boldFraktur: [0x1D56C,0x1D586,null], doubleStruck: [0x1D538,0x1D552,0x1D7D8],
    sans: [0x1D5A0,0x1D5BA,0x1D7E2], sansBold: [0x1D5D4,0x1D5EE,0x1D7EC],
    sansItalic: [0x1D608,0x1D622,null], sansBoldItalic: [0x1D63C,0x1D656,null], monospace: [0x1D670,0x1D68A,0x1D7F6]
}
const EXCEPTIONS = {
    script: { B:0x212C,E:0x2130,F:0x2131,H:0x210B,I:0x2110,L:0x2112,M:0x2133,R:0x211B,e:0x212F,g:0x210A,o:0x2134 },
    fraktur: { C:0x212D,H:0x210C,I:0x2111,R:0x211C,Z:0x2128 },
    doubleStruck: { C:0x2102,H:0x210D,N:0x2115,P:0x2119,Q:0x211A,R:0x211D,Z:0x2124 }
}
const SIMPLE_BLOCKS = { fullwidth: [0xFF21,0xFF41,0xFF10], circled: [0x24B6,0x24D0,0x2460], regionalIndicator: [0x1F1E6,null,null] }

function mathStyle(ch, name) {
    const [u0,l0,d0] = MATH_BLOCKS[name]
    const exc = EXCEPTIONS[name]
    if (exc && exc[ch] !== undefined) return String.fromCodePoint(exc[ch])
    const u = UPPER.indexOf(ch); if (u !== -1) return String.fromCodePoint(u0 + u)
    const l = LOWER.indexOf(ch); if (l !== -1) return String.fromCodePoint(l0 + l)
    if (d0 !== null) { const d = DIGITS.indexOf(ch); if (d !== -1) return String.fromCodePoint(d0 + d) }
    return ch
}
function simpleStyle(ch, name) {
    const [u0,l0,d0] = SIMPLE_BLOCKS[name]
    const u = UPPER.indexOf(ch); if (u !== -1) return String.fromCodePoint(u0 + u)
    if (l0 !== null) { const l = LOWER.indexOf(ch); if (l !== -1) return String.fromCodePoint(l0 + l) }
    else { const l = LOWER.indexOf(ch); if (l !== -1) return String.fromCodePoint(u0 + l) }
    if (d0 !== null) {
        if (ch === '0' && name === 'circled') return '\u24EA'
        const d = '123456789'.indexOf(ch); if (d !== -1) return String.fromCodePoint(d0 + d)
    }
    return ch
}
function circledNegative(ch) {
    const u = UPPER.indexOf(ch.toUpperCase()); if (u !== -1) return String.fromCodePoint(0x1F150 + u)
    if (ch === '0') return '\u24FF'
    const d = '123456789'.indexOf(ch); if (d !== -1) return String.fromCodePoint(0x2776 + d)
    return ch
}
function parenthesized(ch) {
    const l = LOWER.indexOf(ch.toLowerCase()); if (l !== -1) return String.fromCodePoint(0x249C + l)
    const d = '123456789'.indexOf(ch); if (d !== -1) return String.fromCodePoint(0x2474 + d)
    return ch
}
const SMALL_CAPS = { A:'\u1D00',B:'\u0299',C:'\u1D04',D:'\u1D05',E:'\u1D07',F:'\uA730',G:'\u0262',H:'\u029C',I:'\u026A',J:'\u1D0A',K:'\u1D0B',L:'\u029F',M:'\u1D0D',N:'\u0274',O:'\u1D0F',P:'\u1D18',Q:'\uA7AF',R:'\u0280',T:'\u1D1B',U:'\u1D1C',V:'\u1D20',W:'\u1D21',Y:'\u028F',Z:'\u1D22' }
function smallCaps(ch) { return SMALL_CAPS[ch.toUpperCase()] || ch }
const SUPERSCRIPT = { 0:'\u2070',1:'\u00B9',2:'\u00B2',3:'\u00B3',4:'\u2074',5:'\u2075',6:'\u2076',7:'\u2077',8:'\u2078',9:'\u2079',A:'\u1D2C',B:'\u1D2E',D:'\u1D30',E:'\u1D31',G:'\u1D33',H:'\u1D34',I:'\u1D35',J:'\u1D36',K:'\u1D37',L:'\u1D38',M:'\u1D39',N:'\u1D3A',O:'\u1D3C',P:'\u1D3E',R:'\u1D3F',T:'\u1D40',U:'\u1D41',W:'\u1D42',a:'\u1D43',b:'\u1D47',d:'\u1D48',e:'\u1D49',g:'\u1D4D',h:'\u02B0',i:'\u2071',j:'\u02B2',k:'\u1D4F',l:'\u02E1',m:'\u1D50',n:'\u207F',o:'\u1D52',p:'\u1D56',r:'\u02B3',t:'\u1D57',u:'\u1D58',v:'\u1D5B',w:'\u02B7' }
function superscript(ch) { return SUPERSCRIPT[ch] || ch }
const UPSIDE_DOWN = { a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',A:'∀',B:'q',C:'Ɔ',D:'p',E:'Ǝ',F:'Ⅎ',G:'⅁',H:'H',I:'I',J:'ſ',K:'ʞ',L:'˥',M:'W',N:'N',O:'O',P:'Ԁ',Q:'Q',R:'ɹ',S:'S',T:'┴',U:'∩',V:'Λ',W:'M',X:'X',Y:'ʎ',Z:'Z',1:'Ɩ',2:'ᄅ',3:'Ɛ',4:'ㄣ',5:'ϛ',6:'9',7:'ㄥ',8:'8',9:'6',0:'0' }
function upsideDownChar(ch) { return UPSIDE_DOWN[ch] || ch }
const COMBINING = { strikethrough:'\u0336', underline:'\u0332', doubleUnderline:'\u0333', dotted:'\u0307', wavy:'\u0334' }
const ALL_STYLES = [...Object.keys(MATH_BLOCKS), ...Object.keys(SIMPLE_BLOCKS), 'circledNegative','parenthesized','smallCaps','superscript','upsideDown', ...Object.keys(COMBINING), 'mirror','spaced']

function styleChar(ch, styleName) {
    if (MATH_BLOCKS[styleName]) return mathStyle(ch, styleName)
    if (SIMPLE_BLOCKS[styleName]) return simpleStyle(ch, styleName)
    if (styleName === 'circledNegative') return circledNegative(ch)
    if (styleName === 'parenthesized') return parenthesized(ch)
    if (styleName === 'smallCaps') return smallCaps(ch)
    if (styleName === 'superscript') return superscript(ch)
    return ch
}
function styleText(text, styleName) {
    if (!text) return text
    if (styleName === 'upsideDown') return text.split('').reverse().map(upsideDownChar).join('')
    if (styleName === 'mirror') return text.split('').reverse().join('')
    if (styleName === 'spaced') return text.split('').join(' ')
    if (COMBINING[styleName]) { const mark = COMBINING[styleName]; return text.split('').map(ch => (ch===' '?ch:ch+mark)).join('') }
    if (styleName === 'regionalIndicator') return text.split('').map(ch => (ch===' '?' ':simpleStyle(ch.toUpperCase(),'regionalIndicator'))).join(' ')
    return text.split('').map(ch => styleChar(ch, styleName)).join('')
}
function changeFont(text, styleName = 'sansItalic') {
    if (!text) return text
    if (!ALL_STYLES.includes(styleName)) styleName = 'sansItalic'
    return text.split('\n').map(line => styleText(line, styleName)).join('\n')
}
function randomStyle() { return ALL_STYLES[Math.floor(Math.random() * ALL_STYLES.length)] }
function availableStyles() { return [...ALL_STYLES] }

module.exports = { changeFont, randomStyle, availableStyles, styleText, styleChar }
