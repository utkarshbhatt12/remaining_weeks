# Remaining Weeks

A Chrome extension that shows the remaining weeks in your life.

<img width="1510" height="821" alt="Screenshot 2025-08-11 at 10 15 41 AM" src="https://github.com/user-attachments/assets/001a07e6-0607-4c3b-aac7-7925adb6136c" />

## Download

[Chrome Web Store: Remaining Weeks](https://chromewebstore.google.com/detail/remaining-weeks/ljjanpoinjfiachpkjmlgccpildgnhhn)

## Category

Workflow & Planning

## Build zip

```bash
npm run build

cd dist

zip -r dist.zip *
```

## Features

- **Life in Weeks grid** with calendar-accurate year cards, Today jump, year selector, and Weeks / Months / Years views
- **Week tooltips & keyboard navigation**: hover or focus any week to see its dates, age, and relative time; use arrow keys, Home, and End to move around the grid
- **Life stats**: age, percentage lived progress bar, weeks lived/remaining, and next-birthday countdown
- **Milestones**: add, edit, and delete life events with dates, descriptions, and colors; marked on the grid
- **Pinned sites**: Chrome top sites plus custom sites, with drag-and-drop or button reordering, duplicate prevention, site cap, and filter
- **Settings**: export/import JSON backup, reset all data, and a live life-expectancy what-if preview
- **Themes**: 11 themes including High Contrast, custom accent color, and auto day/night schedule
- **Accessibility**: modal focus traps, skip link, keyboard shortcuts (`S` settings, `E` edit sites), and reduced-motion-aware scrolling
- **Data stays local**: everything is stored in `chrome.storage.local`; no network requests

## TODO: Future Enhancements

### Visualisation Improvements

1. **Alternative Visualisation Modes** - Add options to view life in months, days, or years alongside the current week's view
2. **Milestone Markers** - Allow users to add and visualise important life events/milestones on the timeline
3. **Colour Customisation** - Let users choose different colour schemes for past/future weeks
4. **Hover Details** - ~~Show specific dates when hovering over individual week boxes~~
5. **Animation Option** - Add subtle animations when the grid loads to emphasise the passage of time

### Personalisation Features

6. **Goals & Achievements** - Let users set and track life goals with specific timeframes
7. **Custom Categories** - Allow users to categorise weeks (work, education, travel, etc.) with different colours
8. **Quotes or Affirmations** - Display motivational quotes that change daily
9. **Multiple Profiles** - Support for multiple users on the same browser
10. **Export/Import Settings** - Allow users to backup and restore their configuration

### User Experience Enhancements

11. **Keyboard Shortcuts** - Add keyboard navigation for common actions
12. **Drag-and-Drop Site Reordering** - Allow users to reorder their pinned sites
13. **Site Categories/Folders** - Group pinned sites into categories
14. **Search Functionality** - Add a search bar for quickly finding and accessing sites
15. **Tutorial/Onboarding** - Add a brief tutorial for first-time users


### Technical Improvements

16. **Offline Support** - Ensure the extension works properly without an internet connection
17. **Performance Optimisation** - Improve rendering for users with very long life expectancies
18. **Browser Sync** - Sync settings across different devices using the same browser account
19. **Data Export** - Allow exporting life data as CSV/JSON for external use
20. **Backup Reminders** - Remind users to back up their settings periodically

### Advanced Features

21. **Statistics Dashboard** - Show additional statistics about time spent/remaining
22. **Integration with Calendar** - Show upcoming events from Google Calendar
23. **Weather Integration** - Display current weather based on user location
24. **Time-Based Greetings** - Change greetings based on time of day
25. **Customizable Layout** - Allow users to rearrange the main components (grid, sites, etc.)
26. **Focus Mode** - Add a distraction-free mode that hides certain elements
27. **Theme Scheduling** - Automatically switch between light/dark themes based on time of day
28. **Reminder System** - Set and display periodic life reminders or intentions

### Accessibility Improvements

29. **Screen Reader Support** - Enhance accessibility for users with screen readers
30. **High Contrast Mode** - Add a high contrast visual option
31. **Keyboard Navigation** - Improve keyboard-only navigation throughout the extension
32. **Font Size Controls** - Allow users to adjust text size independently of browser settings
