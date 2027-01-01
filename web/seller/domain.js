// The shop's own domain: typing it, the record to add, and what we found there.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { choose, copy, field, note, send, sure } from '../shared/pieces.js'
import { titled, way } from '../buyer/rows.js'
import { api } from './shop.js'

const STATE = {
  waiting: ['needs', 'We are waiting for your record. We look every 5 minutes. It can take some hours.'],
  proved: ['needs', 'The record is right. We are getting the certificate now, usually within a few minutes.'],
  on: ['money', 'It works. Your other link works too.'], broken: ['stop', 'It worked before, but not any more. Buyers can still use your other link.'], off: ['stop', 'This domain is off.'],
}
/** What is wrong, and what to do. `d`: { domain, way, records }. */
const PROBLEM = {
  nothing: () => 'The record is not there yet. That is normal at the start.',
  elsewhere: d => d.way === 'whole' ? 'There is another website on this domain, or an old record. If you need it, remove this domain here and use a name in front.' : `The record "${d.records[0].name}" leads to another place. Change its value to the one above.`,
  twice: d => `Your domain office added the domain by itself. Type only "${d.records[0].name}" as the name.`,
  orange: () => 'At Cloudflare the cloud beside the record is orange. Tap it, so that it turns grey.',
  aaaa: () => 'Please delete the old record of the type AAAA. Otherwise some phones go to the old place.',
  proof: () => 'The record of the type TXT is missing or different. It shows us that the domain is yours.',
  caa: () => 'Your domain allows only other certificate offices. Add a record of the type CAA with the value: 0 issue "letsencrypt.org"',
  taken: () => 'This domain belongs to another shop here. Please write to us.',
  certificate: () => 'The certificate did not come yet. We try again every 15 minutes.',
  waited: () => 'We found no right record in 7 days, so we stopped looking. You can add the domain again.',
}
const words = d => `Please add this at the place where the domain ${d.domain} was bought, under DNS:\n${d.records.map(r => `Type ${r.type}, name ${r.name}, value ${r.value}`).join('\n')}\nPlease change nothing else there.`
const record = r => html`<dl class="sum">${[['Type', r.type], ['Name', r.name], ['Value', r.value]].map(([what, value]) => html`<div><dt>${what}</dt><dd>${value}</dd></div>`)}</dl>
  <div class="wrap"><button type="button" class="quiet" data-do="copy" data-words="${r.value}">${icon('copy')}Copy the value</button></div>`

const shown = d => html`<section class="card"><h2>${d.domain}</h2>${note(...STATE[d.state])}${d.problem && html`<p>${PROBLEM[d.problem](d)}</p>`}
    ${d.state === 'on' && html`<div class="wrap"><a class="quiet" href="${d.site}" target="_blank">${icon('arrow-square-out')}See it</a>
      <button type="button" class="quiet" data-do="copy" data-words="${d.site}">${icon('copy')}Copy the link</button></div>`}</section>
  ${!['on', 'off'].includes(d.state) && html`<section class="card"><h2>${d.records.length > 1 ? 'Add these records' : 'Add this one record'}</h2>
    <p class="small soft">Sign in where you bought the domain, such as GoDaddy, Hostinger or BigRock, and look for "DNS". Change nothing else there, so your email goes on working.</p>
    ${d.records.map((r, i) => html`${i > 0 && html`<hr>`}${record(r)}`)}
    <div class="wrap"><button type="button" class="quiet" data-do="look">${icon('arrow-clockwise')}I have added it, look now</button>
      <button type="button" class="quiet" data-do="copy" data-words="${words(d)}">${icon('copy')}Copy it for the person who made my website</button></div></section>`}
  ${d.state !== 'off' && html`<button type="button" class="quiet stop" data-do="away">${icon('trash')}Remove this domain</button>`}`
const ask = ({ data, ui }) => html`<form class="card" data-do="add"><h2>${data.domain ? 'Add a domain again' : 'Do you have a domain?'}</h2>
  ${field('domain', 'Your domain', { most: 253, hint: 'Such as crumbstudio.in', more: html`autocapitalize="none" autocomplete="off" spellcheck="false" inputmode="url"` })}
  ${data.whole ? choose('way', 'Is there a website or email on it?', [['front', 'Yes, or I am not sure'], ['whole', 'No, it is empty']], ui.way ?? 'front', { redraw: 'way' }) : ''}
  <p class="small soft">${ui.way === 'whole' ? 'Your shop then stands on the domain itself. A website that is there now would be gone.'
    : 'Your shop gets a name in front, such as shop.crumbstudio.in. Your website and your email stay as they are.'}</p>
  ${send('Go on')}</form>`

export default {
  title: 'Your own domain',
  load: c => get(`${api(c)}/domain`),
  view: c => html`<div class="page narrow">${way('Links', `/${c.params.shop}/links`, { from: 'Links', kind: 'stays' })}${titled('Your own domain')}
    ${!c.data.domain && html`<p class="soft">You do not need one. Your link works without it. If you have bought a domain, buyers can find your shop there too. Paying stays on our address, so their money has one safe place.</p>`}
    ${c.data.domain && shown(c.data)}${(!c.data.domain || c.data.state === 'off') && ask(c)}</div>`,
  do: {
    way: c => { c.ui.way = c.el.value },
    copy: c => copy(c.set.words, tell),
    async add(c) { await post(`${api(c)}/domain`, { domain: c.values.domain, way: c.values.way ?? 'front' }); await c.reload() },
    look: async c => { await post(`${api(c)}/domain/look`); tell('We look now. This page changes by itself') },
    away: c => sure('Remove this domain?', `${c.data.domain} then no longer leads to your shop. Your other link goes on working. Please delete the record at your domain office too.`, 'Remove it',
       async () => { await del(`${api(c)}/domain`); await c.reload() }),
  },
}
