// Gallery screen: list your memes, then view stats, edit the caption or delete one in a dialog.

import { api } from './auth.js'
import { createMeme, describeMeme } from './meme.js'

const grid = document.querySelector('#gallery-grid')
const message = document.querySelector('#gallery-message')
const dialog = document.querySelector('#meme-dialog')
const editForm = document.querySelector('#edit-form')
const dialogImage = document.querySelector('#dialog-image')
const stats = document.querySelector('#dialog-stats')
const captionInput = document.querySelector('#edit-caption')
const dialogError = document.querySelector('#dialog-error')
const saveButton = document.querySelector('#save-meme')
const deleteButton = document.querySelector('#delete-meme')

let memes = []
let selected = null       // The post open in the dialog
let confirmingDelete = false

function statsText(meme) {
    if (!meme.appearances) return 'No battles yet'
    return `Winrate ${meme.winRate}% · ${meme.wins} ${meme.wins === 1 ? 'win' : 'wins'} from ${meme.appearances} ${meme.appearances === 1 ? 'battle' : 'battles'}`
}

function createTile(meme) {
    const tile = document.createElement('button')
    tile.type = 'button'
    tile.className = 'gallery-tile'
    tile.dataset.id = meme.id
    tile.setAttribute('aria-label', `${describeMeme(meme)}. ${statsText(meme)}. Open to edit or delete.`)
    tile.append(createMeme(meme))
    tile.addEventListener('click', () => openDialog(meme.id))
    return tile
}

function renderGrid() {
    grid.replaceChildren(...memes.map(createTile))
    message.textContent = memes.length ? '' : "You haven't made any posts yet. Upload one from the home screen."
}

function openDialog(id) {
    selected = memes.find(meme => meme.id === id)
    if (!selected) return
    confirmingDelete = false
    deleteButton.textContent = 'Delete'
    dialogError.textContent = ''
    dialogImage.src = selected.imageUrl
    dialogImage.alt = describeMeme(selected)
    stats.textContent = statsText(selected)
    captionInput.value = selected.caption
    grid.querySelector(`[data-id="${selected.id}"]`)?.classList.add('selected')
    dialog.showModal()
}

dialog.addEventListener('close', () => {
    grid.querySelector('.selected')?.classList.remove('selected')
    selected = null
})

document.querySelector('#close-dialog').addEventListener('click', () => dialog.close())

// Save the new caption (PUT), then update the tile in place.
editForm.addEventListener('submit', async event => {
    event.preventDefault() // Keep the dialog open until the save finishes
    if (!selected) return
    saveButton.disabled = true
    dialogError.textContent = ''
    try {
        const updated = await api('/api/memes', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: selected.id, caption: captionInput.value })
        })
        memes = memes.map(meme => (meme.id === updated.id ? updated : meme))
        grid.querySelector(`[data-id="${updated.id}"]`)?.replaceWith(createTile(updated))
        dialog.close()
    } catch (error) {
        dialogError.textContent = error.message
    } finally {
        saveButton.disabled = false
    }
})

// Delete takes two clicks so a post isn't removed by accident.
deleteButton.addEventListener('click', async () => {
    if (!selected) return
    if (!confirmingDelete) {
        confirmingDelete = true
        deleteButton.textContent = 'Confirm delete'
        dialogError.textContent = 'This removes the post and its image for good.'
        return
    }

    deleteButton.disabled = true
    try {
        const id = selected.id
        await api(`/api/memes?${new URLSearchParams({ id })}`, { method: 'DELETE' })
        memes = memes.filter(meme => meme.id !== id)
        dialog.close()
        renderGrid()
    } catch (error) {
        dialogError.textContent = error.message
    } finally {
        deleteButton.disabled = false
    }
})

export async function showGallery() {
    // Only show the loading note the first time; after that, keep the memes on screen while they refresh.
    if (!grid.children.length) message.textContent = 'Loading your posts…'
    try {
        memes = await api('/api/memes')
        renderGrid()
    } catch (error) {
        message.textContent = `Could not load your posts: ${error.message}`
        console.error(error)
    }
}
