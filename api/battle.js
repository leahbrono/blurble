// GET /api/battle returns two memes picked completely at random from everyone's memes, your own included.

import { createApi } from '../server/api.js'
import { requireUser } from '../server/auth.js'
import { Meme, memeToClient } from '../server/models.js'

export default createApi({
    async GET(request) {
        await requireUser(request)
        const noStore = { headers: { 'Cache-Control': 'no-store' } }

        // $sample picks documents at random inside MongoDB.
        const memes = await Meme.aggregate([{ $sample: { size: 2 } }])

        if (memes.length < 2) {
            return Response.json({
                memes: [],
                message: 'There need to be at least two posts for a battle. Upload one to get things started!'
            }, noStore)
        }

        return Response.json({ memes: memes.map(memeToClient) }, noStore)
    }
})
