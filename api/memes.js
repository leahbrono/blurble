// API for the signed-in user's own memes: list (GET), create (POST), edit the caption (PUT), delete (DELETE).

import { put, del } from '@vercel/blob'
import { createApi, HttpError, isObjectId } from '../server/api.js'
import { requireUser } from '../server/auth.js'
import { Meme, Vote, memeToClient, CAPTION_MAX } from '../server/models.js'

const MAX_BYTES = 4 * 1024 * 1024 // Vercel functions accept request bodies up to 4.5 MB
const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }

// Read an optional caption from form data or JSON and keep it a trimmed string.
function readCaption(value) {
    if (value === undefined || value === null) return ''
    if (typeof value !== 'string') throw new HttpError(400, 'The caption must be text.')
    const caption = value.trim()
    if (caption.length > CAPTION_MAX) throw new HttpError(400, `Keep the caption to ${CAPTION_MAX} characters or fewer.`)
    return caption
}

// Find a meme that belongs to this user, or respond 404.
async function findOwnMeme(id, userId) {
    if (!isObjectId(id)) throw new HttpError(400, 'Provide a valid post id.')
    const meme = await Meme.findOne({ _id: id, creatorId: userId })
    if (!meme) throw new HttpError(404, 'That post was not found in your gallery.')
    return meme
}

export default createApi({
    // GET /api/memes returns the signed-in user's memes, newest first.
    async GET(request) {
        const userId = await requireUser(request)
        const memes = await Meme.find({ creatorId: userId }).sort({ createdAt: -1 }).lean()
        return Response.json(memes.map(memeToClient), { headers: { 'Cache-Control': 'no-store' } })
    },

    // POST /api/memes takes form data with `image` (PNG or JPG) and an optional `caption`.
    // The image goes to Vercel Blob; the meme document with its Blob URL goes to MongoDB.
    async POST(request) {
        const userId = await requireUser(request)

        let form
        try {
            form = await request.formData()
        } catch {
            throw new HttpError(400, 'Send the post as form data.')
        }

        const image = form.get('image')
        if (!(image instanceof File) || image.size === 0) throw new HttpError(400, 'Choose an image to upload.')
        const extension = IMAGE_TYPES[image.type]
        if (!extension) throw new HttpError(400, 'Upload a PNG or JPG image.')
        if (image.size > MAX_BYTES) throw new HttpError(400, 'Images must be 4 MB or smaller.')

        const caption = readCaption(form.get('caption'))

        // Keep each user's uploads in their own folder. Auth0 ids look like "auth0|123", so make them path-safe.
        const folder = userId.replace(/[^a-zA-Z0-9]/g, '-')
        const blob = await put(`memes/${folder}/meme.${extension}`, image, {
            access: 'public',
            addRandomSuffix: true, // So two uploads never overwrite each other
            contentType: image.type
        })

        try {
            const meme = await Meme.create({ imageUrl: blob.url, caption, creatorId: userId })
            return Response.json(memeToClient(meme), { status: 201 })
        } catch (error) {
            // If saving to MongoDB fails, remove the uploaded file so it isn't left behind in Blob.
            await del(blob.url).catch(cleanupError => console.error('Blob cleanup failed:', cleanupError.name))
            throw error
        }
    },

    // PUT /api/memes takes JSON { id, caption } and updates the caption of one of your memes.
    async PUT(request) {
        const userId = await requireUser(request)
        const body = await request.json()
        const meme = await findOwnMeme(body?.id, userId)
        meme.caption = readCaption(body.caption)
        // Once edited, an older meme uses the new caption instead of its old top and bottom text.
        meme.topText = undefined
        meme.bottomText = undefined
        await meme.save()
        return Response.json(memeToClient(meme))
    },

    // DELETE /api/memes?id=... removes one of your memes from MongoDB and its image from Blob.
    async DELETE(request) {
        const userId = await requireUser(request)
        const id = new URL(request.url).searchParams.get('id')
        const meme = await findOwnMeme(id, userId)

        await del(meme.imageUrl).catch(error => console.error('Blob delete failed:', error.name))
        await meme.deleteOne()
        await Vote.deleteMany({ $or: [{ memeA: meme._id }, { memeB: meme._id }] })

        return Response.json({ deleted: String(meme._id) })
    }
})
