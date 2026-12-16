// Battle screen: show two random memes, record a vote, then reveal both win rates.

import { api } from './auth.js'
import { createMeme, describeMeme, winRateText } from './meme.js'

const arena = document.querySelector('#battle-arena')
const message = document.querySelector('#battle-message')
const nextButton = document.querySelector('#next')
const cards = [...arena.querySelectorAll('.battle-card')]

const heartIcon = `<svg class="heart" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 7 4.5c2 0 3.6 1.1 5 2.9 1.4-1.8 3-2.9 5-2.9 3.8 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z"/>
</svg>`

let pair = []      // The two memes on screen
let voted = false
let busy = false

// Fill one card with its meme, a hidden heart and the (hidden until voting) win rate bar.
function renderCard(card, meme) {
    card.replaceChildren(createMeme(meme))
    card.insertAdjacentHTML('beforeend', heartIcon)

    const stats = document.createElement('span')
    stats.className = 'stats'
    stats.innerHTML = '<span class="stats-text"></span><span class="bar"><span style="width: 0%"></span></span>'
    card.append(stats)

    card.querySelector('.heart').style.visibility = 'hidden'
    stats.style.visibility = 'hidden'
    card.classList.remove('chosen')
    card.disabled = false
    card.setAttribute('aria-label', `Vote for this one. ${describeMeme(meme)}`)
}

// After voting, show each meme's win rate and mark the one the user picked.
function revealResults(memes, winnerSide) {
    cards.forEach((card, side) => {
        const meme = memes[side]
        card.disabled = true
        card.classList.toggle('chosen', side === winnerSide)
        card.querySelector('.heart').style.visibility = side === winnerSide ? 'visible' : 'hidden'

        const stats = card.querySelector('.stats')
        stats.querySelector('.stats-text').textContent = winRateText(meme)
        stats.querySelector('.bar span').style.width = `${meme.winRate ?? 0}%`
        stats.style.visibility = 'visible'
        card.setAttribute('aria-label', `${side === winnerSide ? 'Your pick. ' : ''}${describeMeme(meme)}. ${winRateText(meme)}`)
    })
}

async function loadPair() {
    busy = true
    voted = false
    message.textContent = 'Loading a battle…'
    cards.forEach(card => { card.disabled = true })
    nextButton.disabled = true

    try {
        const data = await api('/api/battle')
        if (data.memes.length < 2) {
            arena.hidden = true
            nextButton.hidden = true
            message.textContent = data.message
            return
        }
        pair = data.memes
        cards.forEach((card, side) => renderCard(card, pair[side]))
        arena.hidden = false
        nextButton.hidden = false
        message.textContent = ''
    } catch (error) {
        message.textContent = `Could not load a battle: ${error.message}`
        console.error(error)
    } finally {
        busy = false
        nextButton.disabled = false
    }
}

async function vote(side) {
    if (busy || voted || pair.length < 2) return
    busy = true
    cards.forEach(card => { card.disabled = true })

    try {
        const { memes, alreadyVoted } = await api('/api/votes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ memeA: pair[0].id, memeB: pair[1].id, winner: pair[side].id })
        })
        voted = true
        revealResults(memes, side)
        // Each person counts once per pair, so a repeat pick just shows the current results.
        message.textContent = alreadyVoted ? "You've voted on this pair before, so here's how they're doing." : ''
        nextButton.focus()
    } catch (error) {
        message.textContent = error.message
        if (error.status === 404) {
            // One of the memes was deleted: move on to a new battle.
            setTimeout(loadPair, 1200)
        } else {
            cards.forEach(card => { card.disabled = false })
        }
    } finally {
        busy = false
    }
}

cards.forEach((card, side) => card.addEventListener('click', () => vote(side)))

// Next works both after voting and as a skip before voting.
nextButton.addEventListener('click', () => {
    if (!busy) loadPair()
})

export function showBattle() {
    loadPair()
}
