const { hilter } = require('../core')
const anime = require('../core/anime')

hilter({ cmd: 'anime', desc: 'search anime — sends image + info', type: 'anime' }, async (m, text) => {
    try {
        if (!text) return m.reply('_provide an anime name — example: !anime Naruto_')
        m.react('⏳')
        const r = await anime.animeSearchImage(text)
        if (!r) return m.reply('_no results found_')
        const caption = '_' + r.title + '_\n\nType: ' + (r.type || 'Unknown') + '\nStatus: ' + (r.status || 'Unknown') + '\nEpisode: ' + (r.episode || 'Unknown') + '\nSubtitle: ' + (r.subtitleType || 'Unknown')
        if (r.image) return m.send(r.image, { caption }, 'image')
        return m.reply(caption)
    } catch (e) { console.log('anime error', e); return m.sendErr(e) }
})

hilter({ cmd: 'manga', desc: 'search manga — sends image + info', type: 'anime' }, async (m, text) => {
    try {
        if (!text) return m.reply('_provide a manga name — example: !manga Naruto_')
        m.react('🔎')
        const results = await anime.mangaSearch(text)
        if (!results.length) return m.reply('_no results found_')
        const r = results[0]
        const imgUrl = r.coverImages?.[0]?.imageUrls?.[0]
        const caption = '_' + r.title + '_\n\n' + (r.description || '') + '\nLatest: ' + (r.latestChapterTitle || 'Unknown') + '\n' + (r.updateInfo || '')
        if (imgUrl) return m.send(imgUrl, { caption }, 'image')
        return m.reply(caption)
    } catch (e) { console.log('manga error', e); return m.sendErr(e) }
})

hilter({ cmd: 'animegenres', desc: 'list anime genres', type: 'anime' }, async (m) => {
    try {
        const genres = await anime.animeGenres()
        if (!genres.length) return m.reply('_no genres found_')
        return m.reply('_anime genres_\n\n' + genres.slice(0, 25).map(g => g.genre_name + ' (' + g.total_anime_mapped + ')').join('\n'))
    } catch (e) { console.log('animegenres error', e); return m.sendErr(e) }
})

hilter({ cmd: 'animehome', desc: 'trending / featured anime', type: 'anime' }, async (m) => {
    try {
        const d = await anime.animeHome()
        const list = d.topBannerAnime || []
        if (!list.length) return m.reply('_no data found_')
        return m.reply('_trending anime_\n\n' + list.slice(0, 10).map((a, i) => (i + 1) + '. ' + a.name + ' (score: ' + (a.score || 'N/A') + ')').join('\n'))
    } catch (e) { console.log('animehome error', e); return m.sendErr(e) }
})

hilter({ cmd: 'animeschedule', desc: 'recently updated / scheduled anime', type: 'anime' }, async (m) => {
    try {
        const list = await anime.animeSchedule()
        if (!list.length) return m.reply('_no schedule data found_')
        return m.reply('_anime schedule_\n\n' + list.slice(0, 15).map(a => a.name + ' — Ep ' + a.episodeNumber + '/' + a.maxEpisodeNumber + ' (' + a.weekday + ')').join('\n'))
    } catch (e) { console.log('animeschedule error', e); return m.sendErr(e) }
})

hilter({ cmd: 'mangahome', desc: 'trending manga', type: 'anime' }, async (m) => {
    try {
        const list = await anime.mangaHome()
        if (!list.length) return m.reply('_no data found_')
        return m.reply('_trending manga_\n\n' + list.slice(0, 10).map((a, i) => (i + 1) + '. ' + a.title).join('\n'))
    } catch (e) { console.log('mangahome error', e); return m.sendErr(e) }
})

hilter({ cmd: 'mangaranktags', desc: 'trending manga tags', type: 'anime' }, async (m) => {
    try {
        const list = await anime.mangaRankTags()
        if (!list.length) return m.reply('_no data found_')
        return m.reply('_trending manga tags_\n\n' + list.slice(0, 15).map(t => t.rank + '. ' + t.title + ' (' + t.score_str + ')').join('\n'))
    } catch (e) { console.log('mangaranktags error', e); return m.sendErr(e) }
})

hilter({ cmd: 'mangarankfilters', desc: 'manga browse categories', type: 'anime' }, async (m) => {
    try {
        const list = await anime.mangaRankFilters()
        if (!list.length) return m.reply('_no data found_')
        return m.reply('_manga categories_\n\n' + list.map(cat => cat.name + ': ' + (cat.ranking_types || []).map(t => t.name).join(', ')).join('\n'))
    } catch (e) { console.log('mangarankfilters error', e); return m.sendErr(e) }
})

hilter({ cmd: 'mangasuggestions', desc: 'manga suggestion sections', type: 'anime' }, async (m, text) => {
    try {
        const list = await anime.mangaSuggestions(text || '')
        if (!list.length) return m.reply('_no suggestions found_')
        let msg = '_manga suggestions_\n\n'
        list.slice(0, 4).forEach(section => { msg += section.title + '\n'; (section.items || []).slice(0, 5).forEach(item => { msg += '  - ' + item.title + '\n' }); msg += '\n' })
        return m.reply(msg.trim())
    } catch (e) { console.log('mangasuggestions error', e); return m.sendErr(e) }
})

hilter({ cmd: 'animedb|animesearch2', desc: 'deeper anime database search', type: 'anime' }, async (m, text) => {
    try {
        if (!text) return m.reply('_provide an anime name_')
        const list = await anime.animeDbSearch(text)
        if (!list.length) return m.reply('_no results found_')
        return m.reply('_search results_\n\n' + list.slice(0, 8).map((a, i) => (i + 1) + '. ' + a.name + ' — score: ' + (a.score || 'N/A')).join('\n'))
    } catch (e) { console.log('animedb error', e); return m.sendErr(e) }
})
