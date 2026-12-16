# Meme VS

Upload a meme, add top and bottom text, and send it into battle. Signed-in players see two random memes, vote for the funnier one, then see each meme's win rate. Your gallery lists your memes so you can edit their captions or delete them.

**Stack:** Node.js · Vercel Functions · MongoDB Atlas + Mongoose · Vercel Blob (images) · Auth0 (login)

**Project category:** Database + Backend Library. Auth0 adds real logins, which give each meme an owner and let the server allow only one vote per person per battle.

## Project structure

```
api/                 Vercel Functions (each file is one endpoint)
  config.js          GET public Auth0 settings for the browser
  memes.js           GET / POST / PUT / DELETE your memes
  battle.js          GET a random pair of memes to vote on
  votes.js           POST a vote
server/              Shared backend code (not endpoints)
  database.js        MongoDB connection, reused between requests
  models.js          Mongoose schemas: Meme and Vote
  auth.js            Checks the Auth0 access token on each request
  api.js             Wraps handlers: connects to the database, turns errors into JSON
public/              The website
  index.html         All five screens (login, home, battle, create, gallery)
  style.css
  main.js            Starts the app and switches screens with #home, #battle, #create, #gallery
  auth.js            Auth0 login and fetch() with the access token
  battle.js, create.js, gallery.js, meme.js
```

## How the data works

**Vercel Blob** stores only the image files. **MongoDB** stores everything else, and links to each image by its Blob URL.

`memes` collection: one document per meme.

```json
{
  "_id": "665f…a1",
  "imageUrl": "https://abc123.public.blob.vercel-storage.com/memes/auth0-123/meme-x7Kq2.png",
  "topText": "when the code works",
  "bottomText": "first try",
  "creatorId": "auth0|123",
  "wins": 7,
  "appearances": 12,
  "createdAt": "…", "updatedAt": "…"
}
```

`votes` collection: one document per vote. `pair` is the two meme ids sorted and joined, so A-vs-B and B-vs-A are the same battle. A unique index on `{ voterId, pair }` stops anyone voting twice on the same battle.

```json
{ "voterId": "auth0|456", "pair": "665f…a1_665f…b9", "memeA": "665f…a1", "memeB": "665f…b9", "winner": "665f…a1" }
```

| Action | Vercel Blob | MongoDB |
| --- | --- | --- |
| Upload | Stores the image, returns its URL | Creates a meme with that URL, the captions and your user id |
| Vote | — | Creates a vote, adds 1 appearance to both memes and 1 win to the winner |
| Edit captions | — | Updates `topText` / `bottomText` |
| Delete | Deletes the image file | Deletes the meme and its votes |

Captions are stored as text and drawn on top of the image with CSS, so editing a caption never touches the image.

## How login works

1. The browser uses the Auth0 SPA SDK to send the user to Auth0's login page. Auth0 hosts the email and password form, so passwords never reach this app.
2. Auth0 sends the user back with an **access token**.
3. Every API request includes `Authorization: Bearer <token>`.
4. `server/auth.js` checks the token's signature against Auth0's public keys (using the `jose` library) and reads the user id (`sub`). Every endpoint uses that id to decide what the user may see and change.

## API

All endpoints except `/api/config` need the `Authorization: Bearer <token>` header.

| Method and path | Result |
| --- | --- |
| `GET /api/config` | `{ domain, clientId, audience }` for starting Auth0 in the browser. |
| `GET /api/memes` | Your memes, newest first: `[{ id, imageUrl, topText, bottomText, wins, appearances, winRate }]`. |
| `POST /api/memes` | Form data with `image` (PNG or JPG, 4 MB max), `topText`, `bottomText`. Uploads the image to Blob and returns the new meme, status 201. |
| `PUT /api/memes` | JSON `{ id, topText, bottomText }`. Updates one of your memes' captions. |
| `DELETE /api/memes?id=…` | Deletes one of your memes and its image. |
| `GET /api/battle` | `{ memes: [a, b] }`: two random memes that aren't yours. If there aren't enough, `{ memes: [], message }`. |
| `POST /api/votes` | JSON `{ memeA, memeB, winner }`. Returns `{ memes: [a, b] }` with updated win rates, status 201. Status 409 if you already voted on that pair. |

Captions are limited to 60 characters. `winRate` is a whole percentage, or `null` before a meme's first battle.

---

## Set up and test locally

You'll need **Node.js 22 or newer**, plus free accounts on MongoDB Atlas, Auth0 and Vercel.

### 1. Install

```bash
npm install
```

### 2. MongoDB Atlas

1. Create a cluster (or reuse one) and a database user.
2. Under **Network Access**, allow `0.0.0.0/0`. Vercel's servers don't have fixed IP addresses, so the deployed site needs this.
3. Copy the connection string and add a database name before the `?`, for example `…mongodb.net/meme_vs?retryWrites=true…`. This is your `MONGODB_URI`.

### 3. Auth0

**The application (for the browser):**

1. **Applications › Applications › Create Application**, choose **Single Page Web Applications**.
2. In its **Settings**, set all three of these to `http://localhost:3000` (you'll add your Vercel URL later):
   - Allowed Callback URLs
   - Allowed Logout URLs
   - Allowed Web Origins
3. Further down, make sure **Refresh Token Rotation** is turned on, then save.
4. Copy the **Domain** (`AUTH0_DOMAIN`) and **Client ID** (`AUTH0_CLIENT_ID`).

**The API (so the server can trust the token):**

1. **Applications › APIs › Create API**. Give it a name and an identifier such as `https://meme-vs-api`. The identifier is your `AUTH0_AUDIENCE`. It doesn't have to be a real website.
2. In the API's **Settings**, turn on **Allow Offline Access** and save. Without this, Auth0 won't issue the refresh tokens the app uses to keep you logged in.

**Optional:** under **Branding › Universal Login**, set the colours to dark grey and `#FFE500` so the Auth0 login page matches the app.

### 4. Vercel (project, Blob store and environment variables)

```bash
npx vercel login
npx vercel link        # creates a Vercel project for this folder
```

1. In the Vercel dashboard, open the project and go to **Storage › Create › Blob**. Choose **public** access and connect it to this project. That adds `BLOB_READ_WRITE_TOKEN` for you.
2. In **Settings › Environment Variables**, add `MONGODB_URI`, `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID` and `AUTH0_AUDIENCE`, ticking Production, Preview **and** Development.
3. Pull them all into a local file:

```bash
npx vercel env pull .env.local
```

`.env.local` is in `.gitignore`, so your secrets aren't committed. (`vercel env pull` overwrites this file, so make changes in the dashboard and pull again.)

### 5. Run it

```bash
npm run dev
```

Open http://localhost:3000.

Local runs use your real Atlas database and real Blob store, the same as the deployed site.

**Testing checklist:**

- [ ] Log in, and sign up through the "Create an account" link
- [ ] Create a meme: the preview updates as you type, and Lock in takes you to your gallery
- [ ] In the gallery, open a meme, change its caption, save; then delete one (two clicks)
- [ ] **Battles need memes from other people.** Open a private window, sign up a second test account and upload two or more memes there. Then go back to your main account and press Start game.
- [ ] Vote: the heart, yellow outline and both win rates appear, and Next loads another battle
- [ ] Log out from the avatar menu

### 6. Deploy

```bash
npx vercel --prod
```

Then add your production URL (for example `https://meme-vs.vercel.app`) to the three Auth0 settings from step 3, next to `http://localhost:3000`, separated by a comma.

## Troubleshooting

- **"Could not start the app"**: `/api/config` couldn't find the Auth0 variables. Run `npx vercel env pull .env.local` again and restart `npm run dev`.
- **Callback URL mismatch** on the Auth0 page: the address in your browser isn't in Allowed Callback URLs. Check for `http` vs `https` and a trailing slash.
- **401 "Your session has expired"** on every request: `AUTH0_AUDIENCE` must exactly match the API identifier in Auth0, and `AUTH0_DOMAIN` must not include `https://`.
- **Database timeouts**: check Atlas Network Access, and the username and password in `MONGODB_URI`.
- **Upload fails**: check that the Blob store is connected to the project and is public, and that `BLOB_READ_WRITE_TOKEN` is in `.env.local`.

Locally, `vercel dev` can start a fresh function for each request, so `server/database.js` closes the MongoDB connection after each local request (when `VERCEL_ENV` is `development`). This keeps you under the Atlas free-tier connection limit.
