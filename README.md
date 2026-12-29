# World atlas

A pocket atlas for iPhone that works offline: relief, countries and time zone maps, statistics, map importing, waypoints and tracks. No build step; the files are served as they are.

After changing any file, update `files.json` (sizes and version) and the version at the top of `sw.js`, or installed copies won't update.

## Sources

Basic map: OpenFreeMap © OpenMapTiles, data from OpenStreetMap (ODbL). Disputed places: Natural Earth outlines, original text written December 2026.

Satellite: EOxCloudless (https://cloudless.eox.at) by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2025 (CC BY-NC-SA 4.0); NASA Blue Marble (public domain). Air photos: Gouvernement du Québec (CC BY 4.0). Topo: OpenTopoMap (CC BY-SA), OpenStreetMap contributors.

Natural Earth (public domain); CIA World Factbook, final edition, via factbook.json (public domain); world-countries (ODbL); timezone-boundary-builder, © OpenStreetMap contributors (ODbL); Bird 2003 plate boundaries, prepared by Hugo Ahlenius (ODC-By); flag-icons (MIT). Typeface: Overpass (OFL). Libraries: MapLibre GL JS, PDF.js, pdf-lib, geotiff.js, proj4js, topojson-client, fflate.
