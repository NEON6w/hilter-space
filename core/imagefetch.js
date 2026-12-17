'use strict'
const axios = require('axios')

const MAGIC = [
    { bytes: [0xFF, 0xD8, 0xFF], mime: 'image/jpeg' },
    { bytes: [0x89, 0x50, 0x4E, 0x47], mime: 'image/png' },
    { bytes: [0x47, 0x49, 0x46, 0x38], mime: 'image/gif' },
    { bytes: [0x52, 0x49, 0x46, 0x46], mime: 'image/webp', riffCheck: true }
]
function sniffImageBuffer(buf) {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null
    for (const m of MAGIC) {
        if (m.bytes.every((b, i) => buf[i] === b)) {
            if (m.riffCheck && buf.slice(8, 12).toString('ascii') !== 'WEBP') continue
            return m.mime
        }
    }
    return null
}

async function fetchImageOrJson(url, params = {}, timeout = 30000) {
    const res = await axios.get(url, { params, timeout, responseType: 'arraybuffer' })
    const buf = Buffer.from(res.data)
    const mime = sniffImageBuffer(buf)
    if (mime) return { buffer: buf, mime }

    let data
    try { data = JSON.parse(buf.toString('utf8')) }
    catch { throw new Error('response is neither a recognizable image nor valid JSON') }

    if (data?.status === false) throw new Error(data.error || data.message || 'API returned an error')
    const imgUrl = data?.image_url || data?.url || data?.result?.url || data?.result?.image ||
        data?.images?.[0] || data?.result?.images?.[0] || data?.data?.url || data?.data?.image
    if (!imgUrl) {
        console.log('[fetchImageOrJson] no image field found, raw:', JSON.stringify(data).slice(0, 300))
        throw new Error('no image found in response')
    }
    return { url: imgUrl, mime: null }
}

module.exports = { fetchImageOrJson, sniffImageBuffer }
