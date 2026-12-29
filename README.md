# Flatline

**Is your CDC data still up to date?**

Live site: <https://aodhangit.github.io/flatline/>

Flatline checks when the data in a CDC dataset last changed. Paste a data.cdc.gov link, a dataset ID or a whole reference list, or search by topic.

The "Last Updated" date at the top of a CDC page also changes when someone edits the page, even if the data didn't change. Further down, the page lists a separate "Data Last Updated" date. That is the one Flatline uses.

## Who it's for

Students, researchers, reporters and anyone else who cites CDC data.

## What the statuses mean

| Status | Meaning |
|---|---|
| Current | The data changed within one update period plus 30 days |
| Overdue | Past that limit by up to 180 days |
| Stalled | Past that limit by more than 180 days, and no closing note was found (or the data changed after the note's end date) |
| Closed | Marked as ended by CDC, replaced by a newer version with the same name, or limited to a period that has passed |

Most CDC datasets list no regular schedule. Flatline shows when their data last changed but doesn't rate them.

## Limits

- A data change can be a correction rather than new data. CDC's catalog doesn't say which.
- It doesn't say why a dataset stopped. Many date from the COVID-19 emergency and may have ended on purpose.
- The rules are automatic, so some statuses may be wrong. [review.md](review.md) holds the automated findings. Apart from the nine closing notes described below, nobody has checked them by hand yet. Its hand-check sheet covers only some of the stalled datasets. [alternatives.md](alternatives.md) lists other sources for ten of them.
- Some closing notes appear only on a dataset's own page, not in CDC's catalog. Nine datasets are closed because of one. Claude, an AI assistant, found those notes, and software matched them word for word against CDC's pages. The author approved closing the nine, and read all nine notes on CDC's pages on December 24, 2026. A new note never changes a status until the author approves it.
- One dataset, `9cpv-whbv` (weekly deaths, 2015-2019), is closed by the author's decision of December 29, 2026. CDC lists a four-year schedule for it, but its title gives a finished period.
- Status is about timing, not about whether the numbers are right.
- It covers datasets on data.cdc.gov, not the rest of cdc.gov.

## Data source

[CDC's public data catalog](https://data.cdc.gov/browse), read live when the page opens. If CDC can't be reached, the page uses a saved copy and says so. The 30-day allowance follows a [2026 audit in Annals of Internal Medicine](https://doi.org/10.7326/ANNALS-25-04022). For federal data that was removed or altered, see [DataIndex.us](https://dataindex.us/terminations-tracker).

## Run it

Download this folder and open `index.html` in a browser. There is nothing to install.

For anyone changing it (needs [Node](https://nodejs.org) and Python 3):

- `rules.js` holds the status rules. The site and the weekly job both use it.
- `checker.js` reads pasted text: it finds dataset IDs, repairs links split across lines, lists references it can't check, and counts and orders the results.
- `advice.js` holds the wording: the answers for each dataset, what to do next, the note for a paper and the copied summary.
- `dates.js` holds the newest date inside each table. `node scripts/dates.js` refreshes it. It never guesses: a dataset without a known date column shows "Not known".
- `app.js` and `style.css` are the page. If you change a script or the styles, raise the `?v=` number in `index.html` so browsers don't mix old and new files.
- `python3 scripts/preview.py` starts a local preview at <http://localhost:8765>.
- `notes.js` holds CDC's exact words and end date for each closed dataset.
- `node tests/test.js` runs the tests.
- `node scripts/weekly.js` refreshes the backup copy (`saved.js`) and adds each dataset's status to `data/history.csv`. It also lists possible new closing notes, from page cards and descriptions, in `data/to-review.md` for a person to check, and never changes a status because of them. On GitHub, this runs every Monday.
- `scripts/check_accuracy.py` recalculates every status with separate code and lists any differences.

## Credits

By Aodhan Kawakyu-O'Connor, Brandeis University. Independent project, not affiliated with CDC. Built with help from Claude, an AI assistant.
