const { hilter } = require('../core')
const { generateEffect } = require('../core/ephoto')

const EFFECTS = [
    { cmd: 'advancedglow',   desc: 'advanced glow text effect' },
    { cmd: 'hologram3d',     desc: '3D hologram text effect' },
    { cmd: 'gradienttext',   desc: 'gradient text effect' },
    { cmd: 'style1917',      desc: '1917 style text effect' },
    { cmd: 'cartoonstyle',   desc: 'cartoon style text effect' },
    { cmd: 'blackpinkstyle', desc: 'blackpink style text effect' },
    { cmd: 'blackpinklogo',  desc: 'blackpink logo maker' },
    { cmd: 'logomaker',      desc: 'general logo maker' },
    { cmd: 'galaxystyle',    desc: 'galaxy style text effect' },
    { cmd: 'makingneon',     desc: 'neon text effect' },
    { cmd: 'deletingtext',   desc: 'text deletion effect' },
    { cmd: 'effectclouds',   desc: 'clouds text effect' },
    { cmd: 'luxurygold',     desc: 'luxury gold text effect' },
    { cmd: 'lighteffects',   desc: 'light text effect' },
    { cmd: 'glowingtext',    desc: 'glowing text effect' },
    { cmd: 'glitchtext',     desc: 'glitch text effect' },
    { cmd: 'galaxywallpaper',desc: 'galaxy wallpaper text effect' },
    { cmd: 'writetext',      desc: 'handwritten text effect' },
    { cmd: 'watercolortext', desc: 'watercolor text effect' },
    { cmd: 'underwatertext', desc: 'underwater text effect' },
    { cmd: 'typographytext', desc: 'typography text effect' },
    { cmd: 'summerbeach',    desc: 'summer beach text effect' }
]

for (const { cmd, desc } of EFFECTS) {
    hilter({ cmd, desc, type: 'textmaker' }, async (m, text) => {
        try {
            if (!text) return m.reply(`_provide text — example: !${cmd} hilter_`)
            m.react('⏳')
            const imgUrl = await generateEffect(cmd, text)
            m.react('✅')
            return m.send(imgUrl, {}, 'image')
        } catch (e) {
            console.log(`${cmd} error`, e)
            m.react('❌')
            return m.reply(`_effect failed: ${e.message}_`)
        }
    })
}
