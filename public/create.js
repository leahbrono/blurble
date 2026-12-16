// Create screen: pick an image, write a caption with a live preview, then upload.

import { api } from './auth.js'

const MAX_BYTES = 4 * 1024 * 1024
const form = document.querySelector('#create-form')
const imageInput = document.querySelector('#image-input')
const uploadLabel = document.querySelector('#upload-label')
const captionInput = document.querySelector('#caption-input')
const captionCount = document.querySelector('#caption-count')
const preview = document.querySelector('#create-preview')
const previewImage = preview.querySelector('img')
const previewCaption = preview.querySelector('.meme-caption')
const errorText = document.querySelector('#create-error')
const lockInButton = document.querySelector('#lock-in')

let previewURL

function updateCaption() {
    previewCaption.textContent = captionInput.value
    captionCount.textContent = captionInput.value.length
}

function clearPreview() {
    if (previewURL) URL.revokeObjectURL(previewURL)
    previewURL = undefined
    previewImage.hidden = true
    previewImage.removeAttribute('src')
    uploadLabel.textContent = 'Upload PNG or JPG'
}

imageInput.addEventListener('change', () => {
    errorText.textContent = ''
    const file = imageInput.files[0]
    clearPreview()
    if (!file) return

     if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
        errorText.textContent = 'Choose a PNG, JPG or GIF image.'
        imageInput.value = ''
        return
    }
    if (file.size > MAX_BYTES) {
        errorText.textContent = 'That image is over 4 MB. Choose a smaller one.'
        imageInput.value = ''
        return
    }

    previewURL = URL.createObjectURL(file)
    previewImage.src = previewURL
    previewImage.alt = 'Preview of your post'
    previewImage.hidden = false
    uploadLabel.textContent = file.name
})

captionInput.addEventListener('input', updateCaption)

form.addEventListener('submit', async event => {
    event.preventDefault()
    errorText.textContent = ''
    if (!imageInput.files[0]) {
        errorText.textContent = 'Choose an image first.'
        return
    }

    lockInButton.disabled = true
    lockInButton.textContent = 'Uploading…'
    try {
        // FormData sends the image file and the caption together as multipart form data.
        await api('/api/memes', { method: 'POST', body: new FormData(form) })
        form.reset()
        clearPreview()
        updateCaption()
        location.hash = '#gallery'
    } catch (error) {
        errorText.textContent = error.message
        console.error(error)
    } finally {
        lockInButton.disabled = false
        lockInButton.textContent = 'Lock in'
    }
})

export function showCreate() {
    errorText.textContent = ''
}
