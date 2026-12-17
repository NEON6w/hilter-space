const {
    default: makeWASocket, useMultiFileAuthState, DisconnectReason,
    fetchLatestBaileysVersion, jidDecode, Browsers
} = require('@whiskeysockets/baileys')
const { Boom } = require('@hapi/boom')
const pino = require('pino')
const chalk = require('chalk')
const fs = require('fs')
const path = require('path')
const dispatch = require('./msg')
const { getStoredMessage } = require('./msg')
const { handleDeleteEvent, handleUpdateEvent, handlePollUpdate } = require('./events')
const { handleGroupUpdate } = require('./group')
const { loadConfig } = require('./util')
const { normalizeJid } = require('./sml')

const pairingDir = path.join(__dirname, '..', 'lib2', 'pairing')
if (!fs.existsSync(pairingDir)) fs.mkdirSync(pairingDir, { recursive: true })

const activeSockets = new Map()
const pairingRequested = new Set()
const activeSessions = new Set()

let _activeSock = null
function setClient(sock) { _activeSock = sock }
function getClient() { return _activeSock }
function requireClient() { if (!_activeSock) throw new Error('No active WhatsApp client — bot is not connected yet'); return _activeSock }
function deleteFolderRecursive(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }) }

function isPairing(jid) { return pairingRequested.has(jid) || activeSessions.has(jid) }

async function resetPairing(jid) {
    const sock = activeSockets.get(jid)
    activeSockets.delete(jid)
    activeSessions.delete(jid)
    pairingRequested.delete(jid)
    if (sock) { try { await sock.end(undefined) } catch (e) {} }
    if (_activeSock === sock) _activeSock = null
    deleteFolderRecursive(path.join(pairingDir, jid))
}

async function removeSession(jid) {
    const sock = activeSockets.get(jid)
    activeSockets.delete(jid)
    activeSessions.delete(jid)
    pairingRequested.delete(jid)
    if (_activeSock === sock) _activeSock = null
    if (sock) {
        try { await sock.logout() }
        catch (e) { try { await sock.end(undefined) } catch (e2) {} }
    }
    deleteFolderRecursive(path.join(pairingDir, jid))
}

function attachSendQueue(sock) {
    const queue = []
    let busy = false
    const raw = sock.sendMessage.bind(sock)

    async function drain() {
        if (busy) return
        busy = true
        while (queue.length) {
            const job = queue.shift()
            let tries = 0
            for (;;) {
                try { job.resolve(await raw(job.jid, job.content, job.opts)); break }
                catch (e) {
                    const over = /rate.?over.?limit|429/i.test(e?.message || '')
                    if (over && ++tries < 5) { await new Promise(r => setTimeout(r, 700 * tries)); continue }
                    job.reject(e)
                    break
                }
            }
            await new Promise(r => setTimeout(r, 320))
        }
        busy = false
    }

    sock.sendMessage = (jid, content, opts) => new Promise((resolve, reject) => {
        queue.push({ jid, content, opts, resolve, reject })
        drain()
    })
}

async function startpairing(xeonNumber, eventEmitter, onCode) {
    if (activeSockets.has(xeonNumber)) return activeSockets.get(xeonNumber)
    if (activeSessions.has(xeonNumber)) return null
    activeSessions.add(xeonNumber)

    const { version } = await fetchLatestBaileysVersion()
    const { state, saveCreds } = await useMultiFileAuthState(path.join(pairingDir, xeonNumber))

    const sock = makeWASocket({
        logger: pino({ level: 'silent' }), printQRInTerminal: false,
        auth: state, version,
        browser: state.creds.registered ? Browsers.android('13') : ['Ubuntu', 'Chrome', '20.0.04'],
        getMessage: async key => getStoredMessage(sock.user?.id, key)
    })

    sock.public = true
    sock.decodeJid = (jid) => {
        if (!jid) return jid
        if (/:\d+@/gi.test(jid)) {
            const decode = jidDecode(jid) || {}
            return (decode.user && decode.server && decode.user + '@' + decode.server) || jid
        }
        return jid
    }

    attachSendQueue(sock)

    if (!state.creds.registered && !pairingRequested.has(xeonNumber) && onCode) {
        pairingRequested.add(xeonNumber)
        const phoneNumber = xeonNumber.replace(/[^0-9]/g, '')
        setTimeout(async () => {
            try {
                let code = await sock.requestPairingCode(phoneNumber)
                const rawCode = code
                code = code?.match(/.{1,4}/g)?.join('-') || code
                if (onCode) onCode(rawCode)
                console.log(chalk.green('[PAIR] Code for ' + xeonNumber + ': ' + code))
            } catch (err) {
                console.error(chalk.red('[PAIR] Failed for ' + xeonNumber + ':', err.message))
                pairingRequested.delete(xeonNumber)
                if (onCode) onCode(null)
            }
        }, 2000)
    }

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            if (chatUpdate.type !== 'notify') return
            const nowSec = Math.floor(Date.now() / 1000)
            for (const msg of chatUpdate.messages || []) {
                try {
                    if (!msg.message) continue

                    const isStatus = msg.key?.remoteJid === 'status@broadcast'

                    if (!isStatus) {
                        if (msg.messageTimestamp && (nowSec - Number(msg.messageTimestamp)) > 60) continue
                    }

                    msg.message = (Object.keys(msg.message)[0] === 'ephemeralMessage') ? msg.message.ephemeralMessage.message : msg.message
                    if (!sock.public && !msg.key.fromMe && !isStatus) continue
                    if (msg.key.id.startsWith('BAE5') && msg.key.id.length === 16) continue
                    await dispatch(sock, msg, chatUpdate)
                } catch (innerErr) { console.log('[messages.upsert:inner]', innerErr.message) }
            }
        } catch (err) { console.log('[messages.upsert]', err.message) }
    })

    sock.ev.on('messages.update', async (updates) => {
        try {
            const botJid = normalizeJid(sock.user?.id)
            const cfg = await loadConfig(botJid)
            await handleUpdateEvent(sock, { type: 'messages.update', messages: updates }, cfg)
            handlePollUpdate(sock, updates)
        } catch (err) { console.log('[messages.update]', err.message) }
    })

    sock.ev.on('messages.delete', async (deletion) => {
        try {
            const botJid = normalizeJid(sock.user?.id)
            const cfg = await loadConfig(botJid)
            await handleDeleteEvent(sock, { type: 'messages.delete', keys: deletion.keys }, cfg)
        } catch (err) { console.log('[messages.delete]', err.message) }
    })

    sock.ev.on('groups.participants.update', async (update) => {
        try { await handleGroupUpdate(sock, { type: 'groups.participants.update', ...update }) }
        catch (err) { console.log('[groups.participants.update]', err.message) }
    })

    sock.ev.on('call', async (calls) => {
        try {
            const botJid = normalizeJid(sock.user?.id)
            const cfg = await loadConfig(botJid)
            if (!cfg.rejectcall) return
            for (const call of calls || []) {
                if (call.status === 'offer') {
                    try { await sock.rejectCall(call.id, call.from) } catch (e) { console.log('[rejectcall]', e.message) }
                }
            }
        } catch (e) { console.log('[call handler]', e.message) }
    })

    sock.ev.on('creds.update', saveCreds)

    let alwaysOnlineInterval = null

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update
        if (connection === 'close') {
            const reason = new Boom(lastDisconnect?.error)?.output?.statusCode
            activeSockets.delete(xeonNumber); activeSessions.delete(xeonNumber)
            pairingRequested.delete(xeonNumber)
            if (alwaysOnlineInterval) { clearInterval(alwaysOnlineInterval); alwaysOnlineInterval = null }
            if (_activeSock === sock) _activeSock = null
            if (reason === 401 || reason === DisconnectReason.loggedOut) {
                console.log(chalk.bgRed('[SOCK] ' + xeonNumber + ' logged out — clearing session'))
                deleteFolderRecursive(path.join(pairingDir, xeonNumber))
                return
            }
            if (state.creds.registered) {
                const shouldReconnect = [DisconnectReason.connectionClosed, DisconnectReason.connectionLost, DisconnectReason.restartRequired, DisconnectReason.timedOut].includes(reason)
                if (shouldReconnect) setTimeout(() => startpairing(xeonNumber, eventEmitter, null), 3000)
            }
        } else if (connection === 'open') {
            pairingRequested.delete(xeonNumber)
            activeSockets.set(xeonNumber, sock)
            setClient(sock)
            console.log(chalk.bgBlue('[SOCK] ' + xeonNumber + ' is now active'))

            const botJid = normalizeJid(sock.user?.id)
            alwaysOnlineInterval = setInterval(async () => {
                try {
                    const cfg = await loadConfig(botJid)
                    if (cfg.alwaysonline) await sock.sendPresenceUpdate('available')
                } catch (e) { console.log('[alwaysonline heartbeat]', e.message) }
            }, 25000)

            try {
                const { sendConnectedMessage } = require('./msg')
                await sendConnectedMessage(sock)
            } catch (e) { console.log('[SOCK] connected message failed:', e.message) }
            if (eventEmitter) eventEmitter.emit('whatsapp-connected', { sock, jid: sock.user.id })
        }
    })

    return sock
}

async function autoLoadPairs(eventEmitter) {
    if (!fs.existsSync(pairingDir)) return
    const entries = fs.readdirSync(pairingDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
    for (const number of entries) {
        const credsPath = path.join(pairingDir, number, 'creds.json')
        if (!fs.existsSync(credsPath)) continue
        try { await startpairing(number, eventEmitter, null) } catch (e) { console.log('[SOCK] Failed to reconnect ' + number + ':', e.message) }
    }
}

module.exports = {
    startpairing, autoLoadPairs, resetPairing, removeSession, isPairing,
    getActiveSocket: (jid) => activeSockets.get(jid),
    getAllActiveSockets: () => Array.from(activeSockets.values()),
    setClient, getClient, requireClient
}
