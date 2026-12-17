const axios = require('axios')
const { scoped, setMany } = require('./db')

function ib(text) { return '_*' + text + '*_' }

function systemBox(label, meta, body) {
    const lines = ['┌── [ SYSTEM: ' + label + ' ] ───']
    meta.forEach(l => lines.push('│ ' + l))
    lines.push('├────────────────────────────')
    body.forEach(l => lines.push('│ ' + l))
    lines.push('└────────────────────────────')
    return lines.join('\n')
}

const DEFAULT_CONFIG = {
    mode: 'public', prefixes: ['!', '.', '?', '*'],
    botName: 'HILTER BOT', ownerName: 'NEON',
    OWNER_NUMBER: '', MODS: [],
    stickerPackname: 'HILTER', stickerAuthor: 'NEON',
    antidelete: false, antiedit: false, autoread: false,
    autoviewstatus: false, kickAndBlock: false, autolikestatus: false, alwaysonline: false,
    autotyping: false, autorecording: false, rejectcall: false, savestatus: false,
    statuslike: { enabled: false, emoji: '❤️' }
}

function deepMerge(base, patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch ?? base
    const out = { ...base }
    for (const [k, v] of Object.entries(patch)) {
        out[k] = (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object')
            ? deepMerge(base[k], v)
            : v
    }
    return out
}

async function loadConfig(botJid) {
    if (!botJid) throw new Error('loadConfig requires botJid')
    let envCfg = {}
    try { envCfg = require('../config') } catch { envCfg = {} }

    const dbCfg = await scoped(botJid).cfgAll() || {}
    const mods = envCfg.MODS
        ? String(envCfg.MODS).split(',').map(s => s.trim()).filter(Boolean)
        : (dbCfg.MODS || DEFAULT_CONFIG.MODS)

    return {
        ...deepMerge(DEFAULT_CONFIG, dbCfg),
        OWNER_NUMBER: envCfg.OWNER_NUMBER || dbCfg.OWNER_NUMBER || DEFAULT_CONFIG.OWNER_NUMBER,
        MODS: mods,
    }
}

async function saveConfig(botJid, cfg) {
    if (!botJid) throw new Error('saveConfig requires botJid')
    const patch = {}
    for (const [k, v] of Object.entries(cfg)) patch['config::' + k] = v
    return setMany(botJid, patch)
}

async function getConfigValue(botJid, key) {
    const v = await scoped(botJid).cfgGet(key)
    return v === null ? DEFAULT_CONFIG[key] : v
}

async function setConfigValue(botJid, key, value) {
    return scoped(botJid).cfgSet(key, value)
}

const GROUP_DEFAULTS = {
    antilink: { enabled: false, action: 'warn' },
    antispam: { enabled: false, action: 'warn', interval: 5, maxMessages: 5 },
    antibadword: { enabled: false, action: 'warn', badwords: [] },
    antibot: { enabled: false, action: 'kick' },
    welcome: { enabled: true, goodbyeEnabled: true, welcome: null, goodbye: null },
    antipromote: { antipromote: { enabled: false }, antidemote: { enabled: false } },
    antigcstatus: { enabled: false, action: 'warn' },
    antigcmention: { enabled: false, action: 'warn', threshold: 5 },
    antistatusmention: { enabled: false, action: 'warn' },
    chatbot: { enabled: false, personality: null }
}

async function getGroupSetting(botJid, feature, groupId) {
    const data = await scoped(botJid).groupGet(groupId, feature)
    const base = GROUP_DEFAULTS[feature]
    return data ? deepMerge(base, data) : { ...base }
}

async function setGroupSetting(botJid, feature, groupId, data) {
    const current = await getGroupSetting(botJid, feature, groupId)
    return scoped(botJid).groupSet(groupId, feature, deepMerge(current, data))
}

async function getBuffer(url, opts = {}) {
    try {
        const r = await axios({ method: 'get', url, ...opts, responseType: 'arraybuffer' })
        return Buffer.from(r.data)
    } catch (e) { return e }
}

async function fetchJson(url, opts = {}) {
    try {
        const r = await axios({ method: 'GET', url, timeout: 10000, ...opts })
        return r.data
    } catch (e) { console.log('[fetchJson]', url, e.message); return null }
}

function runtime(seconds) {
    seconds = Number(seconds)
    const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600)
    const min = Math.floor((seconds % 3600) / 60), s = Math.floor(seconds % 60)
    return (d > 0 ? d + 'd ' : '') + (h > 0 ? h + 'h ' : '') + (min > 0 ? min + 'm ' : '') + s + 's'
}

const activePresence = new Map()

async function sendPresenceUpdate(sock, jid, type) {
    try { await sock.sendPresenceUpdate(type, jid) } catch {}
}

async function startPresence(sock, jid, type = 'composing') {
    await stopPresence(sock, jid)
    await sendPresenceUpdate(sock, jid, type)
    const interval = setInterval(() => sendPresenceUpdate(sock, jid, type), 3000)
    const timeout = setTimeout(async () => {
        clearInterval(interval)
        await sendPresenceUpdate(sock, jid, 'paused')
        activePresence.delete(jid)
    }, 30000)
    activePresence.set(jid, { interval, timeout })
}

async function stopPresence(sock, jid) {
    const p = activePresence.get(jid)
    if (!p) return
    clearInterval(p.interval)
    clearTimeout(p.timeout)
    activePresence.delete(jid)
    await sendPresenceUpdate(sock, jid, 'paused')
}

module.exports = {
    ib, systemBox, deepMerge,
    loadConfig, saveConfig, getConfigValue, setConfigValue,
    getGroupSetting, setGroupSetting,
    getBuffer, fetchJson, runtime,
    startPresence, stopPresence
}
