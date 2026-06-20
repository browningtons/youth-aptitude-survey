# Student Paths

A youth career-aptitude survey built with React, TypeScript, Vite, and Tailwind CSS. Students answer a short, age-adjusted question set and receive kid-friendly RIASEC-inspired aptitude results, career paths, and next-step ideas.

The project was built for a student science-fair style demo, but the code is public so families, teachers, and judges can inspect how the survey, privacy model, and live dashboard work.

## What It Does

- Lets students choose a visual theme and language.
- Collects only a first name/initial-style display name and grade band.
- Asks 15 questions per age group: elementary, junior high, or high school.
- Scores six aptitude profiles: Builder, Thinker, Creator, Helper, Persuader, and Organizer.
- Shows ranked results, career paths, course ideas, books, activities, and people to learn about.
- Generates shareable result links and downloadable artifacts.
- Includes an admin/demo dashboard with aggregate submission trends.
- Can send anonymized event data to a Google Apps Script endpoint backed by Google Sheets.

## Privacy Model

This is designed for public demo use with minimal data collection.

- No accounts.
- No full names required.
- No dates of birth.
- Grade band is stored instead of exact age.
- Share links encode results in the URL rather than requiring a server account.
- The Google Sheets integration should store only the small anonymized payload needed for aggregate charts.

## Local Setup

Requires Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Scripts

```bash
npm run dev      # start local Vite dev server
npm run build    # type-check and production build
npm run preview  # preview production build locally
npm run lint     # run ESLint
```

## Google Sheets Analytics

`google-sheets-script.js` contains the Apps Script side of the optional analytics pipeline. Deploy it as a Google Apps Script web app, then configure the frontend endpoint in the relevant source/config file before running a live demo.

The dashboard is aggregate-oriented. Review the script and sheet columns before collecting real student responses.

## Project Structure

```text
src/App.tsx                 # top-level survey flow
src/components/             # theme select, onboarding, survey, results, admin
src/data/                   # themes, questions, aptitude/career content
src/hooks/useSurvey.ts      # survey state, scoring, share/export flow
src/i18n/                   # translation strings
google-sheets-script.js     # optional Apps Script collector
DEMO_PREP.md                # fair-day talking points and demo guide
survey-qr.png               # QR asset for booth/demo use
```

## Deployment

The Vite base path is configured for GitHub Pages:

```text
/youth-aptitude-survey/
```

Expected public URL:

```text
https://browningtons.github.io/youth-aptitude-survey/
```

## Important Caveat

This is not a validated psychological or career diagnostic. It is a student project inspired by Holland RIASEC themes, adapted into kid-friendly language for exploration and discussion.
