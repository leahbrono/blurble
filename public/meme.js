// Build a meme "post": the image with its caption underneath, like an Instagram or TikTok post.
// The caption is set with textContent, so text that users type is always shown as plain text, never as HTML.

export function describeMeme(meme) {
    return meme.caption ? `Post: ${meme.caption}` : 'Post with no caption'
}

// Uses <span>s rather than <div>/<p> so the result can sit inside a <button>.
export function createMeme(meme) {
    const post = document.createElement('span')
    post.className = 'meme-post'

    const frame = document.createElement('span')
    frame.className = 'meme'
    const image = document.createElement('img')
    image.src = meme.imageUrl
    image.alt = describeMeme(meme)
    image.loading = 'lazy'
    frame.append(image)
    post.append(frame)

    if (meme.caption) {
        const caption = document.createElement('span')
        caption.className = 'meme-caption'
        caption.setAttribute('aria-hidden', 'true') // Already read out through the image's alt text
        caption.textContent = meme.caption
        post.append(caption)
    }
    return post
}

export function winRateText(meme) {
    return meme.winRate === null ? 'No battles yet' : `Winrate: ${meme.winRate}%`
}
