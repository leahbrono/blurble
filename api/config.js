// GET /api/config gives the browser the public Auth0 settings it needs to start the login.
// These values are not secret, but keeping them in environment variables means
// local and deployed versions can use different Auth0 settings without code changes.

export default {
    fetch() {
        const { AUTH0_DOMAIN: domain, AUTH0_CLIENT_ID: clientId, AUTH0_AUDIENCE: audience } = process.env
        if (!domain || !clientId || !audience) {
            return Response.json({ error: 'Auth0 is not configured.' }, { status: 500 })
        }
        return Response.json({ domain, clientId, audience })
    }
}
