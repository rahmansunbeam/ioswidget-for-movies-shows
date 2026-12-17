# ioswidget-for-movies-shows

An iPhone and iPad home screen widget, built with [Scriptable](https://scriptable.app), that shows your Up Next episodes and upcoming episodes and movies. It reads your watch history and watchlist from [MDBList](https://mdblist.com) and gets schedules, release dates and artwork from [TMDB](https://www.themoviedb.org).

## Installation

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store
2. Get two free API keys:
   - MDBList: sign in, open [Preferences](https://mdblist.com/preferences/) and copy your API key
   - TMDB: create an account, open Settings > API and request a key
3. In Scriptable, tap **+**, paste the contents of `Movies and shows agenda.js` and name the script
4. Run the script once. It asks for both keys and saves them in the iOS Keychain
5. Add a Scriptable widget to your home screen, long-press it, tap **Edit Widget** and set:
   - **Script:** this script
   - **When Interacting:** Run Script (opens the full list)
   - **Parameter:** a view letter (optional, see below)
6. Open the full page once by running the script, so it can measure the pill sizes the widgets use

## Widget views

Type one letter in the widget's Parameter field. Leave it empty for the default.

- `A` Up next, upcoming movies and shows
- `B` Upcoming movies and shows only
- `C` Upcoming movies only
- `D` Upcoming shows only
- `E` Up next only

The menu in the full page (MENU > Select widget view) copies the letter for you.

## Features

- Up Next: the next unwatched episode of every show you are watching, with a progress pill
- Upcoming agenda: episodes and movies grouped by day, up to 6 months ahead
- Movies: theatrical and digital dates, with the platform when TMDB lists one
- Tags: Premiere, Finale, Series finale, Brand new show, Full season
- Same-day episode drops merged into one row (S02E01–E06)
- IMDb ratings on featured rows
- Small, medium, large and extra large (iPad) widgets, plus Lock Screen widgets
- Full-page list with a menu: change keys, check connection, refresh data, select widget view
- Optional discovery of extra movies and shows: popular, trending, anticipated, similar, or by genre, studio, keyword, language or MDBList list
- Everything cached on the device to keep API use low

## Settings

Edit the constants at the top of the script:

- `MOVIES` and `SHOWS`: discovery categories and how many titles each adds (0 turns it off). Example values are in the comments
- `UPNEXT_MAX_*`: how many Up Next rows each widget size shows
- `HORIZON_DAYS`: how far ahead to look (default 182)
- `MDBLIST_KEY` and `TMDB_KEY`: leave empty to use the keys saved in the Keychain

## Gotchas

- iOS decides when widgets refresh, usually every 30 to 60 minutes
- The first run is slow because it downloads and draws all the artwork. Later runs use the cache
- Tinted and clear home screen modes wash out the artwork and colors
- In iPad Split View, Scriptable cannot read the real widget size, so the layout can be slightly off
- TMDB often has no digital release date or platform until a few weeks before release
- Studio and keyword names use TMDB's first search match, so a generic name can pick the wrong one. TV studios are production companies, not channels.
- Each `SHOWS` entry adds every upcoming episode of each show, so large numbers can fill the agenda quickly.
- MDBList's free tier has a daily request limit. Each discovery category you turn on adds more TMDB calls.
- Never paste your API keys into the script before sharing it.
