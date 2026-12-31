// node scripts/lines.mjs   Writes lines/index.html, the ranking of subway lines, from public/data/subwayData.json. Runs before every build.
import fs from 'fs'
const root = new URL('..', import.meta.url), d = JSON.parse(fs.readFileSync(new URL('public/data/subwayData.json', root)))
const nice = (l) => (l === 'JZ' ? 'J/Z' : l.startsWith('S ') ? { Rock: 'Rockaway Park Shuttle', Fkln: 'Franklin Av Shuttle', '42nd': '42 St Shuttle' }[l.slice(2)] : l)
const isS = (l) => l.startsWith('S '), call = (l) => (isS(l) ? 'the ' + nice(l) : 'the ' + nice(l))
const pct = (x) => (x * 100).toFixed(1) + '%', n = (x) => x.toLocaleString('en-US')
const all = [...d.lines].sort((a, b) => a.otp_pct - b.otp_pct), main = all.filter((l) => !isS(l.line)), [w, w2, w3] = main, best = main.at(-1), best2 = main.at(-2)
const most = [...main].sort((a, b) => b.ttm_delays - a.ttm_delays), inc = [...main].sort((a, b) => b.ttm_major_incidents - a.ttm_major_incidents)[0]
const months = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' }
const win = d.data_window_ttm.replace(/\b[A-Z][a-z]{2}\b/g, (m) => months[m] || m).replace(' - ', ' to '), total = all.reduce((s, l) => s + l.ttm_delays, 0)
const latest = (l) => d.line_monthly[l.line].at(-1).otp, to = win.split(' to ')[1], low = [...main].sort((a, b) => latest(a) - latest(b))[0]
const year = to.split(' ')[1], mon = (m) => new Date(m + '-15T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long' }), ofYear = d.monthly_trend.filter((m) => m.month.startsWith(year)).sort((a, b) => b.total_delays - a.total_delays)
const span = (l) => { const m = d.line_monthly[l.line].filter((x) => x.month.startsWith(year)).sort((a, b) => a.otp - b.otp); return [m[0], m.at(-1)] }
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const faq = [
  ['What is the worst subway line in NYC?', `By on-time rate, the ${nice(w.line)}. Only ${pct(w.otp_pct)} of its trains reached the end of the line on time from ${win}. The ${nice(w2.line)} (${pct(w2.otp_pct)}) and the ${nice(w3.line)} (${pct(w3.otp_pct)}) come next.`],
  ['What is the most reliable subway line in NYC?', `The ${nice(best.line)}, at ${pct(best.otp_pct)} on time, followed by the ${nice(best2.line)} at ${pct(best2.otp_pct)}. The three short shuttles do better than both.`],
  ['Which subway line has the most delays?', `The ${nice(most[0].line)}, with ${n(most[0].ttm_delays)} delayed trains in 12 months. The ${nice(most[1].line)} had ${n(most[1].ttm_delays)}. Lines that run more trains collect more delays, so the on-time rate is the fairer way to compare them.`],
  [`What was the worst month for subway delays in ${year}?`, `${mon(ofYear[0].month)}, with ${n(ofYear[0].total_delays)} delayed trains across the system. ${mon(ofYear.at(-1).month)} had the fewest, at ${n(ofYear.at(-1).total_delays)}. Counted through ${to}.`],
  ['How is a train counted as on time?', 'The MTA counts a train as on time if it reaches its last stop no more than five minutes late and did not skip any planned stops.'],
  ['Where do these numbers come from?', `From the MTA's open datasets on data.ny.gov, covering ${win}. This is an independent project and is not affiliated with the MTA.`],
]
const url = 'https://nycsubway.app/lines', title = `Worst NYC Subway Lines of ${year}, Ranked by On-Time Rate`, desc = `The ${nice(w.line)} is on time ${pct(w.otp_pct)} of the time. The ${nice(best.line)} does best at ${pct(best.otp_pct)}. Every line ranked, MTA data, ${win}.`
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebPage', '@id': url, url, name: title, description: desc, isPartOf: { '@type': 'WebSite', '@id': 'https://nycsubway.app/#site', name: 'NYC Subway App', url: 'https://nycsubway.app/' }, publisher: { '@type': 'Organization', name: 'Drevic', url: 'https://drevic.com' } },
  { '@type': 'BreadcrumbList', itemListElement: [['NYC Now', 'https://nycnow.app/'], ['NYC Subway App', 'https://nycsubway.app/'], ['Worst lines', url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } ] }
const dark = (c) => ['#FCCC0A', '#A7A9AC', '#6CBE45'].includes(c)
const row = (l, i) => `<tr><td class="num">${i + 1}</td><th scope="row"><span class="b" style="background:${l.color};color:${dark(l.color) ? '#17191a' : '#fff'}">${isS(l.line) ? 'S' : nice(l.line)}</span><span class="nm">${isS(l.line) ? nice(l.line) : l.name.replace(l.line === 'JZ' ? 'J/Z ' : l.line + ' ', '')}</span></th><td class="num"><b>${pct(l.otp_pct)}</b></td><td class="num">${pct(latest(l))}</td><td class="num">${n(l.ttm_delays)}</td><td class="num hide">${l.ttm_major_incidents}</td></tr>`
fs.mkdirSync(new URL('lines/', root), { recursive: true })
fs.writeFileSync(new URL('lines/index.html', root), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#e9e9e7">
<meta property="og:type" content="website"><meta property="og:site_name" content="NYC Subway App"><meta property="og:url" content="${url}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="https://nycsubway.app/og.png?v=2">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="stylesheet" href="/src/lines.css">
<script>try{if(localStorage.getItem("nn-mode")==="dark")document.documentElement.setAttribute("data-mode","dark")}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header><a href="https://nycnow.app/">NYC Now</a> / <a href="https://nycsubway.app/">NYC Subway App</a> / Worst lines</header>
<main>
<h1>The worst NYC subway lines of ${year}, ranked</h1>
<p class="lead">${cap(call(w.line))} is the least reliable subway line in New York. Only ${pct(w.otp_pct)} of its trains finished on time from ${win}. ${cap(call(best.line))} is the most reliable full line, at ${pct(best.otp_pct)}.</p>
<p><a class="go" href="https://nycsubway.app/">Delayed now? Open the live map</a></p>
<h2>Every line, from least to most reliable</h2>
<table><thead><tr><th scope="col" class="num">#</th><th scope="col">Line</th><th scope="col" class="num">On time, 12 months</th><th scope="col" class="num">${to}</th><th scope="col" class="num">Delayed trains</th><th scope="col" class="num hide">Major incidents</th></tr></thead>
<tbody>
${all.map(row).join('\n')}
</tbody></table>
<p class="note">${win}. ${n(total)} delayed trains in all. ${cap(call(inc.line))} had the most major incidents, with ${inc.ttm_major_incidents}. In ${to} alone, ${call(low.line)} was lowest, at ${pct(latest(low))}. The MTA reports the J and Z together. Source: MTA open data on <a href="https://data.ny.gov">data.ny.gov</a>.</p>
<h2>Best and worst month for each line in ${year}</h2>
<table><thead><tr><th scope="col">Line</th><th scope="col">Worst month</th><th scope="col">Best month</th></tr></thead>
<tbody>
${main.map((l) => { const [lo, hi] = span(l); return `<tr><th scope="row"><span class="b" style="background:${l.color};color:${dark(l.color) ? '#17191a' : '#fff'}">${nice(l.line)}</span></th><td>${mon(lo.month)}, <b>${pct(lo.otp)}</b></td><td>${mon(hi.month)}, <b>${pct(hi.otp)}</b></td></tr>` }).join('\n')}
</tbody></table>
<p class="note">Share of trains on time, January to ${to}. You can reuse these figures with a link to this page.</p>
<h2>Questions</h2>
${faq.map(([q, a]) => `<h3>${q}</h3>\n<p>${a}</p>`).join('\n')}
<h2>Related tools</h2>
<ul><li><a href="https://nycnow.app/night">Late Night</a>: trains running between 10 PM and 5 AM</li><li><a href="https://nycnow.app/airport">Airport</a>: the fastest way to JFK, LaGuardia and Newark</li><li><a href="https://nycnow.app/noise-complaints">Loudest neighborhoods</a>: NYC areas ranked by 311 noise complaints</li><li><a href="https://nycnow.app/busy">How Busy</a>: usual crowds by station and hour</li></ul>
</main>
<footer><a href="https://drevic.com?ref=subway">Built by Drevic</a> Not affiliated with the MTA.</footer>
</body>
</html>
`)
console.log('lines/index.html', all.length, 'lines')
