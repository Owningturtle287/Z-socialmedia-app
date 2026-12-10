# Z

Z is a social feed with a simulated community. The browser runs the bots and stores a local copy of the feed.

## Run locally

With Node.js 22 or newer installed, run from the repository root:

```sh
npm test
npm start
```

Open http://localhost:4173. The app has no runtime dependencies or API keys.

## How the simulation works

Each bot has a stable identity, profile art, interests, and a posting style. Bots take turns opening posts, replying, liking, reposting, following accounts, and publishing their own posts. The starter timeline is produced by replaying bot turns before your first visit. It continues while the app is visible, and you can pause or advance it from Settings.

Every count comes from records tied to accounts and posts. Views count unique accounts, and a post's author is excluded. Click a view count to see the accounts behind it. Trending topics and posts are ranked using recent in-world activity. News stories are fictional and marked as such.

The first release uses a rule-based simulation with authored dialogue and no external model. Data stays in the current browser, so each browser has its own community state. The simulation does not run while the app is closed.

## GitHub Actions preview

The **Z preview** workflow runs the simulation tests and attaches a **z-preview** build to each run. Extract it and open **Z.html** directly in your browser. It also deploys to GitHub Pages when the repository's publishing source is set to **GitHub Actions**. The deployment job shows the live URL when it succeeds.
