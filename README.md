# PurpleWave

PurpleWave automatically finds audio files in `public/music/` and organizes them by category folder.

## Music folders

Put each MP3, M4A, WAV, or OGG file in a category folder, for example:

- `public/music/🎧 𝐆𝐄𝐍 𝐙 𝐓𝐑𝐄𝐍𝐃𝐈𝐍𝐆 𝐇𝐈𝐓𝐒/`
- `public/music/🎧 𝐋𝐎𝐕𝐄 & 𝐕𝐈𝐁𝐄𝐙 💜/`

The folder name sets the category. For clearer song titles, use `Artist - Song title.mp3`. To keep a particular order, prefix filenames with numbers, for example `01. Alfaaz - Hamza Malik & Zain Zohaib.mp3` and `02. Arz Kiya Hai - Anuv Jain.mp3`. The app scans folders automatically; no code or manifest edits are needed. Songs with matching catalog artwork use that cover; unmatched songs use PurpleWave's own cover.

Only publish recordings and artwork you have permission to use. Songs and download links are public on the deployed site.

## Run locally

Install Node.js 20 or newer, then run:

```powershell
npm install
npm run dev
```

## Deploy on GitHub Pages

The included GitHub Actions workflow builds and publishes the site whenever you push to the `main` branch.

1. Install [Git for Windows](https://git-scm.com/download/win) or GitHub Desktop, then create an empty **public** GitHub repository. Don't add a README or other files when creating it.
2. From the project folder, initialize and push the project (replace the URL with your repository):

   ```powershell
   git init
   git add .
   git commit -m "Add PurpleWave music site"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.
4. Open the **Actions** tab, wait for **Deploy to GitHub Pages** to finish, then open the site URL shown in the workflow or **Settings → Pages**.

Keep the `public/music/` folders in the repository; the workflow includes them in the published site. Do not upload `node_modules/` or `dist/`, and use Git/GitHub Desktop rather than GitHub's web uploader for large tracks. Keep the published site below GitHub Pages' 1 GB site limit. Pages also has a soft bandwidth limit, so a dedicated audio host may be preferable if traffic grows.

## Features

- Browse and search tracks by title, artist, album, and category.
- Play, pause, skip, seek, adjust volume, shuffle, and repeat.
- Download tracks from cards, track rows, and either player.
- Create and edit playlists, reorder tracks, save likes, and view recent history.
- Likes, playlists, and history are saved in this browser only; there are no accounts or cross-device sync.
- Responsive navigation, a persistent player, a rotating record, a moving purple cat, and subtle floating hearts.
- Honors reduced-motion preferences.

To add a song to a playlist, create a playlist first, then press the centered `+` button on a song's cover and choose the playlist.
