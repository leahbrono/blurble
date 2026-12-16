import { createRemoteJWKSet, jwtVerify } from 'jose'

export class AuthError extends Error {
    constructor(message = 'Please log in.') {
        super(message)
        this.name = 'AuthError'
    }
}

let keySet

// Check the Auth0 access token sent by the browser and return the user's id ("sub").
// The browser gets this token from Auth0 after login and sends it as "Authorization: Bearer <token>".
export async function requireUser(request) {
    const header = request.headers.get('authorization') || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) throw new AuthError()

    const domain = process.env.AUTH0_DOMAIN
    const audience = process.env.AUTH0_AUDIENCE
    if (!domain || !audience) throw new Error('AUTH0_DOMAIN and AUTH0_AUDIENCE must be configured')

    // Auth0 publishes the public keys that sign its tokens; jose downloads and caches them.
    keySet ??= createRemoteJWKSet(new URL(`https://${domain}/.well-known/jwks.json`))

    try {
        const { payload } = await jwtVerify(token, keySet, {
            issuer: `https://${domain}/`,
            audience
        })
        if (!payload.sub) throw new AuthError()
        return payload.sub
    } catch {
        throw new AuthError('Your session has expired. Please log in again.')
    }
}
