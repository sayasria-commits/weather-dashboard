# Weather Dashboard

A responsive, client-side weather dashboard built with HTML, CSS, and vanilla JavaScript. Search for a city to view current conditions and a five-day outlook.

## Features

- Search worldwide cities through the Open-Meteo Geocoding API.
- View current temperature, apparent temperature, humidity, wind, precipitation, and conditions.
- Choose from matching city results when a search is ambiguous.
- Browse a five-day forecast with weather codes and high/low temperatures.
- Handle network errors, unsuccessful API responses, malformed data, empty searches, and canceled requests.

Weather data are provided by [Open-Meteo](https://open-meteo.com/) under its published usage terms. No API key is needed for non-commercial use.

## Run locally

The browser must be able to make cross-origin API requests, so use a local HTTP server rather than opening the page directly as a `file://` URL. From this folder, run:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.
