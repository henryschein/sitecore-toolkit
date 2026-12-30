# Changelog

Add notes under Unreleased as you work. `npm run release` turns them into the
release notes.

## [Unreleased]

## [1.7.0] - 2026-12-30

### Added
- **Find unlinked items**: right-click a page or its Data folder in the content
  tree. You can then choose items to delete. Sitecore confirms each one.
- Once a page's datasources are loaded, items in its Data folder that no
  component uses get a "Not linked" pill in the content tree. If the page has
  disabled components, which could be using them, it says "Not linked?".
- Enhanced Device Editor: **Remove Disabled** removes every disabled component
  at once. Nothing is saved until you click OK.

### Changed
- Enhanced Device Editor: datasource names load when you click **Get datasources**,
  and are kept until you click **Refresh datasources**. To load them the first
  time you open each page, turn on **Get datasources automatically**.

### Fixed
- Language flags: flags now show in the language menu too. Sitecore's own
  styles were hiding them.

## [1.6.0] - 2026-12-30

### Added
- Choose which tabs are hidden: click **Choose tabs** in the popup or under the
  tabs in Sitecore. Add your own, switch any off, or turn off the stricter rule
  for SKU Listing items. The original list is still the default.
- A small "Resuming where you left off" spinner while your last item reopens.

## [1.5.0] - 2026-12-29

### Added
- The toolkit keeps a log of its own errors. If something goes wrong, click
  **Download log** in the popup and send the file.

### Fixed
- Sitecore tabs left open while the toolkit updates no longer keep reporting
  "Extension context invalidated". Refresh them to use the toolkit again.

### Changed
- "Hide extra SKU Listing tabs" is now "Hide extra tabs" and works on every
  item. A line under the tabs says how many are hidden, warns if any have
  errors, and shows or hides them with one click.

## [1.4.0] - 2026-12-29

### Added
- Features from Sitecore Author Toolbox, each with its own checkbox: desktop
  notifications, syntax highlighter, reload from where you left off, search box,
  Live URL, Live status, grouped errors, tab sections, language flags, tree auto
  expand, character counter, right-to-left text, Translate mode copy button,
  fancy message bars and other enhancements.
- Live URL is already set up for the US, Canada, InSource, UK, Kent Express and
  corporate websites. Add or change sites with **Set up sites** in the popup.

### Changed
- New look for the popup, based on the GEP Component Library.
- Turn off Sitecore Author Toolbox after updating. While it is on, the features
  above stay paused so the two don't conflict.

## [1.3.0] - 2026-12-29

### Added
- Enhanced Device Editor: components with no linked datasource show an "Empty"
  pill.

## [1.2.1] - 2026-12-29

### Fixed
- Unzipping the download no longer creates a `sitecore-toolkit` folder inside
  another one.

### Changed
- Simpler install and update steps in the README.

## [1.2.0] - 2026-12-29

### Added
- Enhanced Device Editor: Top/Bottom buttons, linked datasource names, readable
  placeholders, and the selected rendering stays in view. It can be switched off
  in the popup.
- The popup shows the installed version and says when a newer one is available.

## [1.1.0] - 2026-09-29

### Added
- Hide extra tabs on SKU Listing items, with a checkbox in the popup.
- Restore scrolling on pages stuck with the `overflowHidden` class.

### Removed
- Product card item automation.
