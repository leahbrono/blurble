// Starts the app: checks the login, then shows one screen at a time based on the URL hash
// (#home, #battle, #create, #gallery) so the browser's back button works.

import { initAuth, login, signup, logout, getUser } from './auth.js'
import { showBattle } from './battle.js'
import { showCreate } from './create.js'
import { showGallery } from './gallery.js'

// Each screen and the function that loads its data when it opens.
const screens = {
    home: () => {},
    battle: showBattle,
    create: showCreate,
    gallery: showGallery
}

function route() {
    const name = location.hash.slice(1)
    const current = name in screens ? name : 'home'
    for (const screen of Object.keys(screens)) {
        document.querySelector(`#view-${screen}`).hidden = screen !== current
    }
    // Highlight the header link for the screen that's showing
    for (const link of document.querySelectorAll('.main-nav a')) {
        if (link.dataset.screen === current) link.setAttribute('aria-current', 'page')
        else link.removeAttribute('aria-current')
    }
    document.querySelector('#account-menu').hidePopover?.()
    window.scrollTo(0, 0)
    screens[current]()
}

async function showSignedIn() {
    const user = await getUser()
    document.querySelector('#account-name').textContent = user?.name || user?.email || 'Signed in'
    if (user?.picture) {
        const avatar = document.querySelector('#avatar-image')
        avatar.src = user.picture
        avatar.hidden = false
    }

    document.querySelector('#app-header').hidden = false
    document.querySelector('#app').hidden = false
    window.addEventListener('hashchange', route)
    route()
}

document.querySelector('#login').addEventListener('click', login)
document.querySelector('#signup').addEventListener('click', signup)
document.querySelector('#logout').addEventListener('click', logout)

const loading = document.querySelector('#loading')
try {
    const signedIn = await initAuth()
    loading.hidden = true
    if (signedIn) {
        await showSignedIn()
    } else {
        document.querySelector('#view-login').hidden = false
        // If Auth0 sent the visitor back with an error, show it on the login card.
        const params = new URLSearchParams(location.search)
        if (params.has('error')) {
            const note = document.createElement('p')
            note.className = 'error'
            note.textContent = `Login problem: ${params.get('error_description') || params.get('error')}`
            document.querySelector('.login-card').append(note)
            history.replaceState({}, document.title, location.pathname)
        }
    }
} catch (error) {
    loading.textContent = 'Could not start the app. Check the Auth0 settings and reload the page.'
    console.error(error)
}
