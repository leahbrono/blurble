// POST /api/votes records one vote: JSON { memeA, memeB, winner }.
// Both memes gain an appearance, the winner gains a win, and the updated stats come back.
// Each person counts once per pair: voting on the same pair again just shows the current stats.

import { createApi, HttpError, isObjectId } from '../server/api.js'
import { requireUser } from '../server/auth.js'
import { Meme, Vote, pairKey, memeToClient } from '../server/models.js'

// Return both memes' latest stats in the order they were sent.
async function currentStats(memeA, memeB) {
    const memes = await Meme.find({ _id: { $in: [memeA, memeB] } }).lean()
    const byId = new Map(memes.map(meme => [String(meme._id), memeToClient(meme)]))
    return [byId.get(memeA), byId.get(memeB)]
}

export default createApi({
    async POST(request) {
        const userId = await requireUser(request)
        const { memeA, memeB, winner } = (await request.json()) ?? {}

        if (![memeA, memeB, winner].every(isObjectId) || memeA === memeB || ![memeA, memeB].includes(winner)) {
            throw new HttpError(400, 'Provide two different posts and pick one of them as the winner.')
        }

        const count = await Meme.countDocuments({ _id: { $in: [memeA, memeB] } })
        if (count !== 2) throw new HttpError(404, 'One of these posts no longer exists.')

        await Vote.init() // Wait for the unique index to exist before relying on it
        try {
            await Vote.create({ voterId: userId, pair: pairKey(memeA, memeB), memeA, memeB, winner })
        } catch (error) {
            // 11000 is MongoDB's duplicate key error: the unique { voterId, pair } index found an earlier vote.
            if (error.code === 11000) {
                return Response.json({ memes: await currentStats(memeA, memeB), alreadyVoted: true })
            }
            throw error
        }

        await Meme.updateMany({ _id: { $in: [memeA, memeB] } }, { $inc: { appearances: 1 } })
        await Meme.updateOne({ _id: winner }, { $inc: { wins: 1 } })

        return Response.json({ memes: await currentStats(memeA, memeB), alreadyVoted: false }, { status: 201 })
    }
})
