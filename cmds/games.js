const { hilter, sleep, loadConfig } = require('../core')

const games = new Map()
const keyOf = m => m.botJid + '::' + m.chat


const verdicts = new Map()

async function askAI(m, word) {
    try {
        const cfg = await loadConfig(m.botJid)
        const orKey = cfg?.aiKey || process.env.OPENROUTER_API_KEY
        const groqKey = process.env.GROQ_API_KEY
        let url, key, model

        if (orKey) {
            url = 'https://openrouter.ai/api/v1/chat/completions'
            key = orKey
            model = cfg?.aiModel || 'meta-llama/llama-3.1-8b-instruct'
        } else if (groqKey) {
            url = 'https://api.groq.com/openai/v1/chat/completions'
            key = groqKey
            model = 'llama-3.1-8b-instant'
        } else return null

        const r = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
            body: JSON.stringify({
                model,
                temperature: 0,
                max_tokens: 4,
                messages: [
                    { role: 'system', content: 'You are a strict English dictionary. Answer only YES or NO.' },
                    { role: 'user', content: 'Is "' + word + '" a real, correctly spelled English word?' }
                ]
            }),
            signal: AbortSignal.timeout(9000)
        })
        if (!r.ok) return null
        const t = ((await r.json()).choices?.[0]?.message?.content || '').toUpperCase()
        if (/\bYES\b/.test(t)) return true
        if (/\bNO\b/.test(t)) return false
        return null
    } catch { return null }
}

async function realWord(m, word) {
    if (verdicts.has(word)) return verdicts.get(word)

    let v = null
    try {
        const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word),
            { signal: AbortSignal.timeout(6000) })
        if (r.ok) v = true
        else if (r.status === 404) v = false
    } catch { }

    if (v === null) v = await askAI(m, word)
    if (v === null) v = /^[a-z]{2,}$/.test(word)

    verdicts.set(word, v)
    if (verdicts.size > 600) verdicts.delete(verdicts.keys().next().value)
    return v
}


const EIGHT = [
    'it is certain', 'without a doubt', 'yes definitely', 'most likely',
    'signs point to yes', 'reply hazy, try again', 'ask again later',
    'cannot predict now', 'do not count on it', 'my sources say no',
    'outlook not so good', 'very doubtful'
]

hilter({ cmd: '8ball', desc: 'ask the magic 8 ball', type: 'games' }, async (m, text) => {
    if (!text) return m.reply('_ask a question_\n_example: 8ball will i make it_')
    await sleep(500)
    return m.reply('🎱 *' + EIGHT[Math.floor(Math.random() * EIGHT.length)] + '*')
})


const TRUTHS = [
    'what is your most embarrassing moment?',
    'who did you last stalk and why?',
    'what is the biggest lie you ever told?',
    'name something you pretend to understand.',
    'what would you change about yourself?',
    'who in this chat would you swap lives with?',
    'what is your most useless talent?',
    'what is the last thing you searched?',
    'what is your worst habit?',
    'who was your first crush?',
    'what is the pettiest reason you stopped talking to someone?',
    'what is the most money you have wasted?'
]

const DARES = [
    'send the last photo in your gallery.',
    'type with your eyes closed for the next 3 messages.',
    'voice note your favourite song badly.',
    'tag the last person you texted.',
    'say something nice about the person above you.',
    'change your name to something silly for an hour.',
    'send a selfie with no filter.',
    'text a random contact "we need to talk" and screenshot it.',
    'speak only in emojis for 5 messages.',
    'do 10 push ups and report back.',
    'forward the last voice note you received.',
    'screenshot your home screen as it is right now.'
]

const pick = a => a[Math.floor(Math.random() * a.length)]

hilter({ cmd: 'truth|dare|tod', desc: 'truth or dare', type: 'games' }, async (m, text) => {
    const mode = (text || '').trim().toLowerCase()
    const target = m.mentionedJid?.[0]
    const who = target ? '@' + target.split('@')[0] + ' ' : ''
    const opts = target ? { mentions: [target] } : {}

    if (mode === 'dare') return m.reply('『 *DARE* 』\n\n' + who + pick(DARES), opts)
    if (mode === 'truth') return m.reply('『 *TRUTH* 』\n\n' + who + pick(TRUTHS), opts)

    const dare = Math.random() < 0.5
    return m.reply('『 *' + (dare ? 'DARE' : 'TRUTH') + '* 』\n\n' + who +
        pick(dare ? DARES : TRUTHS) + '\n\n_switch with: truth / dare_', opts)
})


const WIN = [7, 56, 448, 73, 146, 292, 273, 84]
const EMO = { X: '❌', O: '⭕', 1: '1️⃣', 2: '2️⃣', 3: '3️⃣', 4: '4️⃣', 5: '5️⃣', 6: '6️⃣', 7: '7️⃣', 8: '8️⃣', 9: '9️⃣' }

class TTT {
    constructor(playerX, playerO) {
        this.playerX = playerX
        this.playerO = playerO
        this._turn = false
        this._x = 0
        this._o = 0
    }
    get board() { return this._x | this._o }
    get currentTurn() { return this._turn ? this.playerO : this.playerX }
    get winner() {
        if (WIN.some(w => (this._x & w) === w)) return this.playerX
        if (WIN.some(w => (this._o & w) === w)) return this.playerO
        return null
    }
    turn(isO, pos) {
        if (this.winner) return -3
        if (!(pos >= 0 && pos <= 8)) return -2
        const bit = 1 << pos
        if (this.board & bit) return -1
        if (isO !== this._turn) return 0
        if (isO) this._o |= bit
        else this._x |= bit
        this._turn = !this._turn
        return 1
    }
    render() {
        const out = []
        for (let i = 0; i < 9; i++) {
            const bit = 1 << i
            out.push(this._x & bit ? 'X' : this._o & bit ? 'O' : i + 1)
        }
        return out
    }
}

const board = g => {
    const a = g.render().map(v => EMO[v])
    return a.slice(0, 3).join('') + '\n' + a.slice(3, 6).join('') + '\n' + a.slice(6).join('')
}

hilter({ cmd: 'tictactoe|ttt', desc: 'play tic tac toe', type: 'games' }, async (m, text) => {
    const k = keyOf(m)
    const active = [...games.values()].find(r => r.kind === 'ttt' && r.key.startsWith(k) &&
        [r.game.playerX, r.game.playerO].includes(m.sender))
    if (active) return m.reply('_you are still in a game_')

    const room = [...games.values()].find(r => r.kind === 'ttt' && r.state === 'waiting' &&
        (text ? r.name === text.trim() : true))

    if (room) {
        room.state = 'playing'
        room.game.playerO = m.mentionedJid?.[0] || m.sender
        return m.reply('『 *TIC TAC TOE* 』\n\n' + board(room.game) +
            '\n\n*turn:* @' + room.game.currentTurn.split('@')[0] +
            '\n\n_send 1-9 to place • "surrender" to quit_',
            { mentions: [room.game.playerX, room.game.playerO] })
    }

    const id = k + '::ttt-' + Date.now()
    games.set(id, {
        kind: 'ttt', key: k, id, game: new TTT(m.sender, 'o'),
        state: 'waiting', name: text?.trim() || ''
    })

    return m.reply('『 *TIC TAC TOE* 』\n\n*player 1:* @' + m.sender.split('@')[0] + ' ❌' +
        '\n\n_waiting for player 2_\n• send "join" to play' +
        '\n• or type the command again to join\n• mention someone to invite',
        { mentions: [m.sender] })
})

const DIFF = {
    easy: { label: '🟢 EASY', start: 3, maxLen: 9, step: 5, attempts: 7, tMin: 50, tMax: 70 },
    medium: { label: '🟡 MEDIUM', start: 4, maxLen: 12, step: 3, attempts: 5, tMin: 30, tMax: 50 },
    hard: { label: '🔴 HARD', start: 5, maxLen: 15, step: 2, attempts: 3, tMin: 20, tMax: 35 }
}

class WCG {
    constructor(diff) {
        this.diff = diff
        this.cfg = DIFF[diff]
        this.players = []
        this.turn = 0
        this.prev = ''
        this.chain = ''
        this.count = 0
        this.len = this.cfg.start
        this.wrong = {}
        this.longest = ''
        this.state = 'waiting'
        this.timer = null
        this.auto = null
        this.left = this.cfg.tMin
        this.deadline = 0
        this.warned = false
    }
    get current() { return this.players[this.turn] }
    get label() { return this.cfg.label }
    stop() {
        clearInterval(this.timer)
        clearTimeout(this.auto)
        this.timer = null
        this.auto = null
    }
    roll() {
        return Math.floor(Math.random() * (this.cfg.tMax - this.cfg.tMin + 1)) + this.cfg.tMin
    }
    begin(m) {
        this.stop()
        this.state = 'playing'
        this.players.forEach(p => { this.wrong[p] = 0 })
        this.prev = 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]
        this.chain = this.prev
        this.turn = 0
        this.left = this.roll()
        m.reply('『 *WORD CHAIN* 』\n\n' + this.label + '\n\n*players:* ' +
            this.players.map((p, i) => (i + 1) + '. @' + p.split('@')[0]).join(' ') +
            '\n\n*start with:* "' + this.prev + '"\n*min length:* ' + this.len +
            ' letters\n*time:* ' + this.left + 's\n*max wrong attempts:* ' + this.cfg.attempts +
            '\n\n_single words only, must start with the last letter_',
            { mentions: this.players })
        this.run(m)
    }
    run(m) {
        clearInterval(this.timer)
        this.warned = false
        this.deadline = Date.now() + this.left * 1000
        this.timer = setInterval(() => {
            if (this.state !== 'playing') return clearInterval(this.timer)
            const remain = Math.ceil((this.deadline - Date.now()) / 1000)
            if (remain <= 0) return this.timeout(m)
            if (remain === 10 && !this.warned) {
                this.warned = true
                m.reply('⚠️ *10 seconds* @' + this.current.split('@')[0] +
                    '\n_start with:* "' + this.prev.slice(-1) + '"', { mentions: [this.current] })
            }
        }, 1000)
    }
    timeout(m) {
        clearInterval(this.timer)
        const dead = this.current
        m.reply('⏰ *time up* @' + dead.split('@')[0], { mentions: [dead] })
        this.players.splice(this.turn, 1)
        if (this.turn >= this.players.length) this.turn = 0
        if (this.players.length === 1) return this.over(m, 'everyone else ran out of time')
        this.left = this.roll()
        m.reply('@' + this.current.split('@')[0] + ' — *your turn*\n_start with:* "' +
            this.prev.slice(-1) + '"\n*min length:* ' + this.len + '\n*time:* ' + this.left + 's',
            { mentions: [this.current] })
        this.run(m)
    }
    elim(m, who) {
        m.reply('💀 *eliminated* @' + who.split('@')[0] + ' — ' + this.wrong[who] + ' wrong attempts',
            { mentions: [who] })
        this.players.splice(this.turn, 1)
        if (this.turn >= this.players.length) this.turn = 0
        if (this.players.length === 1) return this.over(m, 'out of attempts')
        this.left = this.roll()
        m.reply('@' + this.current.split('@')[0] + ' — *your turn*\n_start with:* "' +
            this.prev.slice(-1) + '"', { mentions: [this.current] })
        this.run(m)
    }
    over(m, why) {
        this.state = 'over'
        this.stop()
        m.reply('『 *GAME OVER* 』\n\n🏆 *winner:* @' + this.players[0].split('@')[0] +
            '\n\n*words:* ' + this.count + '\n' + (this.longest || '') +
            '\n*chain:* ' + this.chain + '\n\n_(' + why + ')_',
            { mentions: [this.players[0]] })
    }
}

hilter({ cmd: 'wcg', desc: 'word chain game', type: 'games' }, async (m, text) => {
    const k = keyOf(m)
    const arg = (text || '').trim().toLowerCase()
    const id = k + '::wcg'
    let g = games.get(id)

    if (arg.startsWith('end') && g) {
        g.stop()
        games.delete(id)
        return m.reply('『 *GAME ENDED* 』\n\n_deleted_')
    }

    if (arg.startsWith('start') && g && g.state === 'waiting') {
        if (g.players.length < 2) return m.reply('_need at least 2 players_')
        return g.begin(m)
    }

    if (g && g.state === 'playing') return m.reply('_a game is already running_\n_end it with: wcg end')

    if (!g) {
        const diff = arg.startsWith('hard') ? 'hard' : arg.startsWith('easy') ? 'easy' : 'medium'
        g = new WCG(diff)
        games.set(id, g)
    }

    if (!g.players.includes(m.sender)) {
        if (g.players.length >= 5) return m.reply('_room is full (5)_')
        g.players.push(m.sender)
        const opp = m.quoted?.sender || m.mentionedJid?.[0]
        if (opp && opp !== m.sender && !g.players.includes(opp) && g.players.length < 5) g.players.push(opp)
    }

    if (g.players.length === 1) {
        g.state = 'waiting'
        clearTimeout(g.auto)
        g.auto = setTimeout(() => {
            if (g.state !== 'waiting') return
            if (g.players.length >= 2) return g.begin(m)
            m.reply('_not enough players, game cancelled_')
            games.delete(id)
        }, 30000)
        return m.reply('『 *WORD CHAIN* 』\n\n' + g.label + '\n\n*player:* @' +
            g.players[0].split('@')[0] +
            '\n\n_send "join" to join (max 5)_\n_or the command to add a player_\n_or "wcg start" to begin_\n\n_auto-start in 30s_',
            { mentions: g.players })
    }

    return m.reply('『 *PLAYERS* 』 ' + g.players.length + '/5\n\n' +
        g.players.map((p, i) => (i + 1) + '. @' + p.split('@')[0]).join('\n') +
        '\n\n_send "join" • "wcg start" to begin_', { mentions: g.players })
})

hilter({ cmd: 'delwcg', desc: 'delete the running word chain game', type: 'games' }, async (m) => {
    const id = keyOf(m) + '::wcg'
    const g = games.get(id)
    if (!g) return m.reply('_no game running here_')
    g.stop()
    games.delete(id)
    return m.reply('🗑️ _game deleted_')
})


async function handleText(m, text) {
    const k = keyOf(m)
    const t = (text || '').trim()
    if (!t) return false

    const waiting = [...games.values()].find(r =>
        r.kind === 'ttt' && r.key === k && r.state === 'waiting')
    if (waiting && t.toLowerCase() === 'join' && m.sender !== waiting.game.playerX) {
        waiting.state = 'playing'
        waiting.game.playerO = m.sender
        await m.reply('『 *TIC TAC TOE* 』\n\n' + board(waiting.game) +
            '\n\n*turn:* @' + waiting.game.currentTurn.split('@')[0] +
            '\n\n_send 1-9 • "surrender" to quit_',
            { mentions: [waiting.game.playerX, waiting.game.playerO] })
        return true
    }

    const w = games.get(k + '::wcg')
    if (w && w.state === 'waiting' && t.toLowerCase() === 'join') {
        if (w.players.includes(m.sender)) return true
        if (w.players.length >= 5) { await m.reply('_room is full_'); return true }
        w.players.push(m.sender)
        await m.reply('『 *PLAYERS* 』 ' + w.players.length + '/5\n\n' +
            w.players.map((p, i) => (i + 1) + '. @' + p.split('@')[0]).join('\n'),
            { mentions: w.players })
        return true
    }

    if (w && w.state === 'playing' && w.current === m.sender) {
        if (/\s/.test(t)) { await m.reply('_one word only_'); return true }
        const word = t.toLowerCase().replace(/[^a-z]/g, '')
        if (!word) return true

        const badStart = word[0] !== w.prev.slice(-1)
        const tooShort = word.length < w.len

        if (badStart || tooShort || !(await realWord(m, word))) {
            w.wrong[m.sender] = (w.wrong[m.sender] || 0) + 1
            const reason = badStart ? 'must start with "' + w.prev.slice(-1) + '"'
                : tooShort ? 'must be at least ' + w.len + ' letters'
                    : 'not a real word'
            if (w.wrong[m.sender] >= w.cfg.attempts) { await w.elim(m, m.sender); return true }
            await m.reply('❌ *' + reason + '*\n_attempts left:_ ' + (w.cfg.attempts - w.wrong[m.sender]))
            return true
        }

        clearInterval(w.timer)
        w.count++
        w.prev = word
        w.chain += ' → ' + word
        if (word.length > (w.longest ? parseInt(w.longest.match(/\((\d+)\)/)[1]) : 0))
            w.longest = 'longest (' + word.length + '): "' + word + '" by @' + m.sender.split('@')[0]

        let up = ''
        if (w.count % w.cfg.step === 0 && w.len < w.cfg.maxLen) {
            w.len++
            up = '\n🔥 *level up* — min length ' + w.len
        }

        w.turn = (w.turn + 1) % w.players.length
        w.left = w.roll()
        await m.reply('✅ *accepted*' + up + '\n\n*turn:* @' + w.current.split('@')[0] +
            '\n*start with:* "' + word.slice(-1) + '"\n*min length:* ' + w.len + '\n*time:* ' + w.left + 's',
            { mentions: w.players })
        w.run(m)
        return true
    }

    const room = [...games.values()].find(r =>
        r.kind === 'ttt' && r.key === k && r.state === 'playing' &&
        [r.game.playerX, r.game.playerO].includes(m.sender))
    if (!room) return false

    const g = room.game
    const isO = m.sender === g.playerO
    const surrender = /^(surrender|give ?up|off)$/i.test(t)
    if (!surrender && !/^[1-9]$/.test(t)) return false

    if (surrender) {
        const winner = isO ? g.playerX : g.playerO
        games.delete(room.id)
        await m.reply('🏳️ *surrender* — @' + winner.split('@')[0] + ' wins', { mentions: [winner] })
        return true
    }

    const res = g.turn(isO, parseInt(t) - 1)
    if (res < 1) {
        await m.reply(['_invalid position_', '_invalid position_', '_invalid_', '_game over_'][res + 1] || '_invalid_')
        return true
    }

    const win = g.winner
    const tie = !win && g.board === 511
    await m.reply(board(g) + '\n\n' + (win
        ? '🎉 @' + win.split('@')[0] + ' *won*'
        : tie ? '🤝 *tie*' : '*turn:* @' + g.currentTurn.split('@')[0]),
        { mentions: [g.playerX, g.playerO] })

    if (win || tie) games.delete(room.id)
    return true
}

module.exports = { handleText }
