# Alma activities

A Hebrew, right-to-left activity guide for babies aged 3–6 months.

The app has two pages:

- **Activities:** one random activity card. Swipe left or right, use an arrow key,
  or tap the next-activity button to move on. The pin icon at the top saves any
  activity. The deck visits every activity before reshuffling.
- **Pinned activities:** saved cards stay here until unpinned, including across
  reloads and days. New pins appear first. Previous favorites and manually chosen
  activities migrate automatically.

Nothing is mandatory or automatically pinned. Former daily activities are ordinary
cards in the deck. Each card still has instructions, sources, relevant context,
and an optional “done today” toggle. Completion never limits browsing or pinning.

Activities specifically focused on side preference carry a prominent
“תרגול להעדפת צד” badge. General activities with a side-preference adaptation
carry “כולל התאמה להעדפת צד”. Both labels appear on the activity card,
pinned cards, and the details dialog; the existing guidance notes remain available.

## Run locally

Start the development server:

    npm run dev

Open http://localhost:5173. Saving an HTML, CSS, JavaScript, or other site asset
automatically refreshes the browser. Your current card and pins stay saved.
The refresh connection is added only by the development server. Offline caching
is disabled on localhost so saved changes appear immediately.

You can also use npm start. To choose another port:

    npm run dev -- --port 3000

Node.js 20 or newer is required. No npm install or build step is needed.
You can still open index.html directly when automatic refresh is not needed.

## Check

    npm test

The tests cover full random cycles, unrestricted pinning, saved-state migration,
reloads and catalog changes, optional completion, swipe thresholds, native phone
touches, canceled pointer streams, quick flicks, vertical scrolling, mobile install
assets, offline loading, and updating cached files after a deployment.

## Deploy

Live site: [Alma activities](https://yaelkurz.github.io/alma-activities/).

GitHub Pages publishes the root of the `main` branch. Push changes to `main`
and GitHub automatically updates the site; deployment can take a few minutes.
No npm install, build command, or running development server is needed for hosting.

Repository settings: **Settings → Pages → Deploy from a branch → main → / (root)**.
The `.nojekyll` file tells GitHub Pages to serve the static files directly.
Keep the HTML, CSS, JavaScript, manifest, and `icons/` directory together;
their relative asset paths work under `/alma-activities/`.

## Install on a phone

Open the live site on the phone and tap the install icon in the header for instructions
or a native installation prompt when supported.

- **iPhone:** in Safari, tap Share → Add to Home Screen. Enable Open as Web App
  if shown, then tap Add.
- **Android:** in Chrome, open the menu → Install app / Add to Home screen.

Open the app once while online. Activities and pins are available for
offline use; source links and videos still need internet. Saved choices stay in that
browser/app on that device and does not sync between devices. The app uses a
standalone window, touch controls, and safe-area padding for phone screens.

The service worker checks the network first so future deployments are picked up
on the next online load, falling back to saved files when offline. The sprout app
icons match the site's existing mark; regenerate them with
`python3 scripts/generate-icons.py` (no extra Python packages needed).

## Activity sources

The activity details retain their source links and relevant supervision, readiness,
and side-preference notes. Guidance does not create required tasks or automatic pins.

- [WHO: daily movement, floor play, and accumulated awake tummy time](https://www.who.int/news-room/detail/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more)
- [AAP: supervised tummy time and safe sleep](https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/back-to-sleep-tummy-to-play.aspx)
- [AAP: daily reading and frequent talking, singing, and connection](https://www.healthychildren.org/English/ages-stages/baby/Pages/The-Secret-to-a-Smarter-Baby.aspx)

Sources reviewed December 12, 2026. Source links remain available in the activity details.

The tummy-time card also includes an optional progression to
independently reaching for a nearby toy. It is offered as ability develops, not
as a separate daily requirement. Instructions and examples reviewed December 13, 2026:

- [HSE: tummy-time progression and reaching as strength develops](https://www2.hse.ie/babies-children/parenting-advice/caring-for-a-new-baby/tummy-time/)
- [Pathways: Front Reach activity example](https://pathways.org/activities/front-reach)
- [Pathways: tummy-time abilities around five months, with a video](https://pathways.org/videos/tummy-time-abilities-at-5-months)

Soft-cloth play is an optional sensory activity in the deck.
It includes gentle body contact, slow visual tracking, brief cheek contact
with an adult-held cloth, and peekaboo with the adult's face. The instructions
keep the baby's eyes, nose and mouth clear and require close supervision.
Examples reviewed December 13, 2026:

- [Canadian Paediatric Society: fabric and scarf play for ages 3–6 months](https://caringforkids.cps.ca/handouts/pregnancy-and-babies/playtime_with_your_baby)
- [Wirral NHS: soft-cloth touch and scarf-tracking examples, in the 4–8 month section](https://www.wchc.nhs.uk/resources/ages-and-stages-asq-activities/)
- [Boston Children's Museum: infant scarf-play examples](https://resourcehub.bostonchildrensmuseum.org/resources/infant-playtime-with-scarves)
