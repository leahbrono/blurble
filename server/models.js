import mongoose from 'mongoose'

export const CAPTION_MAX = 150

// One document per meme. The image file itself lives in Vercel Blob; MongoDB keeps its URL.
const memeSchema = new mongoose.Schema({
    imageUrl: {
        type: String,
        required: true,
        match: /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//
    },
    // Shown under the image, like an Instagram or TikTok caption
    caption: { type: String, trim: true, maxlength: CAPTION_MAX, default: '' },
    // Older memes were made with top and bottom text. They're kept so those memes still have a caption.
    topText: { type: String, default: undefined },
    bottomText: { type: String, default: undefined },
    creatorId: {
        type: String,
        required: true // The Auth0 user id ("sub") of whoever uploaded it
    },
    wins: { type: Number, default: 0, min: 0 },
    appearances: { type: Number, default: 0, min: 0 } // Battles it has been voted on in
}, { collection: 'memes', versionKey: false, timestamps: true })

memeSchema.index({ creatorId: 1, createdAt: -1 }) // "Your Memes" gallery

// One document per vote. `pair` is the two meme ids sorted and joined,
// so A-vs-B and B-vs-A count as the same battle.
const voteSchema = new mongoose.Schema({
    voterId: { type: String, required: true },
    pair: { type: String, required: true },
    memeA: { type: mongoose.Schema.Types.ObjectId, ref: 'Meme', required: true },
    memeB: { type: mongoose.Schema.Types.ObjectId, ref: 'Meme', required: true },
    winner: { type: mongoose.Schema.Types.ObjectId, ref: 'Meme', required: true }
}, { collection: 'votes', versionKey: false, timestamps: true })

// Each user can vote on a given pair only once.
voteSchema.index({ voterId: 1, pair: 1 }, { unique: true })

export const pairKey = (a, b) => [String(a), String(b)].sort().join('_')

// The fields the browser needs for one meme, plus its win rate as a whole percentage.
export function memeToClient(meme) {
    const { _id, imageUrl, caption, topText, bottomText, wins, appearances } = meme
    return {
        id: String(_id),
        imageUrl,
        // Use the caption, or for older memes, their top and bottom text joined together
        caption: caption || [topText, bottomText].filter(Boolean).join(' '),
        wins,
        appearances,
        winRate: appearances ? Math.round((wins / appearances) * 100) : null
    }
}

export const Meme = mongoose.models.Meme || mongoose.model('Meme', memeSchema)
export const Vote = mongoose.models.Vote || mongoose.model('Vote', voteSchema)
