# Lesson experience audit — Arabic and English

Scope: the lesson pages as a learner meets them — reading flow, heading structure,
previous/next navigation, completion marking, related lessons, and how a learner
knows where they are in the path.

Two bodies of evidence:

* **Live site** (`https://auditdose.pages.dev/learn/`, `https://auditdose-en.pages.dev/learn/`),
  measured with `tools/audit-lessons.js` plus direct requests.
* **This branch** (`appjet`, based on the 1 December snapshot), where the fixes are
  prototyped and pinned by `tests/suite-lessons.js`.

Live and branch differ in shape, so findings are labelled accordingly.

## What the live site does today

| Aspect | Observation (live, both languages) |
| --- | --- |
| Lesson address | One page per lesson: `/learn/<slug>/` (58 slugs per language). |
| Heading | Exactly one `<h1>` per lesson page, followed by the lesson title. |
| Previous / next | Present and working; they move between adjacent lessons. |
| Position in the path | **No cue at all.** No progress bar, no "lesson 7 of 58", no path name. |
| Completion | **Not markable on the lesson page.** Only catalogue cards carry `aria-pressed` toggles. |
| Related standards | Rendered as plain `<bdi>` text — not links, so a learner cannot open the standard. |
| Practice entry | The practice CTA is duplicated on the page. |

The two gaps that matter for a learner are the missing position cue and the missing
completion control: without them a lesson page is a dead end that gives no sense of
progress and no way to record it. Both were confirmed by inspecting the rendered DOM
rather than the source.

## Findings, ranked

1. **No position cue on a lesson page (major).** A learner cannot tell where they are in
   a 58-lesson path, how much is left, or which path they are on. Evidence: live lesson
   DOM has no `<progress>`, no `aria-valuenow`, no "of N" text.
2. **No completion marking on a lesson page (major).** Completion only exists on the
   catalogue, so a learner who reads a lesson cannot record it without going back.
3. **Related standards are not links (minor).** `<bdi>` text names the standard but offers
   no route to it, which is the one action a learner wants at that point.
4. **Duplicated practice CTA (minor).** The same call to action appears twice, which reads
   as two different next steps.
5. **`#lesson-<id>` links are not addressable (major, branch).** In the snapshot the shell
   router splits the hash and treats `lesson-<id>` as an unknown section: it falls back to
   the previous view and shows a "section not found" notice. A shared lesson link
   therefore never opened the lesson, even though the learn module already knew how to
   jump to one.

## Fixes prototyped on this branch (both locales)

* `ar/assets/learning.js`, `en/assets/learning.js`
  * A position line above the reader: lesson number, path length, the role path's name
    and how many lessons in that path are complete — `#lesson-position`.
  * A `<progress>` bar bound to the same numbers — `#lesson-progress` — with `max` equal
    to the number of lessons in the learner's path, so the bar, the picker and the text
    can never disagree.
  * A completion toggle — `#done-lesson` — with `aria-pressed`, plus a `role="status"`
    `aria-live="polite"` region (`#lesson-status`) announcing the new count and the next
    lesson's title.
  * Previous / next controls (`#prev-lesson`, `#next-lesson`) with explicit
    `aria-label`s naming the destination ("Lesson 3 of 23: …"), so the buttons are not
    just "next".
  * A link from the lesson to its reference chapter, so the related material is
    reachable rather than named.
  * On load, a `#lesson-<id>` hash is honoured when that id exists in the lesson list.
* `ar/assets/core.js`, `en/assets/core.js`
  * The router now maps `lesson-<id>` to the `learn` module (`route()` and `routeId()`),
    so a shared lesson link opens the lesson instead of falling back with a
    "section not found" notice.

## Verification

```
node tests/suite-lessons.js      # 2 locales, position/completion/nav/deep-link
node tests/suite-lazy-js.js      # 42/42 — routing and deferred-module deep links still pass
```

`tests/suite-lessons.js` runs a real Chromium against a local static server for each
locale and asserts:

* the position line states position 1 and a path length, and that length equals both the
  progress `max` and the number of lessons in the picker;
* next moves to the following lesson and rewrites the hash; previous returns and rewrites
  it back;
* completion sets `aria-pressed="true"`, advances the bar by one, announces the new count
  in a polite `role="status"` region, and survives a reload;
* a `#lesson-<id>` deep link renders that lesson, leaves the picker agreeing with it, and
  sets the document title;
* the reference-chapter link resolves with HTTP 200;
* no page errors in either locale.

Both suites pass. The suite is registered in `tests/run-all.js`.

## How to measure again

```
node tools/audit-lessons.js            # snapshot tree
node tools/audit-lessons.js --live     # live origins
node tools/audit-lessons.js --json     # machine-readable
```

## Limitations

* `node tests/run-all.js` was started twice against this revision and exceeded its
  five-minute deadline both times (`exit 124`), so the whole 25-suite run is not
  reported as green here. The two suites that cover this work —
  `suite-lessons` and `suite-lazy-js` — pass on the current revision.
* The live site and this branch are different trees (58 slug pages live, a single
  `/learn/` reader here). The fixes are prototyped against the snapshot's reader and
  would need porting to the slug-page architecture, not copying.
* Nothing was merged to `main` and nothing was deployed.
