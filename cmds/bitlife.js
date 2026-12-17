const { hilter } = require('../core')
const bl = require('../core/bitlife')
const fmt = (n) => Number(n).toLocaleString('en-US')
const box = (title, lines) => '_*' + title + '*_\n' + lines.join('\n')
function statLine(life) { return '❤️ ' + life.health + '  😊 ' + life.happiness + '  🧠 ' + life.smarts + '  💅 ' + life.looks + '  🎯 ' + life.discipline }

function parseLifeOpts(text) {
    if (!text) return {}
    const opts = {}
    const nameMatch = text.match(/name:([^|]+?)(?=\s+\w+:|$)/i); if (nameMatch) opts.name = nameMatch[1].trim()
    const countryMatch = text.match(/country:(\S+(?:\s\S+)*?)(?=\s+\w+:|$)/i); if (countryMatch) opts.country = countryMatch[1].trim()
    const cityMatch = text.match(/city:(\S+(?:\s\S+)*?)(?=\s+\w+:|$)/i); if (cityMatch) opts.city = cityMatch[1].trim()
    const classMatch = text.match(/class:(\w+)/i); if (classMatch && ['poor', 'middle', 'wealthy'].includes(classMatch[1].toLowerCase())) opts.socioClass = classMatch[1].toLowerCase()
    const genderMatch = text.match(/\bgender:(\w+)/i); if (genderMatch && ['male', 'female'].includes(genderMatch[1].toLowerCase())) opts.gender = genderMatch[1].toLowerCase()
    const identityMatch = text.match(/identity:([\w-]+)/i); if (identityMatch) opts.genderIdentity = identityMatch[1]
    const orientationMatch = text.match(/orientation:(\w+)/i); if (orientationMatch) opts.orientation = orientationMatch[1]
    return opts
}

hilter({ cmd: 'life|newlife', desc: 'start a new life — !life name:X country:Y city:Z class:poor|middle|wealthy gender:male|female identity:cisgender|non-binary|transgender|genderqueer orientation:straight|gay|lesbian|bisexual|pansexual|asexual', type: 'bitlife' }, async (m, text) => {
    try {
        const existing = await bl.getLife(m.sender)
        if (existing && existing.alive) return m.reply('A life is already running — use !ageup, or !kill to end it early.')
        let opts = {}
        if (text && text.includes(':')) opts = parseLifeOpts(text)
        else if (text?.toLowerCase().trim() === 'male' || text?.toLowerCase().trim() === 'female') opts.gender = text.toLowerCase().trim()
        const life = await bl.startLife(m.sender, opts)
        const lines = [
            'Name: ' + life.name, 'Gender: ' + life.gender, 'Identity: ' + life.genderIdentity,
            'Born in: ' + (life.city ? life.city + ', ' : '') + life.country, 'Family wealth: ' + life.startingWealth,
            'Father: ' + life.family.father.name + ' (' + life.family.father.age + ')',
            'Mother: ' + life.family.mother.name + ' (' + life.family.mother.age + ')'
        ]
        if (life.family.siblings.length) lines.push('Siblings: ' + life.family.siblings.map(s => s.name).join(', '))
        lines.push(statLine(life))
        return m.reply(box('A NEW LIFE BEGINS', lines) + '\nUse !ageup to grow older.')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'ageup', desc: 'age your simulated life up by one year', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.ageUp(m.sender)
        if (r.noLife) return m.reply('No life running — start one with !life.')
        if (r.dead) return m.reply('This life has ended — start again with !life, or !heir if you have children.')
        if (r.pendingChoice) return m.reply(r.event + '\n\nRespond: !respond yes or !respond no')
        if (r.prisonRelease !== undefined) return m.reply(box(r.prisonRelease ? 'RELEASED' : 'STILL LOCKED UP', [r.event]))
        if (!r.alive) {
            const obit = bl.getObituary(r.life)
            const lines = ['Age at death: ' + obit.age, 'Cause: ' + obit.cause, 'Net worth: ₹' + fmt(obit.netWorth)]
            if (obit.ribbons.length) lines.push('Ribbons: ' + obit.ribbons.map(rb => rb.name).join(', '))
            if (obit.livingChildren.length) lines.push('Living children: ' + obit.livingChildren.join(', '), 'Use !heir <name> to continue as one of them.')
            else lines.push('Start again with !life.')
            return m.reply(box(r.life.name.toUpperCase() + ' HAS DIED', lines))
        }
        const l = r.life
        const lines = [l.events[l.events.length - 1], statLine(l), 'Money: ₹' + fmt(l.money)]
        if (r.salary) lines.push('Salary this year: ₹' + fmt(r.salary))
        return m.reply(box('AGE ' + l.age, lines))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'respond', desc: 'respond to a pending life event', type: 'bitlife' }, async (m, text) => {
    try { const r = await bl.respondToEvent(m.sender, text); if (r.noPending) return m.reply('Nothing pending right now.'); return m.reply(box('OUTCOME', [r.outcome])) } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'lifestatus|mylife|stats', desc: "view your life's full status", type: 'bitlife' }, async (m) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running — start one with !life.')
        const edu = l.education.higherEd?.inProgress ? bl.HIGHER_ED[l.education.higherEd.key].label + ' (' + l.education.higherEd.yearsLeft + 'y left)' : (l.education.degree || l.education.stage || 'none')
        const lines = [
            'Status: ' + (l.alive ? (l.inPrison ? 'In prison (' + l.prisonYearsLeft + 'y left)' : (l.inOrphanage ? 'In an orphanage' : 'Alive')) : 'Deceased'),
            statLine(l), 'Education: ' + edu, 'Job: ' + bl.currentTitle(l), 'Money: ₹' + fmt(l.money),
            'Status: ' + l.relationshipStatus + (l.partner ? ' (' + l.partner.name + ')' : ''),
            'Children: ' + l.children.length, 'Pets: ' + (l.pets || []).length, 'Assets: ' + l.assets.length,
            'Criminal record: ' + l.criminalRecord.length + ' entr' + (l.criminalRecord.length === 1 ? 'y' : 'ies')
        ]
        if (l.syndicate) lines.push('Syndicate rank: ' + bl.SYNDICATE_RANKS[l.syndicate.rank] + ' (' + l.syndicate.hits + ' hits)')
        return m.reply(box(l.name + ' — AGE ' + l.age, lines))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'family', desc: 'view family relationships, or interact — !family <target> <talk|praise|insult|argue|visit|gift|askmoney>', type: 'bitlife' }, async (m, text) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        if (!text) {
            const relLine = p => p ? (p.alive ? (p.age + 'y, relationship ' + (p.relationship ?? 60) + '%') : 'deceased') : null
            const lines = []
            lines.push('Father: ' + l.family.father.name + ' — ' + relLine(l.family.father))
            lines.push('Mother: ' + l.family.mother.name + ' — ' + relLine(l.family.mother))
            l.family.siblings.forEach(s => lines.push('Sibling: ' + s.name + ' — ' + relLine(s)))
            if (l.family.fatherInLaw) lines.push('Father-in-law: ' + l.family.fatherInLaw.name + ' — ' + relLine(l.family.fatherInLaw))
            if (l.family.motherInLaw) lines.push('Mother-in-law: ' + l.family.motherInLaw.name + ' — ' + relLine(l.family.motherInLaw))
            if (l.partner) lines.push('Partner: ' + l.partner.name + ' — ' + relLine(l.partner))
            l.children.forEach(c => lines.push('Child: ' + c.name + ' — ' + relLine(c)))
            return m.reply(box('FAMILY', lines) + '\nInteract: !family <name/father/mother/partner> <talk|praise|insult|argue|visit|gift|askmoney>')
        }
        const parts = text.trim().split(/\s+/)
        const action = parts.pop().toLowerCase()
        const targetKey = parts.join(' ')
        if (!targetKey) return m.reply('Usage: !family <target> <action>')
        const r = await bl.familyInteractWith(m.sender, targetKey, action)
        if (r.notfound) return m.reply("Couldn't find that family member.")
        if (r.deceased) return m.reply('They have passed away.')
        if (r.invalidAction) return m.reply('Options: ' + r.options.join(', '))
        if (r.insufficient) return m.reply('Need ₹' + r.cost + ' for that.')
        if (r.given === true) return m.reply(box('ASKED FOR MONEY', ['They gave you ₹' + fmt(r.amount)]))
        if (r.given === false) return m.reply(box('ASKED FOR MONEY', ['They refused.']))
        return m.reply(box(r.label.toUpperCase(), [r.label + ' ' + r.target, 'Relationship change: ' + (r.relDelta >= 0 ? '+' : '') + r.relDelta]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'adopt', desc: 'attempt to get adopted while in an orphanage', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.attemptAdoption(m.sender)
        if (r.noLife) return m.reply('No life running.')
        if (r.notInOrphanage) return m.reply("You're not in an orphanage.")
        if (r.rejected) return m.reply('No one chose you this time. Try again next year.')
        return m.reply(box('ADOPTED', ['New name: ' + r.name, 'New father: ' + r.father.name, 'New mother: ' + r.mother.name]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'runaway', desc: 'run away from the orphanage', type: 'bitlife' }, async (m) => {
    try { const r = await bl.runAwayFromOrphanage(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.notInOrphanage) return m.reply("You're not in an orphanage."); return m.reply("You ran away. It's rough out here, but you're free.") } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'school', desc: 'view education, or enroll: !school <program>', type: 'bitlife' }, async (m, text) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        if (!text) {
            const lines = Object.entries(bl.HIGHER_ED).map(([k, v]) => k + ' — ' + v.label + ' (' + v.years + 'y, ₹' + fmt(v.cost) + ')')
            return m.reply(box('EDUCATION: ' + (l.education.degree || l.education.stage || 'none'), lines) + '\nUse !school <key> to enroll.')
        }
        const r = await bl.enrollHigherEd(m.sender, text.toLowerCase().trim())
        if (r.notfound) return m.reply('Options: ' + r.options.join(', '))
        if (r.needHighSchool) return m.reply('Finish high school first.')
        if (r.needsPrereq) return m.reply('Needs a ' + r.prereq + ' degree first.')
        if (r.tooExpensive) return m.reply('Not enough money — costs ₹' + fmt(r.cost))
        return m.reply(box('ENROLLED', [r.program.label, r.program.years + ' years of study ahead']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'career|job', desc: 'apply for a job, or view options', type: 'bitlife' }, async (m, text) => {
    try {
        if (!text) {
            const lines = Object.entries(bl.CAREERS).filter(([k]) => k !== 'none' && k !== 'retired').map(([k, v]) => k + ' — ' + v.title + ' (' + v.minSmarts + ' smarts' + (v.minEdu ? ', needs ' + v.minEdu : '') + (bl.CAREER_LADDERS[k] ? ', has ladder' : '') + ')')
            return m.reply(box('CAREERS', lines) + '\nUse !career <key>, or !careerladder <key> to preview promotions')
        }
        const r = await bl.applyJob(m.sender, text.toLowerCase().trim())
        if (r.noLife) return m.reply('No life running.')
        if (r.dead) return m.reply('This life has ended.')
        if (r.tooYoung) return m.reply('Must be 16+ to work.')
        if (r.notfound) return m.reply('Options: ' + r.options.join(', '))
        if (r.notSmart) return m.reply('Needs ' + r.required + ' smarts.')
        if (r.needsDegree) return m.reply('Needs a ' + r.degree + ' degree first.')
        return m.reply(box('HIRED', [r.career.title, 'Salary pays out each !ageup']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'quitjob', desc: 'quit your current job', type: 'bitlife' }, async (m) => { try { const r = await bl.quitJob(m.sender); if (r.noLife) return m.reply('No life running.'); return m.reply('Quit your job.') } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'careerladder', desc: "preview a career's promotion ladder — !careerladder <key>", type: 'bitlife' }, async (m, text) => {
    try {
        if (!text) return m.reply('Usage: !careerladder <key> — see !career for keys')
        const key = text.toLowerCase().trim()
        if (!bl.CAREERS[key]) return m.reply('Unknown career key — see !career')
        const ladder = bl.CAREER_LADDERS[key]
        if (!ladder) return m.reply(bl.CAREERS[key].title + ' has no formal promotion ladder — it pays a flat salary.')
        return m.reply(box('LADDER: ' + bl.CAREERS[key].title.toUpperCase(), ladder.map((t, i) => (i + 1) + '. ' + t)))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'assets', desc: 'view or buy assets: !assets buy <key>', type: 'bitlife' }, async (m, text) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        const [action, key] = (text || '').split(' ')
        if (!action) {
            const shop = Object.entries(bl.ASSETS).map(([k, v]) => k + ' — ' + v.label + ' (₹' + fmt(v.price) + ')')
            const owned = l.assets.length ? l.assets.map(a => 'owned: ' + a.label) : ['none owned']
            return m.reply(box('ASSETS FOR SALE', [...shop, ...owned]) + '\n!assets buy <key> or !assets sell <key>')
        }
        if (action === 'buy') { const r = await bl.buyAsset(m.sender, key); if (r.notfound) return m.reply('Options: ' + r.options.join(', ')); if (r.insufficient) return m.reply('Not enough money.'); return m.reply(box('BOUGHT', [r.asset.label])) }
        if (action === 'sell') { const r = await bl.sellAsset(m.sender, key); if (r.notfound) return m.reply("You don't own that."); return m.reply(box('SOLD', ['₹' + fmt(r.sellPrice)])) }
        return m.reply('Usage: !assets buy/sell <key>')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'crime', desc: '[bitlife] commit a crime', type: 'bitlife' }, async (m, text) => {
    try {
        if (!text) return m.reply(box('CRIME OPTIONS', Object.entries(bl.CRIMES).map(([k, v]) => k + ' — ' + v.label + ' (min age ' + v.minAge + ')')))
        const r = await bl.commitCrime(m.sender, text.toLowerCase().trim())
        if (r.noLife) return m.reply('No life running.')
        if (r.inPrison) return m.reply('Already locked up.')
        if (r.notfound) return m.reply('Unknown crime type.')
        if (r.tooYoung) return m.reply('Must be ' + r.required + '+.')
        if (r.success) return m.reply(box('GOT AWAY WITH IT', ['Earned: ₹' + fmt(r.amount)]))
        if (r.jailYears === 0) return m.reply(box('CAUGHT', ['Fined: ₹' + fmt(r.fine)]))
        return m.reply(box('CAUGHT AND SENTENCED', [r.jailYears + ' year(s) in prison']))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'date', desc: '[bitlife] try to start dating someone', type: 'bitlife' }, async (m) => {
    try { const r = await bl.dateSomeone(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.alreadyMarried) return m.reply('Already married.'); if (r.tooYoung) return m.reply('Must be 16+.'); if (r.rejected) return m.reply("Didn't work out."); return m.reply(box('NOW DATING', [r.partner.name])) } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'propose|marry', desc: '[bitlife] propose to your partner', type: 'bitlife' }, async (m) => {
    try { const r = await bl.propose(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.notDating) return m.reply('Not dating anyone — use !date first.'); if (r.tooBroke) return m.reply('Need at least ₹2000 for a ring.'); if (r.rejected) return m.reply('They said no.'); return m.reply(box('MARRIED', [r.partner.name])) } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'divorce', desc: '[bitlife] end your marriage', type: 'bitlife' }, async (m) => { try { const r = await bl.divorce(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.notMarried) return m.reply('Not married.'); return m.reply(box('DIVORCED', ['Split ₹' + fmt(r.split) + ' in the settlement'])) } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'breakup', desc: '[bitlife] end your current relationship', type: 'bitlife' }, async (m) => { try { const r = await bl.breakup(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.notInRelationship) return m.reply('Not in a relationship.'); return m.reply('Broke it off.') } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'havechild|kid', desc: '[bitlife] have a child with your partner', type: 'bitlife' }, async (m) => { try { const r = await bl.haveChild(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.needsPartner) return m.reply('Need a partner first.'); if (r.tooYoung) return m.reply('Must be 18+.'); return m.reply(box('NEW CHILD', [r.child.name])) } catch (e) { return m.sendErr(e) } })

hilter({ cmd: 'gym', desc: '[bitlife] hit the gym', type: 'bitlife' }, async (m) => { try { const r = await bl.goToGym(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.insufficient) return m.reply('Not enough money — costs ₹50.'); return m.reply('Got a good workout in.') } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'doctor', desc: '[bitlife] see a doctor', type: 'bitlife' }, async (m) => { try { const r = await bl.seeDoctor(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.insufficient) return m.reply('Not enough money — costs ₹200.'); return m.reply('Checked out and feeling better.') } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'study', desc: '[bitlife] study extra outside of school', type: 'bitlife' }, async (m) => { try { const r = await bl.studyExtra(m.sender); if (r.noLife) return m.reply('No life running.'); return m.reply('Put in some extra study time.') } catch (e) { return m.sendErr(e) } })
hilter({ cmd: 'party', desc: '[bitlife] go out for a night', type: 'bitlife' }, async (m) => { try { const r = await bl.partyNight(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.insufficient) return m.reply('Not enough money — costs ₹100.'); return m.reply('Had a good night out.') } catch (e) { return m.sendErr(e) } })

hilter({ cmd: 'pet', desc: '[bitlife] buy or view a pet', type: 'bitlife' }, async (m, text) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        if (!text) {
            const shop = Object.entries(bl.PETS).map(([k, v]) => k + ' — ' + v.label + ' (₹' + fmt(v.price) + ')')
            const owned = (l.pets || []).length ? l.pets.map(p => 'owned: ' + p.label) : ['no pets yet']
            return m.reply(box('PETS', [...shop, ...owned]) + '\n!pet <key> to adopt one')
        }
        const r = await bl.buyPet(m.sender, text.toLowerCase().trim())
        if (r.notfound) return m.reply('Options: ' + r.options.join(', '))
        if (r.insufficient) return m.reply('Not enough money.')
        return m.reply(box('NEW PET', ['Adopted a ' + r.pet.label]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'vacation', desc: '[bitlife] take a vacation — costs ₹2000, boosts happiness', type: 'bitlife' }, async (m, text) => {
    try { const r = await bl.goOnVacation(m.sender, text); if (r.noLife) return m.reply('No life running.'); if (r.insufficient) return m.reply('Need at least ₹' + fmt(r.cost)); return m.reply(box('VACATION', ['Went to ' + r.destination, 'Happiness +' + r.bonus])) } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'retire', desc: '[bitlife] retire from your career for a pension payout (55+)', type: 'bitlife' }, async (m) => {
    try { const r = await bl.retire(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.tooYoung) return m.reply('Must be ' + r.required + '+ to retire.'); if (r.noCareer) return m.reply('No career to retire from.'); return m.reply(box('RETIRED', ['Pension payout: ₹' + fmt(r.pension)])) } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'setwill', desc: 'set your will — !setwill <heir name> <charity %>', type: 'bitlife' }, async (m, text) => {
    try {
        const parts = (text || '').trim().split(/\s+/)
        const pct = parseInt(parts[parts.length - 1])
        const heirName = !isNaN(pct) && parts.length > 1 ? parts.slice(0, -1).join(' ') : parts.join(' ')
        const r = await bl.setWill(m.sender, heirName || null, isNaN(pct) ? 0 : pct)
        if (r.noLife) return m.reply('No life running.')
        return m.reply('Will updated. Heir: ' + (r.heirName || 'split evenly among children') + ', charity: ' + r.charityPercent + '%')
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'heir', desc: "continue playing as one of your deceased character's children", type: 'bitlife' }, async (m, text) => {
    try {
        const r = await bl.chooseHeir(m.sender, text)
        if (r.noLife) return m.reply('No life running — use !life to start one.')
        if (r.stillAlive) return m.reply('Your current life is still alive.')
        if (r.noHeirs) return m.reply('No living children to inherit your life.')
        if (r.notfound) return m.reply('Options: ' + r.options.join(', '))
        return m.reply(box('LIFE CONTINUES', ['Now playing as: ' + r.newLife.name, 'Age: ' + r.newLife.age, 'Inherited: ₹' + fmt(r.inheritance)]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'joinsyndicate', desc: '[bitlife] try to join a crime syndicate', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.joinSyndicate(m.sender)
        if (r.noLife) return m.reply('No life running.')
        if (r.tooYoung) return m.reply('Must be 18+.')
        if (r.alreadyIn) return m.reply('Already in a syndicate.')
        if (r.needsRecord) return m.reply('You need a criminal record first — try !crime.')
        if (r.rejected) return m.reply('They turned you away. Try building more of a reputation.')
        return m.reply(box('JOINED', ['You are now an Associate.', 'Use !hit to run jobs, !rankup to check promotion, !leavesyndicate to get out']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'leavesyndicate', desc: '[bitlife] leave the syndicate', type: 'bitlife' }, async (m) => {
    try { const r = await bl.leaveSyndicate(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.notIn) return m.reply('Not in a syndicate.'); return m.reply('Left the syndicate. Paid a buyout of ₹' + fmt(r.buyout) + ' to walk away clean.') } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'hit', desc: '[bitlife] accept a syndicate hit job', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.doHit(m.sender)
        if (r.noLife) return m.reply('No life running.')
        if (r.notIn) return m.reply('Not in a syndicate — !joinsyndicate first.')
        if (r.inPrison) return m.reply('Already locked up.')
        if (r.success) return m.reply(box('HIT COMPLETE', ['Payout: ₹' + fmt(r.payout), 'Total hits: ' + r.hits]))
        return m.reply(box('CAUGHT', [r.jailYears + ' years — the job went bad.']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'rankup', desc: '[bitlife] check/attempt syndicate rank promotion', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.rankUpSyndicate(m.sender)
        if (r.noLife) return m.reply('No life running.')
        if (r.notIn) return m.reply('Not in a syndicate.')
        if (r.maxRank) return m.reply('Already at the top — Boss.')
        if (r.notEnoughHits) return m.reply('Need ' + r.needed + ' hits, have ' + r.has + '.')
        return m.reply(box('PROMOTED', ['New rank: ' + r.newRank]))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'escape', desc: '[bitlife] attempt a prison escape', type: 'bitlife' }, async (m) => {
    try {
        const r = await bl.attemptEscape(m.sender)
        if (r.noLife) return m.reply('No life running.')
        if (r.notInPrison) return m.reply('Not in prison.')
        if (r.success) return m.reply('You escaped. Better lay low.')
        return m.reply('Escape failed — ' + r.addedYears + ' years added to your sentence.')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'makefriend', desc: '[bitlife] meet a new friend', type: 'bitlife' }, async (m) => {
    try { const r = await bl.makeFriend(m.sender); if (r.noLife) return m.reply('No life running.'); if (r.tooMany) return m.reply('You have enough friends for now (10 max).'); return m.reply(box('NEW FRIEND', ['Met ' + r.friend.name])) } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'friends', desc: '[bitlife] list your friends', type: 'bitlife' }, async (m) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        const friends = (l.friends || []).filter(f => f.alive)
        if (!friends.length) return m.reply('No friends yet — !makefriend to meet someone.')
        return m.reply(box('FRIENDS', friends.map(f => f.name + ' — relationship ' + (f.relationship ?? 55) + '%')))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'friend', desc: '[bitlife] interact with a friend — !friend <name> <talk|praise|insult|argue|visit|gift|askmoney>', type: 'bitlife' }, async (m, text) => {
    try {
        if (!text) return m.reply('Usage: !friend <name> <action>')
        const parts = text.trim().split(/\s+/)
        const action = parts.pop().toLowerCase()
        const name = parts.join(' ')
        const r = await bl.friendInteract(m.sender, name, action)
        if (r.noLife) return m.reply('No life running.')
        if (r.notfound) return m.reply("Couldn't find that friend.")
        if (r.deceased) return m.reply('They have passed away.')
        if (r.invalidAction) return m.reply('Options: ' + r.options.join(', '))
        if (r.insufficient) return m.reply('Need ₹' + r.cost + ' for that.')
        if (r.given === true) return m.reply(box('ASKED FOR MONEY', ['They gave you ₹' + fmt(r.amount)]))
        if (r.given === false) return m.reply(box('ASKED FOR MONEY', ['They said no.']))
        if (r.becameEnemy) return m.reply(r.target + ' is no longer your friend.')
        return m.reply(box(r.label.toUpperCase(), [r.label + ' ' + r.target, 'Relationship change: ' + (r.relDelta >= 0 ? '+' : '') + r.relDelta]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'traits', desc: '[bitlife] check your hidden traits — karma, generosity, craziness', type: 'bitlife' }, async (m) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        const karmaDesc = l.karma >= 70 ? 'a strong moral compass' : l.karma <= 30 ? 'a shaky moral compass' : 'a fairly ordinary moral compass'
        const genDesc = l.generosity >= 70 ? 'very giving' : l.generosity <= 30 ? 'quite self-focused' : 'moderately generous'
        const crazyDesc = l.craziness >= 60 ? 'pretty unpredictable' : l.craziness <= 20 ? 'level-headed' : 'reasonably grounded'
        return m.reply(box('TRAITS', ['Karma: ' + l.karma + ' (' + karmaDesc + ')', 'Generosity: ' + l.generosity + ' (' + genDesc + ')', 'Craziness: ' + l.craziness + ' (' + crazyDesc + ')']))
    } catch (e) { return m.sendErr(e) }
})
hilter({ cmd: 'ribbons', desc: '[bitlife] view earned achievement ribbons', type: 'bitlife' }, async (m) => {
    try {
        const l = await bl.getLife(m.sender)
        if (!l) return m.reply('No life running.')
        const ribbons = bl.getRibbons(l)
        if (!ribbons.length) return m.reply('No ribbons earned yet — keep playing.')
        return m.reply(box('RIBBONS', ribbons.map(r => r.name + ' — ' + r.desc)))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'kill|endlife', desc: '[bitlife] end your current life', type: 'bitlife' }, async (m) => {
    try { await bl.resetLife(m.sender); return m.reply('Life ended — start fresh with !life.') } catch (e) { return m.sendErr(e) }
})
