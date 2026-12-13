# Alma activities

A Hebrew, right-to-left activity guide for babies aged 3–6 months.

The home screen creates a plan with four daily habits and three varied suggestions.
Daily habits stay in every plan. Shuffling preserves completed activities and manual
selections. The plan and progress persist for the device's local calendar day;
favorites persist across days and use the original site's storage key.

The library supports category, text, favorites, and equipment filters. Every
activity has detailed instructions, and the original guide remains available.

## Run locally

Start the development server:

    npm run dev

Open http://localhost:5173. Saving an HTML, CSS, JavaScript, or other site asset
automatically refreshes the browser. Your daily plan and favorites stay saved.
The refresh connection is added only by the development server; deployed files
keep their original content security policy.

You can also use npm start. To choose another port:

    npm run dev -- --port 3000

Node.js 20 or newer is required. No npm install or build step is needed.
You can still open index.html directly when automatic refresh is not needed.

## Check

    npm test

The tests cover fixed daily habits, varied and unique suggestions, replacing
activities, preserving selections and completion, invalid saved data, local-date
rollover, and Hebrew search.

## Deploy

Live site: [Alma activities](https://yaelkurz.github.io/alma-activities/).

GitHub Pages publishes the root of the `main` branch. Push changes to `main`
and GitHub automatically updates the site; deployment can take a few minutes.
No npm install, build command, or running development server is needed for hosting.

Repository settings: **Settings → Pages → Deploy from a branch → main → / (root)**.
The `.nojekyll` file tells GitHub Pages to serve the static files directly.
Keep index.html, styles.css, activities.js, planner.js, and app.js together;
their relative asset paths work under `/alma-activities/`.

## Daily guidance

The four daily habits are practical ways to include general guidance, not a
personal treatment plan or a requirement to complete a particular game.

- [WHO: daily movement, floor play, and accumulated awake tummy time](https://www.who.int/news-room/detail/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more)
- [AAP: supervised tummy time and safe sleep](https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/back-to-sleep-tummy-to-play.aspx)
- [AAP: daily reading and frequent talking, singing, and connection](https://www.healthychildren.org/English/ages-stages/baby/Pages/The-Secret-to-a-Smarter-Baby.aspx)

Sources reviewed December 12, 2026. The site includes these source links and
distinguishes daily habits from optional variety.

The existing daily tummy-time card also includes an optional progression to
independently reaching for a nearby toy. It is offered as ability develops, not
as a separate daily requirement. Instructions and examples reviewed December 13, 2026:

- [HSE: tummy-time progression and reaching as strength develops](https://www2.hse.ie/babies-children/parenting-advice/caring-for-a-new-baby/tummy-time/)
- [Pathways: Front Reach activity example](https://pathways.org/activities/front-reach)
- [Pathways: tummy-time abilities around five months, with a video](https://pathways.org/videos/tummy-time-abilities-at-5-months)

Soft-cloth play is an optional sensory activity in the library and suggestion
pool. It includes gentle body contact, slow visual tracking, brief cheek contact
with an adult-held cloth, and peekaboo with the adult's face. The instructions
keep the baby's eyes, nose and mouth clear and require close supervision.
Examples reviewed December 13, 2026:

- [Canadian Paediatric Society: fabric and scarf play for ages 3–6 months](https://caringforkids.cps.ca/handouts/pregnancy-and-babies/playtime_with_your_baby)
- [Wirral NHS: soft-cloth touch and scarf-tracking examples, in the 4–8 month section](https://www.wchc.nhs.uk/resources/ages-and-stages-asq-activities/)
- [Boston Children's Museum: infant scarf-play examples](https://resourcehub.bostonchildrensmuseum.org/resources/infant-playtime-with-scarves)
