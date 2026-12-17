const fs = require('fs')
const os = require('os')
const path = require('path')
const crypto = require('crypto')
const axios = require('axios')
const { execSync } = require('child_process')
const { getBuffer, fetchJson } = require('./util')
const { downloadMediaMessage, downloadContentFromMessage } = require('@whiskeysockets/baileys')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

function loadJSON(fp, d = {}) { if (!fs.existsSync(fp)) { fs.writeFileSync(fp, JSON.stringify(d, null, 2)); return d } try { return JSON.parse(fs.readFileSync(fp)) } catch { return d } }
function saveJSON(fp, data) { fs.writeFileSync(fp, JSON.stringify(data, null, 2)) }
const autodlPath = path.join(__dirname, 'autodl.json')
function tmpFile(ext) { return path.join(os.tmpdir(), Date.now() + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext) }

function getAutoDlChats() { return loadJSON(autodlPath, []) }
function saveAutoDlChats(list) { saveJSON(autodlPath, list) }
function isAutoDlEnabled(chatId) { return getAutoDlChats().includes(chatId) }
function addAutoDlChat(chatId) { const l = getAutoDlChats(); if (!l.includes(chatId)) { l.push(chatId); saveAutoDlChats(l) }; return true }
function removeAutoDlChat(chatId) { saveAutoDlChats(getAutoDlChats().filter(id => id !== chatId)); return true }

async function videoBufferToWebp(buffer) {
    const tmpIn = tmpFile('mp4'), tmpOut = tmpIn.replace('.mp4', '.webp')
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -i "' + tmpIn + '" -vcodec libwebp -filter:v fps=fps=10 -lossless 0 -compression_level 6 -q:v 50 -loop 0 -preset default -an -vsync 0 -s 512:512 "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function videoBufferToFrame(buffer) {
    const tmpIn = tmpFile('mp4'), tmpOut = tmpIn.replace('.mp4', '.png')
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -ss 00:00:01 -i "' + tmpIn + '" -frames:v 1 "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function webpBufferToMp4(buffer) {
    const tmpIn = tmpFile('webp'), tmpOut = tmpIn.replace('.webp', '.mp4')
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -i "' + tmpIn + '" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function videoBufferToAudio(buffer, format = 'mp3') {
    const tmpIn = tmpFile('mp4'), tmpOut = tmpIn.replace('.mp4', '.' + format)
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -i "' + tmpIn + '" -vn -acodec ' + (format === 'mp3' ? 'libmp3lame' : 'aac') + ' "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function applyAudioEffect(buffer, ffmpegArgs) {
    const tmpIn = tmpFile('mp4'), tmpOut = tmpFile('mp4')
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -i "' + tmpIn + '" ' + ffmpegArgs.join(' ') + ' "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function imageBufferToWebp(buffer) {
    const tmpIn = tmpFile('png'), tmpOut = tmpIn.replace('.png', '.webp')
    fs.writeFileSync(tmpIn, buffer)
    try {
        execSync('ffmpeg -y -i "' + tmpIn + '" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba" -lossless 0 -q:v 50 -compression_level 6 "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function imageBufferToShapedWebp(buffer, shape = 'circle') {
    const tmpIn = tmpFile('png'), tmpOut = tmpIn.replace('.png', '.webp')
    fs.writeFileSync(tmpIn, buffer)
    try {
        try {
            execSync('ffmpeg -y -i "' + tmpIn + '" -vf "scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=rgba,geq=r=\'r(X,Y)\':g=\'g(X,Y)\':b=\'b(X,Y)\':a=\'if(gt(pow(X-256,2)+pow(Y-256,2),65536),0,255)\'" -lossless 0 -q:v 50 "' + tmpOut + '"', { stdio: 'ignore' })
            return fs.readFileSync(tmpOut)
        } catch (geqErr) {
            console.log('[imageBufferToShapedWebp] mask failed, plain webp:', geqErr.message)
            return imageBufferToWebp(buffer)
        }
    } finally { try { fs.unlinkSync(tmpIn) } catch {}; try { fs.unlinkSync(tmpOut) } catch {} }
}

async function writeStickerExif(webpBuffer, { packname, author } = {}) {
    const webpmux = require('node-webpmux')
    const img = new webpmux.Image()
    const json = { 'sticker-pack-id': crypto.randomBytes(16).toString('hex'), 'sticker-pack-name': packname || 'HILTER', 'sticker-pack-publisher': author || 'NEON', emojis: ['🤖'] }
    const exifAttr = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
    const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf-8')
    const exif = Buffer.concat([exifAttr, jsonBuffer])
    exif.writeUIntLE(jsonBuffer.length, 14, 4)
    await img.load(webpBuffer)
    img.exif = exif
    return img.save(null)
}

async function readStickerExif(webpBuffer) {
    const webpmux = require('node-webpmux')
    const img = new webpmux.Image()
    await img.load(webpBuffer)
    if (!img.exif) return null
    try { return JSON.parse(img.exif.slice(22).toString()) } catch { return null }
}

async function bufferToSticker(buffer, { packname, author, isVideo, shape } = {}) {
    let raw
    if (isVideo) raw = await videoBufferToWebp(buffer)
    else if (shape) raw = await imageBufferToShapedWebp(buffer, shape)
    else raw = await imageBufferToWebp(buffer)
    return writeStickerExif(raw, { packname, author })
}

async function generateBlackSquare(size = 720) {
    const tmpOut = tmpFile('jpg')
    try {
        execSync('ffmpeg -y -f lavfi -i "color=c=black:s=' + size + 'x' + size + '" -frames:v 1 "' + tmpOut + '"', { stdio: 'ignore' })
        return fs.readFileSync(tmpOut)
    } finally { try { fs.unlinkSync(tmpOut) } catch {} }
}

async function audioBufferToBlackVideo(audioBuffer) {
    const imgPath = tmpFile('jpg'), audioPath = tmpFile('mp3'), outPath = tmpFile('mp4')
    fs.writeFileSync(imgPath, await generateBlackSquare())
    fs.writeFileSync(audioPath, audioBuffer)
    try {
        execSync('ffmpeg -y -loop 1 -i "' + imgPath + '" -i "' + audioPath + '" -c:v libx264 -tune stillimage -c:a aac -b:a 192k -pix_fmt yuv420p -shortest "' + outPath + '"', { stdio: 'ignore' })
        return fs.readFileSync(outPath)
    } finally { try { fs.unlinkSync(imgPath) } catch {}; try { fs.unlinkSync(audioPath) } catch {}; try { fs.unlinkSync(outPath) } catch {} }
}

async function tagAudioBuffer(buffer, { title, artist, coverBuffer } = {}) {
    const NodeID3 = require('node-id3')
    const tmpIn = tmpFile('mp3')
    fs.writeFileSync(tmpIn, buffer)
    try {
        const tags = { title: title || 'HILTER', artist: artist || 'NEON' }
        if (coverBuffer) tags.image = { mime: 'image/jpeg', type: { id: 3, name: 'front cover' }, description: 'cover', imageBuffer: coverBuffer }
        NodeID3.write(tags, tmpIn)
        return fs.readFileSync(tmpIn)
    } finally { try { fs.unlinkSync(tmpIn) } catch {} }
}

const audioCache = new Map()
const AUDIO_TTL = 30 * 60 * 1000

function cacheAudio(buffer) {
    const code = crypto.randomBytes(2).toString('hex')
    audioCache.set(code, { buffer, at: Date.now() })
    setTimeout(() => audioCache.delete(code), AUDIO_TTL)
    while (audioCache.size > 200) audioCache.delete(audioCache.keys().next().value)
    return code
}

function takeAudio(code) {
    const k = String(code || '').toLowerCase().trim()
    const v = audioCache.get(k)
    if (!v) return null
    if (Date.now() - v.at > AUDIO_TTL) { audioCache.delete(k); return null }
    return v.buffer
}

function looksLikeMp3(buf) {
    if (!buf?.length) return false
    return buf.slice(0, 3).toString('latin1') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
}

async function toMp3(buffer) {
    if (looksLikeMp3(buffer)) return buffer
    return videoBufferToAudio(buffer, 'mp3')
}

async function stickerWithAudio(videoBuffer, audioBuffer, { packname, author } = {}) {
    const webp = await videoBufferToWebp(videoBuffer)
    const sticker = await writeStickerExif(webp, { packname, author })
    const audio = audioBuffer ? await toMp3(audioBuffer) : null
    return { sticker, audio }
}

function unwrapViewOnce(message) {
    let cur = message, viewOnce = false
    for (let i = 0; i < 6 && cur; i++) {
        const vo = cur.viewOnceMessage || cur.viewOnceMessageV2 || cur.viewOnceMessageV2Extension
        if (vo?.message) { viewOnce = true; cur = vo.message; continue }
        const wrap = cur.ephemeralMessage || cur.documentWithCaptionMessage
        if (wrap?.message) { cur = wrap.message; continue }
        break
    }
    const type = cur?.imageMessage ? 'image' : cur?.videoMessage ? 'video' : cur?.audioMessage ? 'audio' : null
    return { cur, type, media: type ? cur[type + 'Message'] : null, viewOnce }
}

async function downloadViewOnce(sock, key, sources) {
    const notes = []
    const usable = (sources || []).filter(([, msg]) => msg)
    if (!usable.length) return { ok: false, notes: ['no copy of that message on record'] }

    let found = null, buffer = null

    for (const [label, source] of usable) {
        const u = unwrapViewOnce(source)
        if (!u.type) { notes.push(label + ': nothing openable inside'); continue }

        try {
            buffer = await downloadMediaMessage({ key, message: u.cur }, 'buffer', {}, {
                reuploadRequest: msg => sock.updateMediaMessage(msg),
            })
        } catch (e1) {
            notes.push(label + ': ' + e1.message)
            try {
                const stream = await downloadContentFromMessage(u.media, u.type)
                const chunks = []
                for await (const chunk of stream) chunks.push(chunk)
                buffer = Buffer.concat(chunks)
            } catch (e2) {
                notes.push(label + ' retry: ' + e2.message)
                buffer = null
            }
        }

        if (Buffer.isBuffer(buffer) && buffer.length) { found = u; break }
        buffer = null
    }

    if (!found) return { ok: false, notes }
    return { ok: true, buffer, type: found.type, media: found.media, notes }
}

async function fetchText(url, opts = {}) {
    try {
        const r = await axios.get(url, { timeout: 15000, headers: { 'User-Agent': UA }, ...opts })
        return typeof r.data === 'string' ? r.data : JSON.stringify(r.data)
    } catch (e) { console.log('[dl] direct ' + url.slice(0, 60) + ':', e.message); return null }
}

const unescapeUrl = s => s ? s.replace(/\\u002F/g, '/').replace(/\\\//g, '/').replace(/\\u0026/g, '&') : s

async function tryEndpoints(endpoints, urlParam, extractFn) {
    for (const ep of endpoints) {
        try {
            const { data } = await axios.get(ep, { params: { url: urlParam }, timeout: 15000 })
            const result = extractFn(data)
            if (result) return result
            console.log('[dl] ' + ep + ' no usable field')
        } catch (e) { console.log('[dl] ' + ep + ' failed:', e.message) }
    }
    return null
}

async function ytDirect(url) {
    const ytdl = require('@distube/ytdl-core')
    if (!ytdl.validateURL(url)) return null
    try {
        const info = await ytdl.getInfo(url)
        const title = info.videoDetails?.title || 'YouTube Video'
        for (const q of ['18', '22', 'highest']) {
            try {
                const f = ytdl.chooseFormat(info.formats, { quality: q })
                if (f?.url) return { url: f.url, title }
            } catch {}
        }
        const any = info.formats.find(f => f.hasVideo && f.url)
        if (any?.url) return { url: any.url, title }
    } catch (e) { console.log('[ytDirect]', e.message) }
    return null
}

async function ytVideo(url) {
    const direct = await ytDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/download/savetube', 'https://apis.davidcyril.name.ng/youtube/mp4', 'https://apis.davidcyril.name.ng/download/ytmp4', 'https://apis.davidcyril.name.ng/download/ytdl-rapid']
    const result = await tryEndpoints(eps, url, d => { const u = d?.result?.url || d?.result?.download || d?.url || d?.download; return u ? { url: u, title: d?.result?.title || d?.title || 'YouTube Video' } : null })
    if (result) return result
    throw new Error('all youtube video sources failed')
}

async function ytAudio(url) {
    try {
        const ytdl = require('@distube/ytdl-core')
        if (ytdl.validateURL(url)) {
            const info = await ytdl.getInfo(url)
            const title = info.videoDetails?.title || 'YouTube Audio'
            try {
                const f = ytdl.chooseFormat(info.formats, { quality: 'highestaudio', filter: 'audioonly' })
                if (f?.url) return { url: f.url, title }
            } catch {}
            const any = info.formats.find(f => f.audioBitrate && !f.hasVideo && f.url)
            if (any?.url) return { url: any.url, title }
        }
    } catch (e) { console.log('[ytAudio] direct:', e.message) }
    const eps = ['https://apis.davidcyril.name.ng/play', 'https://apis.davidcyril.name.ng/song', 'https://prexzyapis.com/download/ytmp3']
    const result = await tryEndpoints(eps, url, d => { const u = d?.result?.url || d?.result?.download || d?.url || d?.download; return u ? { url: u, title: d?.result?.title || d?.title || 'YouTube Audio' } : null })
    if (result) return result
    throw new Error('all youtube audio sources failed')
}

async function ytSearch(query) {
    const yts = require('yt-search')
    const r = await yts(query)
    const video = r?.videos?.[0]
    if (!video) throw new Error('no results found')
    return video
}

async function tiktokDirect(url) {
    const html = await fetchText(url)
    if (!html) return null
    const m = html.match(/"playAddr":"([^"]+)"/) || html.match(/"downloadAddr":"([^"]+)"/)
    if (!m) return null
    const v = unescapeUrl(m[1])
    if (!v) return null
    const t = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    return { videoUrl: v, title: t ? t[1].trim() : '' }
}

async function tiktokDl(url) {
    const direct = await tiktokDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/download/tiktokv4', 'https://apis.davidcyril.name.ng/download/tiktokv3', 'https://apis.davidcyril.name.ng/download/tiktokv2', 'https://apis.davidcyril.name.ng/download/tiktok', 'https://apis.davidcyril.name.ng/download/savetik', 'https://prexzyapis.com/download/tiktokvideo', 'https://prexzyapis.com/download/tiktokV3', 'https://prexzyapis.com/download/tik']
    const result = await tryEndpoints(eps, url, d => { const v = d?.result?.video || d?.result?.url || d?.video || d?.url || d?.data?.play; return v ? { videoUrl: v, title: d?.result?.title || d?.title || '' } : null })
    if (result) return result
    throw new Error('all tiktok endpoints failed')
}

async function twitterDirect(url) {
    const m = url.match(/status\/(\d+)/)
    if (!m) return null
    const j = await fetchJson('https://api.fxtwitter.com/status/' + m[1])
    const v = j?.tweet?.media?.videos?.[0]?.url || j?.tweet?.media?.photos?.[0]?.url
    if (!v) return null
    return { mediaUrl: v }
}

async function twitterDl(url) {
    const direct = await twitterDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/twitter', 'https://apis.davidcyril.name.ng/twitterV2', 'https://apis.davidcyril.name.ng/download/inthistweet', 'https://apis.davidcyril.name.ng/download/xdownloader', 'https://prexzyapis.com/download/twitter']
    const result = await tryEndpoints(eps, url, d => { const v = d?.result?.url || d?.result?.[0]?.url || d?.url || d?.data?.url || d?.video; return v ? { mediaUrl: v } : null })
    if (result) return result
    throw new Error('all twitter endpoints failed')
}

async function facebookDirect(url) {
    const html = await fetchText(url)
    if (!html) return null
    const hd = html.match(/"playable_url_quality_hd":"([^"]+)"/) || html.match(/hd_src:"([^"]+)"/)
    const sd = html.match(/"playable_url":"([^"]+)"/) || html.match(/sd_src:"([^"]+)"/)
    if (!hd && !sd) return null
    return { hdUrl: hd ? unescapeUrl(hd[1]) : null, sdUrl: sd ? unescapeUrl(sd[1]) : null }
}

async function facebookDl(url) {
    const direct = await facebookDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/facebook', 'https://apis.davidcyril.name.ng/facebook2', 'https://apis.davidcyril.name.ng/facebook3', 'https://prexzyapis.com/download/facebook', 'https://prexzyapis.com/download/facebookv2']
    const result = await tryEndpoints(eps, url, d => { const hd = d?.result?.hd || d?.hd, sd = d?.result?.sd || d?.sd || d?.result?.url || d?.url; return (hd || sd) ? { hdUrl: hd, sdUrl: sd } : null })
    if (result) return result
    throw new Error('all facebook endpoints failed')
}

async function instagramDirect(url) {
    const clean = url.split('?')[0].replace(/\/$/, '')
    const j = await fetchJson(clean + '/?__a=1&__d=dis')
    const node = j?.graphql?.shortcode_media || j?.items?.[0]
    const v = node?.video_url || node?.image_versions2?.candidates?.[0]?.url
    if (!v) return null
    return { mediaUrl: v }
}

async function instagramDl(url) {
    const direct = await instagramDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/instagram', 'https://apis.davidcyril.name.ng/download/seekin', 'https://prexzyapis.com/download/instagram', 'https://prexzyapis.com/download/igv2']
    const result = await tryEndpoints(eps, url, d => { const v = d?.result?.[0]?.url || d?.result?.url || d?.url || d?.data?.[0]?.url; return v ? { mediaUrl: v } : null })
    if (result) return result
    throw new Error('all instagram endpoints failed')
}

async function pinterestDirect(url) {
    const html = await fetchText(url)
    if (!html) return null
    const v = html.match(/"url":"(https:[^"]+?\.mp4[^"]*)"/)
    const i = html.match(/"url":"(https:[^"]+?\.(?:jpg|png|jpeg)[^"]*)"/)
    if (!v && !i) return null
    return { videoUrl: v ? unescapeUrl(v[1]) : null, imageUrl: i ? unescapeUrl(i[1]) : null }
}

async function pinterestDl(url) {
    const direct = await pinterestDirect(url)
    if (direct) return direct
    const eps = ['https://apis.davidcyril.name.ng/download/pinterest', 'https://prexzyapis.com/download/pinterest', 'https://prexzyapis.com/download/pinterestV2']
    const result = await tryEndpoints(eps, url, d => { const v = d?.result?.video || d?.video, i = d?.result?.image || d?.result?.url || d?.image || d?.url; return (v || i) ? { videoUrl: v, imageUrl: i } : null })
    if (result) return result
    throw new Error('all pinterest endpoints failed')
}

module.exports = {
    loadJSON, saveJSON, tmpFile,
    getAutoDlChats, saveAutoDlChats, isAutoDlEnabled, addAutoDlChat, removeAutoDlChat,
    videoBufferToWebp, videoBufferToFrame, webpBufferToMp4, videoBufferToAudio,
    applyAudioEffect, imageBufferToWebp, imageBufferToShapedWebp,
    writeStickerExif, readStickerExif, bufferToSticker,
    generateBlackSquare, audioBufferToBlackVideo, tagAudioBuffer,
    cacheAudio, takeAudio, looksLikeMp3, toMp3, stickerWithAudio,
    unwrapViewOnce, downloadViewOnce,
    ytVideo, ytAudio, ytSearch, tiktokDl, twitterDl, facebookDl, instagramDl, pinterestDl,
}
