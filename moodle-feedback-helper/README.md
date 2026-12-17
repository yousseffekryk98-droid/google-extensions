# Moodle Feedback Helper

A Chrome/Edge Manifest V3 extension for selecting your own feedback answers without repeated page scrolling.

## Install
1. Extract the ZIP into a folder.
2. Open Chrome and visit `chrome://extensions` (Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the extracted **moodle-feedback-helper** folder containing `manifest.json`.
5. Pin the extension from the browser's Extensions menu.

## Use
1. Open the Moodle feedback activity and navigate to the actual question form.
2. Click the extension icon. It lists visible radio groups and single-select dropdowns on the current page.
3. For each question, choose your actual answer, or select **Leave unchanged**.
4. Optionally choose a bulk answer and click **Set all matching**, then customize any individual question. Bulk matching uses the exact normalized option label, not its position; duplicate matches are skipped.
5. Click **Apply selected answers**. Review the filled form on Moodle. Submit it yourself.
6. On multipage feedback, repeat on each page. Rescan resets unapplied choices; reopening the popup also starts a fresh scan.

## Scope and privacy
No account credentials, remote server, storage access, broad host permissions, automatic clicking of submit buttons, or background scraping. Only active-tab access and script injection when you click the extension. It supports Arabic and English option labels as displayed by the page. Text fields, checkboxes, custom widgets, and forms inside inaccessible frames are not supported. Always check the actual form before submitting. Live Moodle markup varies by theme; if headings are unavailable it uses field names instead.

## Verification
The included Node.js mocked-DOM unit tests passed for radio and dropdown detection, separate choices, Arabic option text, preserving unchanged questions and stale-form checks. Run with `node tests/unit.cjs`. A full browser fixture test is also included (`node tests/test.cjs`, requires Playwright and Chromium; set CHROMIUM_PATH if needed), but browser execution was unavailable in the development environment. The actual university Moodle page has not been tested.
