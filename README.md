# ioswidget-for-movies-shows

An iPhone and iPad home screen widget, built with [Scriptable](https://scriptable.app), that shows your Up Next and upcoming episodes and movies. It reads your watch history from [MDBList](https://mdblist.com) and gets schedules, release dates and artwork from [TMDB](https://www.themoviedb.org).

<p align="center">
  <img src="screenshots/screen_1.png" alt="Movies and shows agenda widget" width="600">
</p>

## Features

- Up Next: the next unwatched episode of every show you are watching, with a progress bar
- Upcoming agenda: episodes and movies grouped by day, up to 6 months ahead
- Movies: theatrical and digital dates, with the platform when TMDB lists one
- Tags: Premiere, Finale, Series finale, Brand new show, Full season
- Same-day episode drops merged into one row (S02E01–E06)
- IMDb ratings on featured rows
- Optional discovery of extra movies and shows: popular, trending, anticipated, or by genre, studio, keyword, language or MDBList list. Check the script for more options
- Posters can be turned off (`POSTERS=false`) if you use the transparent theme.
## Installation

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store.
2. Get these API keys:
   - MDBList: sign in, open [Preferences](https://mdblist.com/preferences/) and copy your API key.
   - TMDB: create an account, open Settings > API and request a key.
3. In Scriptable, tap **+**, paste the contents of `script.js` and name the script **"Movies and shows agenda"**.
4. Tap the **play** button to run the script and enter the API keys (opens the full-screen view). The keys will be saved in the Keychain.
5. On your home screen, add a Scriptable widget of any size.
6. To change the view of the widget, long-press it, select **Edit Widget** and set:
   - **Script:** select **"Movies and shows agenda"**
   - **When Interacting:** Run Script
   - **Parameter:** a view category (optional, see below)
7. You can check the connection or change the keys using the **Menu** in the full-screen view.


> **Stremio users** can use the [MDBList addon](https://stremio-addons.net/addons/mdblist) to sync their watch history instantly. **Trakt users** can [import](https://docs.mdblist.com/docs/third-party/trakt) their watch history, ratings and everything else into MDBList easily.

## Widget views

Type one letter in the widget's Parameter field. Leave it empty for the default.

- `A` Up Next, upcoming movies and shows (default)
- `B` Upcoming movies and shows only
- `C` Upcoming movies only
- `D` Upcoming shows only
- `E` Up Next only

## Full-screen view

Tapping the widget or the Scriptable play button opens the full-screen view.

### Menu

- **Change keys:** replace your MDBList or TMDB key
- **Check connection:** tests both APIs and lists the status
- **Refresh all data:** clears saved data and downloads everything again
- **Select widget view:** lists the view and tap to copy the category

## Gotchas

- The full screen view is not an app, so a lot of iOS/iPadOS features are not available like split view, orientation change etc.
- iOS/iPadOS decides when widgets refresh, usually every 30 to 60 minutes
- Up Next only lists aired episodes. Once you are caught up, a show moves to the upcoming agenda until its next episode airs
- TMDB often has no release date until a few weeks before release
- Studio and keyword names use TMDB's first search match, so a generic name can pick the wrong one. TV studios are production companies, not channels
- Each `SHOWS` entry adds every upcoming episode of each show, so large numbers can fill the agenda quickly
- MDBList's free tier has a daily request limit. Each discovery category you turn on adds more TMDB calls.
- Your API keys live only in the iOS Keychain, never in the script, so the file is safe to share.
