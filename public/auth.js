// Auth0 login and authenticated requests to our API.
// The Auth0 SPA SDK is loaded from the CDN in index.html and exposes the global `auth0`.

let client

// Load the Auth0 settings from our API, create the client and finish a login redirect if there is one.
// Resolves to true when the visitor is signed in.
export async function initAuth() {
    const response = await fetch('/api/config')
    if (!response.ok) throw new Error(`Auth0 settings request failed (${response.status})`)
    const { domain, clientId, audience } = await response.json()

    client = await auth0.createAuth0Client({
        domain,
        clientId,
        // Keep the session in local storage with refresh tokens so it survives reloads,
        // including in browsers that block third-party cookies.
        cacheLocation: 'localstorage',
        useRefreshTokens: true,
        authorizationParams: {
            audience, // Ask for an access token that our API accepts
            redirect_uri: window.location.origin
        }
    })

    // After logging in, Auth0 sends the visitor back with ?code=...&state=... in the URL.
    const params = new URLSearchParams(window.location.search)
    if (params.has('code') && params.has('state')) {
        try {
            await client.handleRedirectCallback()
        } catch (error) {
            console.error('Login redirect failed:', error)
        }
        window.history.replaceState({}, document.title, window.location.pathname + window.location.hash)
    }

    return client.isAuthenticated()
}

export const login = () => client.loginWithRedirect()
export const signup = () => client.loginWithRedirect({ authorizationParams: { screen_hint: 'signup' } })
export const logout = () => client.logout({ logoutParams: { returnTo: window.location.origin } })
export const getUser = () => client.getUser()

// fetch() for our own API with the user's access token attached.
// Returns the parsed JSON, or throws an Error whose message is the API's error text.
export async function api(path, options = {}) {
    let token
    try {
        token = await client.getTokenSilently()
    } catch (error) {
        // The session ended (for example, the refresh token expired), so send them to log in again.
        if (error.error === 'login_required' || error.error === 'missing_refresh_token') {
            await login()
        }
        throw error
    }

    const response = await fetch(path, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${token}` }
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
        const error = new Error(data.error || `Request failed (${response.status})`)
        error.status = response.status
        throw error
    }
    return data
}
