# Sitecore Toolkit

A Chrome and Edge extension that makes the Sitecore Content Editor easier to work in.

## Features

Every feature has a checkbox in the toolkit popup, except the scroll fix.

**Henry Schein**

| Feature | What it does |
| --- | --- |
| Enhanced Device Editor | Adds **Top**, **Bottom** and **Remove Disabled** buttons, shows the name of each component's linked datasource, marks components that have none as **Empty**, simplifies placeholder names, marks disabled components, keeps the selected component in view, and marks items in the page's Data folder that no component uses as **Not linked** in the content tree |
| Get datasources automatically | Loads datasource names the first time you open each page's Device Editor. Off by default |
| Hide extra tabs | Hides rarely used tabs, such as Appearance, Item Buckets and Workflow. A line under the tabs says how many are hidden and lets you show them. SKU Listing items show only the core tabs. **Choose tabs** lets you edit the list. Needs Tab sections |
| Scroll fix | Lets you scroll pages that get stuck with scrolling turned off. Always on |

**General**

| Feature | What it does |
| --- | --- |
| Desktop notifications | Tells you when a publish finishes |
| Syntax highlighter | Colors code in the rich text editor's HTML tab, the Edit HTML window and Scriban fields |
| Reload from where you left off | Reopens your last item, with a small spinner while it loads, and makes the browser's Back and Forward buttons work |
| Search box | Finds content or media from the top bar |

**Content Editor**

| Feature | What it does |
| --- | --- |
| Live URL | Links to the page on the public website. Henry Schein sites are already set up |
| Live status | Checks whether that page is published, and checks again after you publish |
| Grouped errors | Lists validation errors at the top. Click one to go to the field |
| Tab sections | Shows field sections as tabs. A red dot marks sections with errors |
| Language flags | Adds flags to the language menu, editor tab and publish window, and lists languages that have a version first |
| Tree auto expand | Keeps opening folders that hold a single item |
| Character counter | Shows the length of text fields |
| Right-to-left text | For Arabic, Hebrew, Persian, Urdu and Sindhi |
| Translate mode copy button | Copies text fields from one language to the other. Rich text fields are not copied |
| Fancy message bars | Clearer icons on Sitecore warnings |
| Other enhancements | Copy buttons in Quick Info, the item name in the browser tab, a link to open the item selected in a list, paths in tree search results, on/off switches, and the Folder tab instead of Search |

To choose which tabs are hidden, click **Choose tabs** in the popup. You can add any tab by name, or switch off ones you want to see. A tab that is switched off always shows, including on SKU Listing items.

To add or change websites for Live URL, click **Set up sites** in the popup. Your list is kept when the toolkit updates.

Live URL needs Sitecore's **Quick Info** section. If it is missing, turn it on in Sitecore's Application Options.

Click the toolkit icon in the browser toolbar to switch features on or off. Changes apply right away.

Datasource names come from the page's **saved** layout and usually take 10–20 seconds to load. To load them, click **Get datasources** at the bottom of the Device Editor. They are kept until you close the browser tab. If you'd rather load them the first time you open each page's Device Editor, turn on **Get datasources automatically** in the popup. To load them again, click **Refresh datasources**. Do this after you save changes the toolkit can't follow, such as adding a component. Until then it shows the generic component names.

To find items a page doesn't use, right-click the page or its **Data** folder in the content tree and choose **Find unlinked items**. You can then choose which ones to delete, and Sitecore asks you to confirm each one.

**Not linked** pills appear once a page's datasources are loaded, and are as current as those names. They go away after changes the toolkit can't follow, until you refresh. They only cover that page, so check an item's links before deleting it. **Not linked?** means no active component uses the item, but the toolkit can't tell whether a disabled one does.

## Install

**1. Download and unzip**

- Download [sitecore-toolkit.zip](https://github.com/henryschein/sitecore-toolkit/releases/latest/download/sitecore-toolkit.zip).
- Move it somewhere permanent, such as your Documents folder.
- Right-click it and choose **Extract All**, then **Extract**. You get a `sitecore-toolkit` folder.

Keep this folder. The extension stops working if you move or delete it.

**2. Open the extensions page**

Copy this into the address bar and press Enter:

```
chrome://extensions/
```

In Edge, use `edge://extensions/`.

**3. Turn on Developer mode**

Make sure the **Developer mode** switch is on:

![Developer mode switch turned on](docs/developer-mode.png)

**4. Load the extension**

- Click **Load unpacked**.
- Choose the `sitecore-toolkit` folder you extracted. Don't choose the zip file.

**5. Refresh your Sitecore tabs**

That's it. Click the toolkit icon in the browser toolbar to switch features on or off.

> [!IMPORTANT]
> Turn these off if you have them, because they conflict with the toolkit:
> - The **Sitecore Author Toolbox** extension. The toolkit's General and Content Editor features stay paused while it is on.
> - The "Sitecore Device Editor - Enhanced" Tampermonkey script.

## Update

The toolkit popup tells you when a new version is available. To install it:

1. Download the [latest zip](https://github.com/henryschein/sitecore-toolkit/releases/latest/download/sitecore-toolkit.zip) and unzip it.
2. Copy everything inside the new folder into your existing `sitecore-toolkit` folder, replacing the old files.
3. Go to `chrome://extensions/` and click the reload icon on Sitecore Toolkit.
4. Refresh your Sitecore tabs.

## Report a problem

The toolkit keeps a log of its own errors on your computer. Nothing is sent automatically.

1. Click the toolkit icon and choose **Download log** at the bottom.
2. Send the file by email or Teams to the person who gave you the toolkit. Say what you were doing and roughly when.

The log has the time and details of each error, your browser version, which features are on, and the paths of the Sitecore items you opened. It doesn't include field content, searches or the Sitecore server address. Don't post it in a GitHub issue, because this repository is public.

If the toolkit stops working right after an update, refresh your Sitecore tabs first.

## Development

Clone the repo and load its root folder with **Load unpacked**. There is no build step and nothing to install. After changing a file, reload the extension and refresh the Sitecore tab.

```
manifest.json      Which scripts run on which pages
background.js      Live status requests, desktop notifications and the log
features/          One script per feature
features/author/   Content Editor features, which share core.js
shared/features.js List of features with a checkbox, and the settings helper
shared/log.js      Records errors for the log file
shared/tabs.js     Default list of hidden tabs
shared/sites.js    Default sites for Live URL, and how addresses are built
vendor/            CodeMirror, used by the syntax highlighter
options/           Settings page for hidden tabs and Live URL sites
popup/             Toolbar popup, built from the feature list
shared/ui.css      Look of the popup and options page, from the GEP Component Library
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

3. Add it to `content_scripts` in `manifest.json`, with `shared/features.js` and `shared/log.js` listed first.
4. Add a line under **Unreleased** in `CHANGELOG.md`.
5. Run `npm run check`.

To log a problem you catch yourself, call `SitecoreToolkit.log('error', 'myFeature', 'What failed', error)`. Uncaught errors are logged automatically. Never log field content.

This repository is public. Don't commit internal hostnames, credentials or content.

For a Content Editor feature, use `SitecoreToolkit.editorFeature()` instead. It handles Sitecore redrawing the page. See the top of `features/author/core.js`.

### Change which tabs are hidden for everyone

Edit `DEFAULTS` in `shared/tabs.js`. People keep their own changes.

### Add a site to Live URL for everyone

People can add their own sites on the options page. To include one in the toolkit:

1. Add the site to `DEFAULTS` in `shared/sites.js`.
2. Add the address to `host_permissions` in `manifest.json`.
3. Run `npm run check`.

### Publish a release

Commit your work on `main`, then run one of these:

```
npm run release patch   # bug fixes:    1.2.0 -> 1.2.1
npm run release minor   # new features: 1.2.0 -> 1.3.0
npm run release major   # big changes:  1.2.0 -> 2.0.0
```

This updates the version and changelog, then commits, tags and pushes. GitHub Actions builds the zip and publishes it on the [Releases](https://github.com/henryschein/sitecore-toolkit/releases) page.

## Credits

The General and Content Editor features are based on [Sitecore Author Toolbox](https://github.com/ugo-quaisse/sitecore-author-toolbox) by Ugo Quaisse, used under the MIT license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
