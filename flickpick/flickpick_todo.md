# Wanna Watch to-do

In priority order. Tick a box when it's done. This file can be edited from Ship It
(open Wanna Watch there and tap Notes): tick, reword, add or delete lines and save.

- [ ] Check the family passcode works end to end with the Grok key, then change the passcode before sharing it
- [ ] Try "Send to Rebecca" for real, both directions
- [ ] Hand it to family and watch them use it on their own phones without help
- [ ] Pick a sync code that isn't easy to guess ("joe" is)
- [ ] Stop showing the same shows I keep ignoring
  > I'm also getting really tired of seeing the same four shows show up over and over again in the 'Based on what you love' because I haven't picked if I want to Watch or Nope them. I wish there was some where the app could realized, "hey, this dude has not selected Persons of Interest even though it's been the first hit for the last 5 times we've given him suggestions. Maybe he's just not that interested in it right now. Let's put it in the back of the list for a bit and get some fresh choices in here."
- [ ] Code cleanup pass (app.js is now about 5,900 lines)
  > Need to have it evaluate its own code and look for ways to clean it up, speed things up, refactor it in a way that makes it more effiecent.
- [ ] Seasons and episodes: a percent-complete slider for series
  > Want to think about seasons and episodes in a series. Right now, TV is treated the same as movies. Feels like we might want to do what ReelGood does and have you flag which episode you are on for better tracking. Now, assuming we could get the information, I'd put it right below the main show title card. First pass would literally be a list of Season 1: Ep1, Ep2, Ep3, etc. Then Season 2: Ep1, Ep2, etc. I wouldn't give anymore information about it. I'd look at what ReelGood does again. Not likely worth the effort though. Maybe another option would be to do the Good Read percentage complete. We tell you how many seasons/episodes or give you a slider that as you move it it shows the seasons and episodes going by with an end result of like 56% complete. I think I like that last design best.
- [ ] Installs properly to the Home Screen (web app manifest) and opens offline
- [ ] Link preview image and title for when the link is shared
- [ ] TMDB logo beside the credit line in Settings (TMDB asks for their approved logo)

## Making it real

The path from "family app" to a real product: a real website first, then Android, then Apple.

- [ ] Move Wanna Watch out of the public portfolio repo into its own repo (the steps are in going-private-plan.md)
- [ ] Buy a real domain name and point it at the app
- [ ] Real sign-in in place of sync codes (codes are guessable)
- [ ] Limits on the server so strangers can't spend the TMDB and AI allowance
- [ ] A privacy note and a first-run welcome
- [ ] TMDB: free with credit is fine while this is free; ask TMDB about a commercial license before charging or running ads
- [ ] Launch it as a real website
- [ ] Android app on Google Play
- [ ] Apple App Store, some day

## Ideas


- A weekly "what people are buzzing about" list: one web-searching AI call a week, shared by everyone
- Back Soon: new seasons of shows you already love
- [ ] Maybe: "Caught up" for series, a third answer beside Seen for shows with more to come
  > Tapping Seen on a series that's still running asks "Finished, or caught up?". Ended shows and movies skip the question.
  > It remembers how many seasons existed. When a new season shows up, the show comes back to Currently Watching with a "New season" badge.
  > Caught-up shows still count as loved or liked for picks. Seasons only, not episodes.

## Done

- [x] List searches get the whole list from the AI as bare titles, then fill in each one from the movie database
- [x] Same-name mix-ups fixed: titles are matched on year and movie-vs-show, not just the name
- [x] Refresh app button in Settings with the version number beside it
- [x] List searches ("Best Picture winners") return only true members of the list, then stop
- [x] A blank search with filters on offers "Search beyond your filter settings"
- [x] "What it's cost" is one line per month
- [x] "Only show what's new to me" checkbox on browse searches, hides Seen, Watchlist and Nope
- [x] Browse searches ("great sci-fi") keep loading as you scroll, respect your filters, and offer "Search beyond your filter settings" at the end
- [x] "More like this" only shows under title searches
- [x] Opening a show always lands at the top of its page; Back returns to the same spot in the results
- [x] Settings tidy-up: Filters under Library, provider checkbox in with the providers, Smart Features and Data tucked into Advanced settings
- [x] Make-a-profile nudge: gold dot on the gear and a gold Cloud Sync card until a sync code is set
- [x] Search is a normal search: every match shows, with Seen / Want / Nope already lit (New Finds is gone)
- [x] "More like this" under search results, no smart features needed
- [x] Start Here: a starter set of new releases and all-time favourites for brand-new people
- [x] Currently Watching row, right below the shared row
- [x] Trailer mode
  > Have an idea of somehow doing a 'trailer mode'
  > - Seamlessly stitches trailers from your lists into a single viewing stream. You click play and it just starts playing one trailer after the next from YouTube, without you having to do anything. We do this a lot for family movie night. I'll pick trailers and we'll watch them and then pick which show we want to see.
  > - Having thought about this a bit more.
  > - It's at the bottom of the discovery page
  > - We see a screen prepped for playing trailers.
  > - Below it is our buttons "Seen, Want, Nope" plus a new one Skip (that does exactly what you think it would).
  > - The minute these buttons are pressed, we move onto the next trailer.
  > - You click play and it starts playing something, likely randomly from the What you Love, Watch List, or Based on Your Watch List
  > - This way you can sit there and just watch trailers and press these butons to sort through however many shows you have the patience to actually sit through.
- [x] Renamed to "Wanna Watch"
- [x] Search forgives typos (2026-12-13)
- [x] "We Both Wanna Watch" shared row with a linked partner, including rewatches (2026-12-13)
- [x] Family passcode so relatives need no API key (2026-12-13)
- [x] One "Picked For You" row: new releases first, what's on my services, keeps going as I page (2026-12-13)
- [x] Cards no longer swap after appearing; swipe to page rows (2026-12-13)
- [x] Streaming services match again after TMDB renamed them (2026-12-13)
- [x] Popcorn Home Screen icon; Groq, fal.ai and current Grok models (2026-12-13)
- [x] Watchlist jump lands on the tapped show (2026-12-13)
- [x] Send a show to the person you're linked with; it lands in their "Recommended To You" row (2026-12-13)
- [x] Show page no longer hangs: database first, small fast AI calls last (2026-12-13)
- [x] A Nope clears a show from the shared row for both people (2026-12-13)
- [x] Page fits the phone and no longer zooms in on text boxes; Back button always there (2026-12-13)
