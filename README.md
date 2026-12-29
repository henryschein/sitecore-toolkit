# Sitecore Toolkit

A Chrome and Edge extension that makes the Sitecore Content Editor easier to work in.

## Features

| Feature | What it does | Checkbox |
| --- | --- | --- |
| Enhanced Device Editor | Adds **Top** and **Bottom** buttons, shows the name of each component's linked datasource, simplifies placeholder names, marks disabled components, and keeps the selected component in view | Yes |
| Hide extra SKU Listing tabs | Shows only the core tabs on SKU Listing items | Yes |
| Scroll fix | Lets you scroll pages that get stuck with scrolling turned off | Always on |

Click the toolkit icon in the browser toolbar to switch features on or off. Changes apply right away.

Datasource names come from the page's **saved** layout and usually take 10–20 seconds to load. If you move or change components in ways the toolkit can't follow, it shows the generic component names until you save.

## Install

1. Download [sitecore-toolkit.zip](https://github.com/henryschein/sitecore-toolkit/releases/latest/download/sitecore-toolkit.zip) and unzip it somewhere permanent, such as your Documents folder. The browser runs the extension from that folder, so don't delete it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `sitecore-toolkit` folder that contains `manifest.json`.
4. Refresh any open Sitecore tabs.

If you used the "Sitecore Device Editor - Enhanced" Tampermonkey script, turn it off. Running both causes conflicts.

## Update

The popup tells you when a new version is available. The extension does not update itself:

1. Download the new zip and replace the contents of your existing `sitecore-toolkit` folder. Keep the folder in the same place so your settings are kept.
2. On the extensions page, click the reload icon on Sitecore Toolkit.
3. Refresh any open Sitecore tabs.

## Development

Clone the repo and load its root folder with **Load unpacked**. There is no build step and nothing to install. After changing a file, reload the extension and refresh the Sitecore tab.

```
manifest.json      Which scripts run on which pages
features/          One script per feature
shared/features.js List of features with a checkbox, and the settings helper
popup/             Toolbar popup, built from the feature list
scripts/           Check and release scripts (need Node.js)
```

### Add a feature

1. Add an entry to `FEATURES` in `shared/features.js`. The popup checkbox appears automatically.
2. Create `features/my-feature.js`:

   ```js
   (() => {
       SitecoreToolkit.watchFeature('myFeature', enabled => {
           // Called on page load and whenever the checkbox changes.
           // Apply the feature, or undo it.
       });
   })();
   ```

3. Add it to `content_scripts` in `manifest.json`, with `shared/features.js` listed first.
4. Add a line under **Unreleased** in `CHANGELOG.md`.
5. Run `npm run check`.

This repository is public. Don't commit internal hostnames, credentials or content.

### Publish a release

Commit your work on `main`, then run one of these:

```
npm run release patch   # bug fixes:    1.2.0 -> 1.2.1
npm run release minor   # new features: 1.2.0 -> 1.3.0
npm run release major   # big changes:  1.2.0 -> 2.0.0
```

This updates the version and changelog, then commits, tags and pushes. GitHub Actions builds the zip and publishes it on the [Releases](https://github.com/henryschein/sitecore-toolkit/releases) page.
