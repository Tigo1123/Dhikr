# ذِكر: Phase 2 design plan

Status: approved on 2026-12-30. The layout follows a written description; all icons and illustrations are our own SVGs.

## 1. Technology
- **Stay with plain JavaScript modules, with no framework and no build step.** The app has about 12 screens of mostly fixed content, and its logic is already separate and tested. A framework would add a build, dependencies and download size with little gain.
- One module per screen, loaded when first opened. A new test checks that every file is in the offline list.
- Revisit only if ختمة جماعية grows into accounts and live updates.
- **Render settings: nothing changes.** Publish folder stays `dist`, branch stays `main`, and the build command stays as it is. Routes use `#/...`, so no rewrite rule is needed.
- One approved dependency, for prayer times only: `adhan` 4.4.6 (MIT, no dependencies, about 14 KB, 5 KB compressed). A local copy and its license go into `dist` with Phase 4 group A, when it is first used.

## 2. Colors (contrast calculated; at least 4.5 for text)
- **Dark:** background `#0C1116`, card `#18222C`, control border `#5E7284`, text `#F4F6F8`, secondary text `#A9B6C2`, teal `#2CC5B4`, gold `#E3C27A` with dark text `#1B1608`.
- **Light:** background `#F5F3EC`, card `#FFFFFF`, text `#14202B`, secondary text `#52616E`, teal `#0B6E69`, gold text `#7A5A12`.
- **Header:** `#0B6E69` (top) to `#1D4E89` (bottom). المزيد uses the reverse.
- **Cards:** morning `#F6C453` to `#F09A3E` with text `#2A1B00`; evening `#3B3F92` to `#232659`; أسبوعك `#1D2B5E` to `#5B3A8E`. White text on the last two.
- Default follows the phone's theme; الإعدادات offers dark, light or automatic.

## 3. Type and spacing
- **Fonts, stored in the app for offline use:** Noto Naskh Arabic for the interface, Amiri for adhkar, Amiri Quran for Quran text. All three are under the SIL Open Font License 1.1. Amiri Quran is added with the Quran reader.
- Before choosing, I will render every item and every ayah and look for missing glyphs or clipped diacritics.
- **Sizes:** 14, 16, 18, 22 and 28 px for the interface; adhkar 26 px with line height 2.
- **Text size setting:** ٪١٠٠, ٪١٢٥, ٪١٥٠ and ٪١٧٥, on top of the phone's own setting.
- **Spacing:** 4, 8, 12, 16, 24, 32. Corners: card 24, header 32, buttons fully round. Touch areas at least 48 px.

## 4. Components
- Gradient header, round icon button, gold pill button, card, half card, progress bar, progress ring, list row, section title, bottom counter, item details, bottom sheet, update notice, empty and error states.
- Real buttons and links, visible focus, text beside every color signal, Arabic labels for screen readers, no motion when the phone asks for less.

## 5. Navigation
- الرئيسية → category list → dhikr reader. الرئيسية → المزيد → everything else. No bottom tab bar, as in your description.
- The phone's back button always works, and each screen returns to its old scroll position.
- The reader keeps today's fixed counter. References, gradings and the review label move into a "تفاصيل" sheet, with a small visible mark when a grading is weak.
- **Phase 3 will show only what works:** header with settings, morning and evening cards with real progress, المزيد with all categories, theme and text size. Every other card in your description stays hidden until its Phase 4 group is built.

## 6. Data
- `dist/api/adhkar.json` keeps its format. New separate files: `quran/` (one file per surah plus an index), `cities.json`, `names.json`, `hadith.json`, `guides/`.
- Every content file carries `source`, `license`, `version` and a review status. Unreviewed content cannot be shown, and a test enforces that.
- Settings and today's progress stay in localStorage. History, bookmarks, saved items and achievements go in IndexedDB on the device, with export and import to a file. Existing progress is carried over.

## 7. Phase 4 features
Working time is mine, based on Phase 1. It excludes your review and any wait for permission. Small is about 10 minutes, medium 20 to 30, large 45 to 60.

**A. Prayer**
- **مواقيت الصلاة:** `adhan`, calculated on the phone. Medium. Works offline. Choice of method, Asr method and minutes per prayer.
- **City search:** GeoNames `cities15000` (CC BY 4.0, credit needed). It has 34,322 cities, including Kigali, Khartoum and Cairo; 12,391 have Arabic-script names, so some will show in Latin letters. Medium. Works offline.
- **اتجاه القبلة:** `adhan` gives the angle. Medium. Works offline. Without a compass: the degree from north on a still dial. Needs real-phone testing.
- **الإشعارات:** a closed PWA cannot be relied on to wake itself at prayer time. The Chrome feature for that finished its trial and its status page does not show it as launched. Options:
  - **1. Alerts only while the app is open.** Free, no server. Small. Recommended first.
  - **2. Web push.** Works when closed on Android, and on iPhone only with iOS 16.4 or later and the app on the home screen. Needs internet, a server and a stored rough location or schedule. Medium to large. Render lists $7 a month for its smallest paid service plus $6 for its smallest paid database; free services sleep after 15 minutes. Delivery can be late.
  - **3. Native wrapper** (such as Capacitor). The most reliable, with real local alarms. Large, plus store accounts and fees.

**B. Quran and audio**
- **القرآن:** Tanzil Uthmani text (CC BY 3.0). Rules: no change to the text, name the source, link to tanzil.net. About 280 KB compressed. Large. Works offline. Includes search, bookmarks and last position.
- **اقرأها لي: blocked on a license.** The MIT adhkar projects I checked take their recordings from hisnmuslim.com, and I found no license there. Choose: ask for written permission, or record a reader who agrees. Until then the row stays hidden. Medium once we have files.
- **المحفوظات:** on the device. Small. Works offline.

**C. Daily habits** (all on the device, offline, no server)
- **المهام اليومية:** medium. You choose the default tasks.
- **متابعة العبادة:** medium. **أسبوعك:** small. **الإنجازات:** small, about consistency, with no claims about reward.

**D. Knowledge**
- **أسماء الله الحسنى:** the hadith listing the names (الترمذي ٣٥٠٧) is graded weak by al-Albani and Zubair Ali Zai. Needs a scholar-approved list. Small after that.
- **حديث اليوم:** a fixed list from al-Bukhari and Muslim in hadith-api (Unlicense), with number and book. Medium. Works offline. You or a scholar approve the list.
- **دليل العمرة and دليل الحج:** I found no reuse license for the Ministry of Hajj guides. Al-Azhar's guide is reported to allow unaltered printing; I have not read its terms, and app use needs confirming. Medium after permission.

**E. Needs outside services**
- **Quran voice search:** the browser's speech recognition. Medium. On phones it generally needs internet and sends audio to the browser maker, so we explain that first. Not available in Firefox for Android. Accuracy for recitation is unknown until tested. Typed search always remains.
- **ختمة جماعية:** needs a server and database. Large. From about $13 a month on Render at the prices above. I will send a separate plan and cost first.

## 8. Risks
- iPhone behavior, compass, installed mode and screen readers need a real phone; I can only test in a desktop browser at phone size.
- Religious content still needs a knowledgeable reviewer. I checked wording, not diacritics.

## 9. Decisions made
- **Data:** keep our data; do not replace it with Seen-Arabic.
- **Technology:** plain modules, and the `adhan` library as a local copy with its license, so it works offline.
- **Notifications:** option 1 only, and only while it needs no server and no paid service. The app must say clearly when notifications will not arrive.
- **Audio:** no recordings until there is written permission. The "اقرأها لي" row stays hidden.
- **Reviewer:** not chosen yet. The names, the daily hadith and the guides stay hidden until their review is confirmed.
- **Look:** colors, fonts and home order as above. Text contrast is at least 4.5:1, including on gradient cards. Fonts are free to use and stored locally.

## 10. Design upgrade
- **Living sky:** the home header follows the chosen city's prayer times (`dist/sky.js`). The sun moves from sunrise to sunset. At night the moon only marks time from sunset to sunrise; it does not show the real moon. White text is at least 5.6:1 on every end color.
- **All categories:** 11 groups (`dist/groups.js`) and a search that ignores diacritics and also looks inside the text.
- **Reader:** one position number, one mark per dhikr, a counter that fills up, swipe between adhkar, and a ⋯ menu for random and reset.
- **PWA:** new icon, maskable icon, app shortcuts, store screenshots and install help for iPhone. `dist/screenshots/` is only for the install window, so it is not stored offline.
