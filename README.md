# Project Cards

A compact image grid for Obsidian Bases. Track priorities and deadlines while keeping blocked projects visible with muted covers.

## Install with BRAT

1. Enable Bases and the BRAT community plugin in Obsidian.
2. Run **BRAT: Add a beta plugin for testing** and enter `anbdesign/Obsidian-Project-Cards`.
3. Select the latest release and enable Project Cards.
4. Open a Base, add a view with the **Project Cards** layout and choose a cover property or formula.

The plugin uses your existing Base filters and sorting. Make sure filters include any blocked projects you want to see. The default note properties are `Image`, `status`, `priority` and `deadline`. No changes to notes are required.

Add a `Todos` property with a Things list link such as `things:///show?id=YOUR_LIST_ID` to show a blue checklist icon beside the priority. Click the icon to open the list. It also works with priorities hidden. The property accepts a plain URL or a Markdown link, including HTTP and HTTPS links.

The inline layout defaults to a 436 px target width. Covers keep the selected ratio (default 1:1) and fill the available height until they reach 60% of the width inside the padding and gap. Wider covers scale down proportionally and stay vertically centered. Text wraps or truncates in the remaining space. Changing text size leaves the cover dimensions unchanged. Adjust these in Layout. Older vertical card width and ratio settings no longer apply.

Cards and covers use `corner-shape: superellipse(1.5)` when supported. Other devices keep the standard rounded corners. The corner radius setting controls both styles.

## Folder icons

Right-click a folder in Files and choose **Project Cards folder icon…**, or open **Settings → Project Cards** and type a folder name or part of its path. Choose a matching path from the suggestions. Select one of 100 SF Symbols or paste a single character. Choose a color swatch or a custom color, check the preview and select **Save**. Copy the actual glyph rather than its name or code. Custom glyphs require a compatible font on each device. The closest explicit folder assignment applies to every note below it. Reset an assignment to inherit again. Assignments are saved in the plugin’s data.json and follow folder renames while the plugin is running. With no assignment, familiar categories such as Projects, Plans & Trips and Health & Fitness have default symbols. Other folders use the folder symbol.

The picker and settings list preview automatic icons using the category parent of the open Project Cards view. With multiple parents, the deepest matching parent wins. With no open view or no match among multiple parents, previews use the vault root. Each card still uses its own view’s settings.

**Auto** uses the nearest explicitly assigned parent color. Without one, Projects defaults to orange, Plans & Trips to blue and other folders to gray. These defaults follow folder names even when you change the symbol. **Auto icon** inherits only the icon. **Reset both** clears both overrides when saved. Blocked cards show a gray category badge in both themes. The assigned color returns when the project becomes active.

### Syncing folder icons

Assignments live in `.obsidian/plugins/project-cards/data.json` under the vault’s configuration folder. Use the same vault and configuration folder on each device and make sure your sync service includes plugin settings. BRAT handles plugin updates separately. When Obsidian reports an external settings change, open cards and the assignment list refresh automatically.

## Automatic covers

Under **Properties → Cover source**, keep **Image property or formula** for existing views, or select an automatic mode. Both automatic modes use a valid local `Image` property first, then try the first resolvable local image embed in note order, then the category cover.

- **Auto · embeds in Projects** checks embeds only inside Projects and its subfolders.
- **Auto · embeds in all folders** checks embeds in every note.

The first folder below the vault root determines the category. For nested categories, set **Category parent folder**. The plugin looks for a PNG matching the folder name, with three aliases. Plans & Trips uses Plans.png, Health & Fitness uses Health.png, and Calendar uses Journal.png. If no cover resolves, the plugin tries obsidian_logo.png. Supply these files in your vault.

The plugin reads cached embeds for visible cards and nearby rows. It does not read Markdown files or fetch remote images.

## Settings

Open the view selector and choose the chevron beside the view. Options are stored on this view in the Base. On a new Base, add the Project Cards layout and select your image property or formula.

- **Properties** maps the cover, status, deadline and priority. Defaults are Image, status, deadline and priority. A cover can be a local filename, vault path, wikilink or embed. No remote requests are made. Choose a date property or an ISO date formula for deadlines. Titles use note filenames. Click a card to open the note, or Command-click to open in another tab.
- **Layout** sets target width, width to height ratio (e.g. 4:3 or 16:9), radius, spacing and priority and deadline visibility. Columns can shrink up to 6% to fit, or further for a single narrow column.
  - **Card height** defaults to 144 px. Automatic follows the interface font size. Fixed heights are 144, 166, 192, 224 and 256 px.
  - **Use Obsidian text font** follows the text font selected in Obsidian’s Appearance settings. Leave it off for Nunito and DM Sans. Both modes request the same weights, including lighter weights on blocked cards. Fonts with limited weights may use the closest available style. Folder icons always use SF Pro.
  - **Text size (%)** scales the title, priority, countdown and date together from 80% to 130%. The default is 85%. Shorter cards can show fewer title lines.
  - **Force square image** is off by default. Turn it on to center a square cover vertically and override the cover ratio. Turning it off restores the saved ratio.
- **Mac tasks** override the card’s appearance while the note has an unchecked task like `- [ ] Export the video #Mac`. The card appears blocked on mobile and active on desktop. The tag must be on the checkbox line and matches regardless of case. Checking off the last such task restores the usual status styling. The saved status, filters and sorting stay unchanged.
- **Status** matches values without case sensitivity. An active value takes precedence when both match. Unrecognized or missing values use the normal appearance. Blocked cards use a gray priority label and a light tint of the configured countdown color. Adjust Blocked stripe opacity to add texture (off by default). Group headings matching either configured value are suppressed.
- **Countdown** uses inclusive cutoffs for urgent and soon (1 and 7 days by default). Overdue dates show the number of days past due. Use six-digit hex colors including the #. Dark mode lightens dark countdown colors to keep badges visible. Active countdowns switch between black and white text for contrast. A local midnight timer and app focus refresh the day count.

## Development

Run `npm ci`, `npm run build` and `npm test` in this folder. Reload the plugin and reopen the Base. A manual installation needs only manifest.json, main.js and styles.css in the project-cards plugin directory.

The build embeds the Latin subsets of Nunito and DM Sans with their licenses in styles.css. Edit src/cards.css to change styles. Folder badges, the Things link and the icon picker use SF Pro private-use glyphs. Devices need a compatible SF Pro installation to display them. The mapping is in src/symbols.ts.

The [Bases developer guide](https://docs.obsidian.md/plugins/guides/bases-view) describes registration, data updates and settings. Native options provide text inputs for colors and aspect ratio. Bases owns queries, sorting, grouping and formula evaluation. The view reads evaluated values and resolves local images via the metadata cache. It never edits notes.

The view controller in src/main.ts keeps visible cards keyed by group and file path. src/layout.ts computes row windows with two rows of overscan. src/model.ts converts entries to presentation data, src/card.ts updates card elements and src/options.ts defines configuration. Alternate card renderers can consume the same Project type.
