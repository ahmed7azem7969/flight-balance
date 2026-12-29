# ميزان الطيران | Flight Balance

An Arabic-first, installable aircraft Weight & Balance planning PWA. Runs in the browser, saves the profile on the current device, and works offline after the first load.

## Features

- Cessna 172S POH Revision 5 reference profile, with a conspicuous warning that the sample empty weight is not a real aircraft's data.
- Editable empty weight, arm, loading stations, category limits, fuel, MAC/LEMAC and baggage limits.
- Takeoff/landing weight and CG calculations, plotted against Normal or Utility CG envelope.
- CG in inches aft of datum and percent MAC when geometry is present.
- Fuel burn at the fuel arm, load suggestions, custom stations, profile JSON import/export, dark mode and printable load sheet.
- Local-only persistence; no account or server-side storage.

## Important safety note

This is a planning and training aid, not an operational release or substitute for the current aircraft POH/AFM, W&B record, placards, or qualified instruction. The reference manual copies below are dated and say they are not kept current. Replace the sample Basic Empty Weight and arm using the current documents for the actual aircraft. Check applicability by model, serial, equipment, tanks and revisions. Manufacturer and aircraft-specific documents take precedence.

The FAA Handbook lists different Avgas standard weights at different temperatures and says to use actual weights when available. The app's 6.0 lb/US gal setting is the C172S reference convention from the cited POH copy, and is editable.

## Reference sources

- [Cessna Model 172S POH / AFM information manual, Rev 5, 19 July 2004](https://www.flykentucky.com/wp-content/uploads/2023/10/Cessna-172S-POH.pdf), non-current copy. Used for the displayed baseline limits, stations and fuel arm.
- [Cessna Model 172S NAV III, GFC 700 POH/AFM copy](https://calaero.edu/wp-content/uploads/2023/05/Cessna_172SP_NavIII_POH_opt.pdf), version/serial-specific. Used for MAC 58.80 in and LEMAC 25.90 in.
- [FAA Weight and Balance Handbook, FAA-H-8083-1B](https://www.faa.gov/sites/faa.gov/files/2023-09/Weight_Balance_Handbook.pdf), general method and fuel-weight guidance.
- [FAA aviation handbooks index](https://www.faa.gov/regulations_policies/handbooks_manuals/aviation), verify the current handbook and addendum.

## Run locally

Serve this folder over HTTP. On the first visit, the service worker caches the app shell. PWA install prompts are supported in browsers that allow installation.
