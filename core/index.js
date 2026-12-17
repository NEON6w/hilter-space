const fs = require('fs')
const path = require('path')

const db = require('./db')
const sml = require('./sml')
const util = require('./util')
const events = require('./events')
const message = require('./message')
const download = require('./download')
const fonts = require('./fonts')
const group = require('./group')
const bitlife = require('./bitlife')
const afk = require('./afk')
const msg = require('./msg')
const sock = require('./sock')

module.exports = {
    ...db, ...sml, ...util, ...events, ...message, ...download, ...fonts, ...group, ...bitlife, ...afk,
    sendConnectedMessage: msg.sendConnectedMessage,
    rememberMessage: msg.rememberMessage,
    getStoredMessage: msg.getStoredMessage,
    saveViewOnce: msg.saveViewOnce,
    checkVv2: msg.checkVv2,
    startpairing: sock.startpairing,
    autoLoadPairs: sock.autoLoadPairs,
    resetPairing: sock.resetPairing,
    removeSession: sock.removeSession,
    isPairing: sock.isPairing,
    getActiveSocket: sock.getActiveSocket,
    getAllActiveSockets: sock.getAllActiveSockets,
    setClient: sock.setClient,
    getClient: sock.getClient,
    requireClient: sock.requireClient
}

const { getCommands } = message
const cmdsPath = path.join(__dirname, '..', 'cmds')
if (!fs.existsSync(cmdsPath)) {
    fs.mkdirSync(cmdsPath, { recursive: true })
} else {
    fs.readdirSync(cmdsPath).filter(f => f.endsWith('.js')).sort().forEach(file => {
        try { require(path.join(cmdsPath, file)) }
        catch (err) { console.error('[LOAD ERROR] ' + file + ':', err.message) }
    })
}
console.log('[HILTER] ' + getCommands().length + ' commands loaded')
