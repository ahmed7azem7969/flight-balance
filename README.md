# ميزان الطيران | Flight Balance

An Arabic-first, installable aircraft weight-and-balance planning PWA. It saves profiles locally and works offline after the first load, including the bundled world airport map.

## Aircraft data policy

The library includes one populated, source-named reference: Cessna 172S using an old POH Rev 5 copy, plus separately identified geometry from a serial-specific NAV III manual copy. This profile is only an example, not a current or aircraft-specific weight-and-balance record. It is not a default for another model, serial, equipment list, or variant.

The selector also offers broad civil and military aircraft categories for convenience. Selecting any aircraft other than the C172S clears its profile and stops calculations until the user enters the actual aircraft's empty weight and arm, station names/arms and load weights, fuel arm/density/capacity, maximum weights, and forward/aft CG envelope from that aircraft's current POH/AFM/WBM. Utility-category calculations also require the utility limits. No airliner, freighter, fighter, or other unsupported type receives invented reference numbers. Entered values are saved only on the current device and can be exported as JSON.

## Airport map and ambient context

The bundled world map includes 10,460 merged airport records: 8,399 civil, 1,666 military, and 395 dual. 2,061 records carry a source military/dual tag. All records have a country name, country code, and coordinates; 9,545 have at least one airport code and 9,724 have an elevation value. The simplified Natural Earth outline contains 177 country features. Civil coverage is based on source-classified airport categories and OurAirports scheduled-service records, not a complete worldwide aerodrome register.

Sources: [OurAirports data](https://ourairports.com/data/) (downloaded 2026-12-29, public domain); [OpenStreetMap aerodromes via Overture Maps, 2026-11-18.0](https://data.source.coop/portolan-mirrors/global-airports-catalog/openstreetmap/osm-aerodromes/README.md) (© OpenStreetMap contributors, ODbL 1.0); and [Natural Earth Admin 0](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/) (public domain). Source/caveat links are shown in the app. Airport classification is inherited from the source and does not confirm access, landing permission, current status, or runway availability. Airport data are not navigational charts and may be stale or wrong.

Airport selection and the manually entered temperature display only a separate, rough density-altitude context estimate (field elevation plus a standard-atmosphere lapse-rate and rule-of-thumb temperature correction). No live weather is fetched. Airport elevation and temperature never affect the weight, moment, or CG calculation. The DA estimate is not performance planning or a substitute for an approved chart.

## Safety

This is a planning and educational aid, not an operational release or substitute for the current aircraft POH/AFM, W&B record, placards, or qualified instruction. Verify every aircraft-specific value against the aircraft's current records. Manufacturer and aircraft-specific documents take precedence.

## Reference sources for the C172S example

- [Cessna Model 172S POH / AFM information manual, Rev 5, 19 July 2004](https://www.flykentucky.com/wp-content/uploads/2023/10/Cessna-172S-POH.pdf), non-current copy. Baseline limits, stations, and fuel arm.
- [Cessna Model 172S NAV III, GFC 700 POH/AFM copy](https://calaero.edu/wp-content/uploads/2023/05/Cessna_172SP_NavIII_POH_opt.pdf), version/serial-specific. MAC 58.80 in and LEMAC 25.90 in.
- [FAA Weight and Balance Handbook, FAA-H-8083-1B](https://www.faa.gov/sites/faa.gov/files/2023-09/Weight_Balance_Handbook.pdf), general method and fuel-weight guidance.

## Run locally

Serve the folder over HTTP. The first visit caches the app shell and local map data. PWA install prompts are supported in compatible browsers.

Airport database attribution and ODbL terms are in [`data/README.md`](data/README.md). The application source-code license is not granted by publication of the repository.
