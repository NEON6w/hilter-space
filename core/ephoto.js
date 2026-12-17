'use strict'
const { fetchImageOrJson } = require('./imagefetch')
const axios = require('axios')
const cheerio = require('cheerio')

const NEW_EFFECTS = {
    advancedglow: 'https://prexzyapis.com/advancedglow', hologram3d: 'https://prexzyapis.com/freecreate',
    gradienttext: 'https://prexzyapis.com/gradienttext', style1917: 'https://prexzyapis.com/style1917',
    cartoonstyle: 'https://prexzyapis.com/cartoonstyle', blackpinkstyle: 'https://prexzyapis.com/blackpinkstyle',
    blackpinklogo: 'https://prexzyapis.com/blackpinklogo', logomaker: 'https://prexzyapis.com/logomaker',
    galaxystyle: 'https://prexzyapis.com/galaxystyle', makingneon: 'https://prexzyapis.com/makingneon',
    deletingtext: 'https://prexzyapis.com/deletingtext', effectclouds: 'https://prexzyapis.com/effectclouds',
    luxurygold: 'https://prexzyapis.com/luxurygold', lighteffects: 'https://prexzyapis.com/lighteffects',
    glowingtext: 'https://prexzyapis.com/glowingtext', glitchtext: 'https://prexzyapis.com/glitchtext',
    galaxywallpaper: 'https://prexzyapis.com/galaxywallpaper', writetext: 'https://prexzyapis.com/writetext',
    watercolortext: 'https://prexzyapis.com/watercolortext', underwatertext: 'https://prexzyapis.com/underwatertext',
    typographytext: 'https://prexzyapis.com/typographytext', summerbeach: 'https://prexzyapis.com/summerbeach'
}

async function generateEphoto360Image(pageUrl, texts = []) {
    const pageRes = await axios.get(pageUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 15000 })
    const $ = cheerio.load(pageRes.data)
    const form = $('#form_effect')
    const action = form.attr('action') || pageUrl
    const formData = new URLSearchParams()
    form.find('input[type=hidden]').each((i, el) => formData.append($(el).attr('name'), $(el).attr('value') || ''))
    form.find('input[type=text]').each((i, el) => { if (texts[i] !== undefined) formData.append($(el).attr('name'), texts[i]) })
    formData.append('submit', 'GO')
    const submitRes = await axios.post(action, formData.toString(), { headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0' }, timeout: 20000 })
    const $$ = cheerio.load(submitRes.data)
    const imgUrl = $$('#thi img').attr('src') || $$('.picture-info img').attr('src')
    if (!imgUrl) throw new Error('ephoto360 fallback failed — layout may have changed')
    return imgUrl.startsWith('http') ? imgUrl : 'https://en.ephoto360.com' + imgUrl
}
const FALLBACK_MAP = {
    glowingtext: 'https://en.ephoto360.com/advanced-glow-effects-74.html',
    galaxystyle: 'https://en.ephoto360.com/making-neon-light-text-effect-with-galaxy-style-521.html',
    galaxywallpaper: 'https://en.ephoto360.com/create-galaxy-wallpaper-mobile-online-528.html',
    watercolortext: 'https://en.ephoto360.com/create-a-watercolor-text-effect-online-655.html'
}

async function generateEffect(key, text) {
    const base = NEW_EFFECTS[key]
    if (!base) throw new Error('unknown effect: ' + key)
    try {
        const r = await fetchImageOrJson(base, { text }, 20000)
        return r.buffer || r.url
    } catch (primaryErr) {
        const fbUrl = FALLBACK_MAP[key]
        if (!fbUrl) throw primaryErr
        console.log('[ephoto:' + key + '] primary failed (' + primaryErr.message + '), trying ephoto360 fallback')
        return generateEphoto360Image(fbUrl, [text])
    }
}

module.exports = { generateEffect, NEW_EFFECTS }
