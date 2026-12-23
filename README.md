# Flatline

**Is your CDC data still up to date?**

Live site: <https://aodhangit.github.io/flatline/>

Flatline checks when a CDC dataset last received new data. Paste a data.cdc.gov link, a dataset ID or a whole reference list, or search by topic.

CDC's own "Last updated" date also changes when someone edits a dataset's page, even if no data was added. Flatline uses the date the data itself last changed.

## Who it's for

Students, researchers, reporters and anyone else who cites CDC data.

## What the statuses mean

| Status | Meaning |
|---|---|
| Current | New data arrived within one update period plus 30 days |
| Overdue | Past that limit by up to 180 days |
| Stalled | Past that limit by more than 180 days, and no closing note was found (or data arrived after the note's end date) |
| Closed | Marked as ended by CDC, replaced by a newer dataset, or limited to a period that has passed |

Most CDC datasets list no regular schedule. Flatline shows when they last received data but doesn't rate them.

## Limits

- It doesn't say why a dataset stopped. Many date from the COVID-19 emergency and may have ended on purpose.
- The rules are automatic, so some statuses may be wrong. [review.md](review.md) lists the stalled datasets that still need a check by hand. [alternatives.md](alternatives.md) lists other sources for ten of them.
- Some closing notes appear only on a dataset's own page, not in CDC's catalog. Those are checked separately, not live, and each one is reviewed by a person before a status changes.
- Status is about timing, not about whether the numbers are right.
- It covers datasets on data.cdc.gov, not the rest of cdc.gov.

## Data source

[CDC's public data catalog](https://data.cdc.gov/browse), read live when the page opens. If CDC can't be reached, the page uses a saved copy and says so. The 30-day allowance follows a [2026 audit in Annals of Internal Medicine](https://doi.org/10.7326/ANNALS-25-04022). For federal data that was removed or altered, see [DataIndex.us](https://dataindex.us/terminations-tracker).

## Run it

Download this folder and open `index.html` in a browser. There is nothing to install.

For anyone changing it (needs [Node](https://nodejs.org) and Python 3):

- `rules.js` holds the status rules. The site and the weekly job both use it.
- `notes.js` holds CDC's exact words and end dates for closed datasets, and replacements matched by hand.
- `node tests/test.js` runs the tests.
- `node scripts/weekly.js` refreshes the backup copy (`saved.js`) and adds each dataset's status to `data/history.csv`. It also lists possible new closing notes in `data/to-review.md` for a person to check, and never changes a status because of them. Once the project is on GitHub, this runs every Monday.
- `scripts/check_accuracy.py` recalculates every status with separate code and lists any differences.

## Credits

By Aodhan Kawakyu-O'Connor, Brandeis University. Independent project, not affiliated with CDC. Built with help from Claude, an AI assistant.
