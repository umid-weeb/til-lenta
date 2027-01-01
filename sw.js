// Offline copy of the standalone app. The build fills in the file list and a
// version that changes whenever any file does, so a new release replaces the
// old copy as a whole and the app never runs a mix of two releases.

const VERSION = "55f1f14f8888";
const FILES = ["css/base.css", "css/gate.css", "css/home.css", "css/mine.css", "css/minute.css", "css/panel.css", "css/parts.css", "css/results.css", "css/say.css", "css/settings.css", "css/shell.css", "css/stage.css", "css/study.css", "css/tabbar.css", "css/talk.css", "css/talklog.css", "css/teachers-faces.css", "css/teachers-living.css", "css/teachers-states.css", "css/teachers.css", "css/tokens.css", "css/tutor.css", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "img/aurora.webp", "img/flame.svg", "img/gem-red.svg", "img/gem.svg", "img/mehribon/still.webp", "img/sky-bowl.webp", "img/sky-rise.webp", "img/soil.webp", "img/spare.svg", "img/task-build.svg", "img/task-dialog.svg", "img/task-gift.svg", "img/task-grammar.svg", "img/task-learn.svg", "img/task-minute.svg", "img/task-night.svg", "img/task-review.svg", "img/task-say.svg", "img/waves.svg", "img/yovuz/still.webp", "index.html", "js/account.js", "js/actions.js", "js/api.js", "js/app.js", "js/audio.js", "js/backup.js", "js/config.js", "js/core/acting.js", "js/core/backup.js", "js/core/brand.js", "js/core/build.js", "js/core/calendar.js", "js/core/cast.js", "js/core/courses.js", "js/core/cues.js", "js/core/day.js", "js/core/dayplan.js", "js/core/decks.js", "js/core/diamonds.js", "js/core/docs.js", "js/core/emotions.js", "js/core/extracards.js", "js/core/feeling.js", "js/core/freetalk.js", "js/core/geminikeys.js", "js/core/gender.js", "js/core/handacting.js", "js/core/handfilms.js", "js/core/headtracks.js", "js/core/keeps.js", "js/core/listening.js", "js/core/live.js", "js/core/liveliness.js", "js/core/livewords.js", "js/core/loudness.js", "js/core/mehribonface.js", "js/core/mehribonhands.js", "js/core/mehribonscript.js", "js/core/merge.js", "js/core/micdoor.js", "js/core/micstate.js", "js/core/mine.js", "js/core/mineplay.js", "js/core/minewords.js", "js/core/minute.js", "js/core/minuterun.js", "js/core/minutetalk.js", "js/core/mouthshape.js", "js/core/navshape.js", "js/core/pathshape.js", "js/core/plan.js", "js/core/problems.js", "js/core/ribbon.js", "js/core/savestate.js", "js/core/say.js", "js/core/search.js", "js/core/session.js", "js/core/spoken.js", "js/core/srs.js", "js/core/summary.js", "js/core/talk.js", "js/core/talkhints.js", "js/core/talklog.js", "js/core/talktime.js", "js/core/tape.js", "js/core/tutor.js", "js/core/voicesense.js", "js/core/wallet.js", "js/core/wave.js", "js/core/worddiff.js", "js/core/wordforms.js", "js/core/yovuzemotions.js", "js/core/yovuzface.js", "js/core/yovuzscript.js", "js/desktop.js", "js/host.js", "js/leaving.js", "js/legacy.js", "js/lib/awake.js", "js/lib/base64.js", "js/lib/dictation.js", "js/lib/dom.js", "js/lib/doubletap.js", "js/lib/ear.js", "js/lib/earworklet.js", "js/lib/facemesh.js", "js/lib/handplayer.js", "js/lib/hearout.js", "js/lib/icons.js", "js/lib/liveear.js", "js/lib/livingpaint.js", "js/lib/livingstage.js", "js/lib/micpermission.js", "js/lib/microphone.js", "js/lib/motion.js", "js/lib/outofsight.js", "js/lib/popover.js", "js/lib/recorder.js", "js/lib/rerun.js", "js/lib/resample.js", "js/lib/sfx.js", "js/lib/sheet.js", "js/lib/svg.js", "js/lib/talkway.js", "js/lib/voicefile.js", "js/lib/voiceline.js", "js/lib/voiceplayer.js", "js/main.js", "js/mining.js", "js/offline.js", "js/remote.js", "js/report.js", "js/staff.js", "js/store.js", "js/teachers-know.js", "js/tutor-api.js", "js/views/accountcard.js", "js/views/agechoice.js", "js/views/backupcard.js", "js/views/boards.js", "js/views/build.js", "js/views/cardhead.js", "js/views/chat.js", "js/views/consent.js", "js/views/coursepicker.js", "js/views/daycalendar.js", "js/views/deckcard.js", "js/views/dialog.js", "js/views/diamondgift.js", "js/views/drill.js", "js/views/extras.js", "js/views/forms.js", "js/views/grammar.js", "js/views/group.js", "js/views/handover.js", "js/views/handsfree.js", "js/views/holdbutton.js", "js/views/home.js", "js/views/homegrid.js", "js/views/keyscard.js", "js/views/lessons.js", "js/views/livingbook.js", "js/views/login.js", "js/views/logo.js", "js/views/manage.js", "js/views/mascots/doira.js", "js/views/mascots/livingfigure.js", "js/views/mascots/mehribon.js", "js/views/mascots/parts.js", "js/views/mascots/yovuz.js", "js/views/minehelp.js", "js/views/miner.js", "js/views/minescene.js", "js/views/minute.js", "js/views/minuteend.js", "js/views/minutefix.js", "js/views/minuteround.js", "js/views/minutescene.js", "js/views/modepick.js", "js/views/ownrow.js", "js/views/pagehead.js", "js/views/panel.js", "js/views/parts.js", "js/views/presstalk.js", "js/views/profilecard.js", "js/views/progress.js", "js/views/purse.js", "js/views/quiz.js", "js/views/redpath.js", "js/views/reminders.js", "js/views/roster.js", "js/views/say.js", "js/views/saydial.js", "js/views/saysteps.js", "js/views/setlist.js", "js/views/settings.js", "js/views/silkwave.js", "js/views/spent.js", "js/views/stage.js", "js/views/student.js", "js/views/study.js", "js/views/summary.js", "js/views/tabbar.js", "js/views/talk.js", "js/views/talkclock.js", "js/views/talklimit.js", "js/views/talklog.js", "js/views/talkscreen.js", "js/views/talkturns.js", "js/views/talkways.js", "js/views/talkwords.js", "js/views/taskcard.js", "js/views/teachers.js", "js/views/teacherscard.js", "js/views/topbar.js", "js/views/tutor.js", "js/views/tutorface.js", "js/views/voicemotion.js", "js/views/waveform.js", "js/views/waybutton.js", "js/views/webapp.js", "js/views/wordjourney.js", "js/views/wordsearch.js", "js/wallet.js", "manifest.webmanifest"];
// The lessons of each language. Only those of the one that is learned here are kept.
const COURSE_FILES = {"ru": ["data/dialogs.js", "data/grammar.js", "data/live.js", "data/media.js", "data/words.js"], "en": ["data/en/dialogs.js", "data/en/grammar.js", "data/en/live.js", "data/en/media.js", "data/en/minute.js", "data/en/say.js", "data/en/words.js"]};
// Pictures of the talk: each is kept from the first time it is seen, and stays over a release that did not change them.
const LATER_FILES = ["img/mehribon/brows.webp", "img/mehribon/eyes.webp", "img/mehribon/hands-beats.mp4", "img/mehribon/hands-cheers.mp4", "img/mehribon/hands-explains.mp4", "img/mehribon/hands-fingers.mp4", "img/mehribon/hands-halts.mp4", "img/mehribon/hands-heart.mp4", "img/mehribon/hands-hello.mp4", "img/mehribon/hands-hips.mp4", "img/mehribon/hands-laughs.mp4", "img/mehribon/hands-scarf.mp4", "img/mehribon/hands-shrugs.mp4", "img/mehribon/hands-thinks.mp4", "img/mehribon/hands-waves.mp4", "img/mehribon/lower.webp", "img/yovuz/brows.webp", "img/yovuz/eyes.webp", "img/yovuz/flush.webp", "img/yovuz/lower.webp"];
const LATER_VERSION = "6d0e7728a81f";
const CACHE_PREFIX = "til-lenta-";
const APP_CACHE = `${CACHE_PREFIX}app-${VERSION}`;
const FONT_CACHE = `${CACHE_PREFIX}fonts`;
const LATER_CACHE = `${CACHE_PREFIX}later-${LATER_VERSION}`;
const CURRENT_CACHES = [APP_CACHE, FONT_CACHE, LATER_CACHE];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
const START_PAGE = "index.html";

const absolute = (path) => new URL(path, self.registration.scope).href;

/**
 * Fetch one file past every cache on the way (the version in the address is
 * new to the host's cache too) and keep it under its plain address.
 */
async function store(cache, path) {
  const response = await fetch(`${absolute(path)}?v=${VERSION}`, { cache: "reload" });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // A fresh Response carries no address of its own, so the page sees the file under the address it asked for.
  // Only the type is carried over: length and encoding headers describe the bytes on the wire, not this body.
  const body = await response.blob();
  const type = response.headers.get("Content-Type") ?? body.type;
  await cache.put(absolute(path), new Response(body, { headers: { "Content-Type": type } }));
}

/** The lessons that an older copy on this device has: whoever learned from them goes on without a gap. */
async function filesKeptBefore() {
  const names = (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX) && !CURRENT_CACHES.includes(name));
  const older = await Promise.all(names.map((name) => caches.open(name)));
  const isKept = async (path) => (await Promise.all(older.map((cache) => cache.match(absolute(path))))).some(Boolean);
  const kept = await Promise.all(Object.values(COURSE_FILES).map(async (files) => ((await isKept(files[0])) ? files : [])));
  return kept.flat();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([caches.open(APP_CACHE), filesKeptBefore()])
      .then(([cache, lessons]) => Promise.all([...FILES, ...lessons].map((path) => store(cache, path))))
      .then(() => self.skipWaiting()),
  );
});

/** The page says which language is learned here: its lessons are fetched once, for the times without a network. */
async function keepCourse(courseId) {
  if (!Object.hasOwn(COURSE_FILES, courseId)) return;
  const cache = await caches.open(APP_CACHE);
  const isMissing = await Promise.all(COURSE_FILES[courseId].map(async (path) => !(await cache.match(absolute(path)))));
  await Promise.all(COURSE_FILES[courseId].filter((_, at) => isMissing[at]).map((path) => store(cache, path)));
}

self.addEventListener("message", (event) => {
  if (typeof event.data?.keepCourse !== "string") return;
  event.waitUntil(keepCourse(event.data.keepCourse).catch(() => undefined)); // offline: asked again at the next start
});

self.addEventListener("activate", (event) => {
  const isOutdated = (name) => name.startsWith(CACHE_PREFIX) && !CURRENT_CACHES.includes(name);
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(isOutdated).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** The app's own files: always from the stored copy; the network only for something the copy lacks. */
async function fromApp(request) {
  const cache = await caches.open(APP_CACHE);
  const wanted = request.mode === "navigate" ? absolute(START_PAGE) : request.url;
  return (await cache.match(wanted, { ignoreSearch: true })) ?? fetch(request);
}

/** A picture of the talk: fetched the first time, the kept copy from then on. */
async function fromLater(path) {
  const cache = await caches.open(LATER_CACHE);
  const kept = await cache.match(absolute(path));
  if (kept) return kept;
  const response = await fetch(`${absolute(path)}?v=${LATER_VERSION}`);
  const isPage = response.headers.get("content-type")?.startsWith("text/html"); // "sign in to this network" instead of a picture: not to be kept
  if (response.ok && !isPage) await cache.put(absolute(path), response.clone()).catch(() => undefined); // no room on the device: fetched again the next time
  return response;
}

/** Web fonts: the stored copy at once, refreshed in the background for next time. */
function fromFonts(event) {
  const address = event.request.url;
  const stored = caches.open(FONT_CACHE).then((cache) => cache.match(address));
  const fresh = fetch(address, { mode: "cors", credentials: "omit" }).then(async (response) => {
    if (response.ok) await (await caches.open(FONT_CACHE)).put(address, response.clone());
    return response;
  });
  // Keep the worker alive until the refresh is stored; offline it simply fails.
  event.waitUntil(fresh.catch(() => undefined));
  return stored.then((response) => response ?? fresh);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const later = LATER_FILES.find((path) => absolute(path) === `${url.origin}${url.pathname}`);
  if (later) event.respondWith(fromLater(later));
  else if (url.href.startsWith(self.registration.scope)) event.respondWith(fromApp(request));
  else if (FONT_HOSTS.includes(url.hostname)) event.respondWith(fromFonts(event));
});
