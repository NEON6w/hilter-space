const axios = require('axios')

const PREXZY = 'https://prexzyapis.com'
const NEXO   = 'https://api.nexoracle.com'
const NEXO_KEY = 'free_key@maher_apis'


function extractText(data) {
    if (typeof data === 'string') return data.includes('<!DOCTYPE') ? null : data
    return data?.result || data?.response || data?.message || data?.answer
        || data?.text  || data?.reply  || data?.output || null
}

function isHtml(data) {
    if (typeof data === 'string') return data.trimStart().startsWith('<')
    return false
}

function extractApiError(e) {
    const body = e.response?.data
    if (!body) return e.message
    if (isHtml(body)) return 'endpoint returned HTML/404 page'
    if (typeof body === 'string') return body.slice(0, 200)
    return String(body.error || body.message || JSON.stringify(body)).slice(0, 200)
}

async function get(url, params, timeout = 20000) {
    const res = await axios.get(url, { params, timeout })
    if (isHtml(res.data)) throw new Error('server returned HTML/404 — endpoint is down')
    return res.data
}


async function askChatEverywhere(text)  { return extractText(await get(PREXZY + '/ai/chateverywhere', { text })) }
async function askCh(q)                 { return extractText(await get(PREXZY + '/ai/ch',             { q })) }
async function askAi4Chat(prompt)        { return extractText(await get(PREXZY + '/ai/ai4chat',        { prompt })) }
async function askGpt5(prompt)           { return extractText(await get(PREXZY + '/ai/askgpt5',        { prompt }, 25000)) }
async function askMistral(prompt)        { return extractText(await get(PREXZY + '/ai/mistral',        { prompt })) }
async function askGemini(prompt)         { return extractText(await get(PREXZY + '/ai/gemini',         { prompt })) }

async function askQwen(prompt) {
    try {
        const data = await get(PREXZY + '/ai/qwen', { prompt })
        const out  = extractText(data)
        if (!out) throw new Error('qwen returned empty response')
        return out
    } catch (e) {
        throw new Error('qwen service is not reachable — ' + extractApiError(e))
    }
}

const CHAT_CHAIN = [askChatEverywhere, askCh, askAi4Chat, askGpt5]

async function withRetry(fn, retries = 1, delayMs = 1500) {
    for (let attempt = 0; attempt <= retries; attempt++) {
        try { return await fn() }
        catch (e) {
            if (e.response?.status === 429 && attempt < retries) {
                await new Promise(r => setTimeout(r, delayMs)); continue
            }
            throw e
        }
    }
}

async function askAnyAI(prompt) {
    for (const fn of CHAT_CHAIN) {
        try {
            const out = await withRetry(() => fn(prompt))
            if (out && String(out).trim()) return String(out).trim()
        } catch (e) { console.log('[aiservice] chain step failed:', e.message) }
    }
    return null
}


async function generateAiArt(prompt, model, ratio) {
    const params = { prompt }
    if (model) params.model = model
    if (ratio) params.ratio = ratio

    try {
        const data = await get(PREXZY + '/ai/aiart', params, 30000)
        const url  = data?.image_url || data?.images?.[0] || data?.url
        if (url) return url
        throw new Error('no image url in response')
    } catch (prexzyErr) {
        console.log('[aiservice] prexzy aiart failed, trying nexoracle:', prexzyErr.message)
    }

    try {
        const data = await get(NEXO + '/ai/text-to-image', { apikey: NEXO_KEY, prompt }, 30000)
        const url  = data?.image_url || data?.images?.[0] || data?.url || data?.result
        if (url) return url
        throw new Error('nexoracle returned no image url')
    } catch (nexoErr) {
        console.log('[aiservice] nexoracle aiart also failed:', nexoErr.message)
    }

    throw new Error('aiart failed on all providers — both prexzy and nexoracle are unreachable right now')
}


async function generateAiArtVideo(prompt, engine, onProgress) {
    const params = { prompt }
    if (engine) params.engine = engine

    let data
    try {
        data = await get(PREXZY + '/ai/aiart-video', params, 25000)
    } catch (e) {
        throw new Error('aivideo submit failed: ' + extractApiError(e))
    }

    if (data?.status === false)
        throw new Error(data.error || data.message || 'video job rejected by server')

    const statusPath = data?.status_url
    if (!statusPath)
        throw new Error('aivideo: server gave no status_url — cannot poll for completion')

    const statusUrl = statusPath.startsWith('http') ? statusPath : PREXZY + statusPath

    for (let attempt = 1; attempt <= 20; attempt++) {
        await new Promise(r => setTimeout(r, 8000))
        if (onProgress) { try { await onProgress(attempt, 20) } catch {} }
        try {
            const d = await get(statusUrl, {}, 15000)
            const videoUrl = d?.video_url || d?.result?.video_url || d?.url || d?.output || d?.result?.url
            if (videoUrl) return videoUrl
            const s = String(d?.status || '').toLowerCase()
            if (s.includes('fail') || s.includes('error'))
                throw new Error(d?.error || d?.message || 'video generation failed on server')
        } catch (e) {
            console.log('[aivideo] poll attempt', attempt, 'failed:', e.message)
        }
    }
    throw new Error('aivideo timed out — check console for poll responses')
}

module.exports = {
    askAnyAI,
    askMistral,
    askGemini,
    askQwen,
    generateAiArt,
    generateAiArtVideo,
}

