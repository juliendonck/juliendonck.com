# juliendonck.com

Open index.html for a single-image preview. To build the slideshow, use
Node 24, set `TUMBLR_API_KEY` in your environment, then run

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. Hover to pause, click the background
to advance, or click the image to open its Tumblr post.

GitHub Pages builds on pushes to master and hourly using the Actions secret
`TUMBLR_API_KEY`. The build collects up to 50 distinct recent reblog images.
Each visit starts with a fresh shuffle. Generated WebPs stay in dist/ and out of Git. A failed build
leaves the previous deployment online.
