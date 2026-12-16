import mongoose from 'mongoose'
import { connectDatabase, closeDatabaseIfLocal } from './database.js'
import { AuthError } from './auth.js'

// An error with an HTTP status, for "bad input" or "not found" style responses.
export class HttpError extends Error {
    constructor(status, message) {
        super(message)
        this.status = status
    }
}

export const isObjectId = (value) => typeof value === 'string' && mongoose.isValidObjectId(value)

// Wrap a set of method handlers ({ GET, POST, ... }) into one Vercel function.
// Connects to MongoDB, picks the handler for the request method and turns errors into JSON responses.
export function createApi(handlers) {
    return {
        async fetch(request) {
            const handler = handlers[request.method]
            if (!handler) {
                return Response.json({ error: 'Method not allowed' },
                    { status: 405, headers: { Allow: Object.keys(handlers).join(', ') } })
            }

            try {
                await connectDatabase()
                return await handler(request)
            } catch (error) {
                if (error instanceof AuthError) {
                    return Response.json({ error: error.message }, { status: 401 })
                }
                if (error instanceof HttpError) {
                    return Response.json({ error: error.message }, { status: error.status })
                }
                if (error instanceof SyntaxError) {
                    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 })
                }
                if (error.name === 'ValidationError') {
                    return Response.json({ error: 'Some of the post details are not valid.' }, { status: 400 })
                }
                console.error(`${request.method} ${new URL(request.url).pathname} failed:`, error)
                return Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
            } finally {
                await closeDatabaseIfLocal()
            }
        }
    }
}
