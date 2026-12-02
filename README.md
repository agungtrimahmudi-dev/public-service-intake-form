# Public Service Intake Form

A Google Apps Script web app that replaces a four-page paper survey with a
self-service form. Citizens fill it in on their phone, conditional rules decide
which blocks appear, and one submission lands in Google Sheets already structured
for analysis.

This is a reference implementation. Identities, organization names, districts,
logos and spreadsheet IDs are placeholders. No production configuration or real
respondentt data is included.

## The problem

The paper form works on paper and fails on everything else:

- Respondentts read internal coding that is none of their business. One question
  lists choices as 1, 2, 4, 8, 16 because the clerk sums them into a bitmask.
  Nobody arriving to request a public service should have to see that.
- Conditional rules are enforced by humans. "Fill block III if section 11
  contains any of codes 1, 4, or 8" means the respondentt checks their own
  answers, then the clerk checks them again.
- Data is typed twice. The respondentt writes on paper, the clerk retypes into a
  spreadsheet. Every retype is a fresh chance to be wrong, and the same
  organization name arrives spelled five different ways.

Google Forms does not fix this. It cannot render repeating tables, cannot hide a
block based on a combination of two answers, and cannot derive a category from an
existing entry.

## The approach

One definition, compiled twice.
  The ten conditional rules live in `shared/rules.js` as named functions R1-R10,
  each citing the line it comes from on the printed form. `tools/build.js` copies
  that file verbatim into both the server bundle and the browser bundle. The UI
  uses it to hide questions; the server uses it again before writing a row. There
  is no second version that can drift.

Codes are stored, not displayed.
  The respondentt sees "Library". The spreadsheet receives the numeric code, the
  label, and the summed bitmask, so the number stays analyzable without ever
  being shown to the person filling the form.

Validation sits on the field, not after submit.
  Required fields mark themselves as you go, multi-select is genuinely
  multi-select, and a skipped rating is flagged in place instead of after the
  form is submitted.

Named matching for organizations.
  Institution names are matched against a master list with aliases, so
  "Disdikbud" and "Dinas Pendidikan dan Kebudayaan" resolve to the same record
  rather than creating a duplicate row.

## Layout

```
apps-script/         server bundle: entry points, repository, validation,
                     submission service, reporting, PDF ledger, schema
shared/              rule and definition sources, compiled to both sides
data/                sample data, fixtures, edge-case inputs
tools/               build, PDF generation, QR generation, test runner
docs/                product requirements, business rules, deployment notes
n8n/                 sanitized reporting workflow
```

`shared/*.js` is the single source of truth. Never edit the copies inside
`apps-script/`; regenerate them with `tools/build.js`.

## Rules and validation

`shared/rules.js` exposes ten predicates, one per conditional requirement on the
form. They are pure functions of the answer object, which is what makes the same
file usable in a browser and in an Apps Script server context.

`tools/test.js` drives them directly with a small assertion harness: 88 checks
covering rule evaluation, search ranking, alias splitting, server-side sanitizing,
bitmask derivation, and submission-row shape.

```sh
node tools/test.js
```

Current status in this working copy: 88 passed, 0 failed.

## Running

The app targets Google Apps Script with a bound spreadsheet. Local work is
mostly generating bundles and running the test suite.

```sh
npm install
node tools/test.js            # rule, search, and sanitizer checks
node tools/build.js           # regenerate apps-script bundles from shared/
node tools/rakit-node-pdf.js  # render survey PDF locally
```

Deployment to Apps Script uses `clasp`. The `.clasp.json` in this repository is a
placeholder and deliberately excluded from version control, since the real file
names the script and project IDs.

## Configuration

`apps-script/Config.gs` holds spreadsheet and folder IDs as placeholders. Real
values are supplied at deploy time and never committed. `data/sample/` contains a
fully synthetic dataset used by tests and local previews.

## Known limitations

- The app depends on Apps Script quotas; large simultaneous submissions hit the
  daily execution limit rather than degrading gracefully.
- PDF rendering is done through a local Node toolchain rather than in Apps
  Script, so PDF output requires a workstation rather than working from the
  browser alone.
- The n8n reporting workflow is published sanitized; any local variant that names
  real credentials is excluded from this repository by `.gitignore`.
- Organization matching is alias-and-prefix based, not fuzzy. A typo in a new
  institution name still creates a new record until someone adds the alias.

## License

MIT, see [LICENSE](LICENSE).
