(() => {
  const geocodingEndpoint =
    "https://geocoding-api.open-meteo.com/v1/search";
  const forecastEndpoint = "https://api.open-meteo.com/v1/forecast";
  const searchForm = document.querySelector("#search-form");
  const cityInput = document.querySelector("#city-search");
  const searchButton = document.querySelector("#search-button");
  const searchStatus = document.querySelector("#search-status");
  const errorMessage = document.querySelector("#error-message");
  const locationOptions = document.querySelector("#location-options");
  const weatherPanel = document.querySelector("#weather-panel");
  const weatherPlaceholder = document.querySelector("#weather-placeholder");
  const locationName = document.querySelector("#location-name");
  const localTime = document.querySelector("#local-time");
  const currentIcon = document.querySelector("#current-icon");
  const temperature = document.querySelector("#temperature");
  const conditionName = document.querySelector("#condition-name");
  const feelsLike = document.querySelector("#feels-like");
  const currentCaption = document.querySelector("#current-caption");
  const humidity = document.querySelector("#humidity");
  const wind = document.querySelector("#wind");
  const windDirection = document.querySelector("#wind-direction");
  const precipitation = document.querySelector("#precipitation");
  const forecastGrid = document.querySelector("#forecast-grid");

  let activeRequest = null;

  const weatherTypes = [
    { codes: [0], label: "Clear sky", icon: "☀️" },
    { codes: [1], label: "Mainly clear", icon: "🌤️" },
    { codes: [2], label: "Partly cloudy", icon: "⛅" },
    { codes: [3], label: "Overcast", icon: "☁️" },
    { codes: [45, 48], label: "Foggy", icon: "🌫️" },
    { codes: [51, 53, 55], label: "Drizzle", icon: "🌦️" },
    { codes: [56, 57], label: "Freezing drizzle", icon: "🌧️" },
    { codes: [61, 63, 65], label: "Rain", icon: "🌧️" },
    { codes: [66, 67], label: "Freezing rain", icon: "🌧️" },
    { codes: [71, 73, 75, 77], label: "Snow", icon: "🌨️" },
    { codes: [80, 81, 82], label: "Rain showers", icon: "🌦️" },
    { codes: [85, 86], label: "Snow showers", icon: "🌨️" },
    { codes: [95], label: "Thunderstorm", icon: "⛈️" },
    { codes: [96, 99], label: "Thunderstorm with hail", icon: "⛈️" }
  ];

  function setError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    searchStatus.textContent = "";
  }

  function clearMessages() {
    errorMessage.textContent = "";
    errorMessage.hidden = true;
    searchStatus.textContent = "";
  }

  function setLoading(isLoading, message = "") {
    searchButton.disabled = isLoading;
    searchButton.textContent = isLoading ? "Loading…" : "Search";
    searchForm.setAttribute("aria-busy", String(isLoading));
    searchStatus.textContent = message;
  }

  function beginRequest() {
    if (activeRequest) {
      activeRequest.abort();
    }
    activeRequest = new AbortController();
    return activeRequest;
  }

  async function fetchJson(url, signal) {
    let response;
    try {
      response = await fetch(url, {
        signal,
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      if (error.name === "AbortError") {
        throw error;
      }
      throw new Error(
        "Could not connect to the weather service. Check your internet connection and try again."
      );
    }

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          "The weather service is receiving too many requests. Please wait a moment and try again."
        );
      }
      throw new Error(
        `The weather service returned an error (${response.status}). Please try again.`
      );
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("The weather service returned an unreadable response.");
    }

    if (data.error) {
      throw new Error(
        typeof data.reason === "string"
          ? data.reason
          : "The weather service could not process this location."
      );
    }
    return data;
  }

  function locationLabel(location) {
    return [location.name, location.admin1, location.country]
      .filter((part, index, parts) => part && parts.indexOf(part) === index)
      .join(", ");
  }

  function showLocationOptions(locations) {
    const heading = document.createElement("p");
    heading.className = "visually-hidden";
    heading.textContent = "More than one location matched. Choose one.";
    locationOptions.replaceChildren(heading);

    for (const location of locations) {
      const button = document.createElement("button");
      button.className = "location-option";
      button.type = "button";
      button.dataset.latitude = String(location.latitude);
      button.dataset.longitude = String(location.longitude);
      button.dataset.name = location.name;
      button.dataset.admin1 = location.admin1 || "";
      button.dataset.country = location.country || "";

      const city = document.createElement("span");
      city.textContent = location.name;
      const details = document.createElement("span");
      details.textContent = [location.admin1, location.country]
        .filter((part, index, parts) => part && parts.indexOf(part) === index)
        .join(", ");
      button.append(city, details);
      locationOptions.append(button);
    }

    locationOptions.hidden = false;
    searchStatus.textContent = "Choose the matching city from the results.";
  }

  function describeWeather(code) {
    return (
      weatherTypes.find((weather) => weather.codes.includes(code)) || {
        label: "Conditions unavailable",
        icon: "🌡️"
      }
    );
  }

  function formatLocalTime(value, timezone, utcOffsetSeconds) {
    const offsetMinutes = Number.isFinite(utcOffsetSeconds)
      ? Math.trunc(utcOffsetSeconds / 60)
      : 0;
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absoluteOffset = Math.abs(offsetMinutes);
    const offsetHours = String(Math.floor(absoluteOffset / 60)).padStart(2, "0");
    const offsetRemainder = String(absoluteOffset % 60).padStart(2, "0");
    const valueWithOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
      ? value
      : `${value}${sign}${offsetHours}:${offsetRemainder}`;
    const date = new Date(valueWithOffset);
    if (Number.isNaN(date.getTime())) {
      return "Local observation time unavailable";
    }

    try {
      return new Intl.DateTimeFormat("en", {
        weekday: "long",
        hour: "numeric",
        minute: "2-digit",
        timeZone: timezone
      }).format(date);
    } catch {
      return "Local observation time unavailable";
    }
  }

  function formatDay(value, index) {
    if (index === 0) {
      return "Today";
    }

    const [year, month, day] = value.split("-").map(Number);
    const dayIndex = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dayIndex];
  }

  function validWeatherResponse(data) {
    return (
      data &&
      data.current &&
      data.current_units &&
      data.daily &&
      Array.isArray(data.daily.time) &&
      Array.isArray(data.daily.weather_code) &&
      Array.isArray(data.daily.temperature_2m_max) &&
      Array.isArray(data.daily.temperature_2m_min) &&
      Number.isFinite(data.current.temperature_2m) &&
      Number.isFinite(data.current.apparent_temperature) &&
      Number.isFinite(data.current.relative_humidity_2m) &&
      Number.isFinite(data.current.wind_speed_10m) &&
      Number.isFinite(data.current.wind_direction_10m) &&
      Number.isFinite(data.current.precipitation) &&
      Number.isFinite(data.current.weather_code) &&
      data.daily.time.length >= 5 &&
      data.daily.weather_code.length >= 5 &&
      data.daily.temperature_2m_max.length >= 5 &&
      data.daily.temperature_2m_min.length >= 5 &&
      data.daily.time.slice(0, 5).every((day) => typeof day === "string") &&
      data.daily.weather_code
        .slice(0, 5)
        .every((code) => Number.isFinite(code)) &&
      data.daily.temperature_2m_max
        .slice(0, 5)
        .every((value) => Number.isFinite(value)) &&
      data.daily.temperature_2m_min
        .slice(0, 5)
        .every((value) => Number.isFinite(value))
    );
  }

  function createForecastCard(day, index, data) {
    const card = document.createElement("article");
    card.className = "forecast-day";
    const description = describeWeather(data.daily.weather_code[index]);

    const dayName = document.createElement("h3");
    dayName.className = "forecast-day-name";
    dayName.textContent = formatDay(day, index);

    const icon = document.createElement("span");
    icon.className = "forecast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = description.icon;

    const condition = document.createElement("p");
    condition.className = "forecast-description";
    condition.textContent = description.label;

    const temperatures = document.createElement("p");
    temperatures.className = "forecast-temperatures";
    const high = document.createElement("span");
    high.textContent = `${Math.round(
      data.daily.temperature_2m_max[index]
    )}°`;
    const low = document.createElement("span");
    low.className = "forecast-low";
    low.textContent = `${Math.round(data.daily.temperature_2m_min[index])}°`;
    temperatures.append(high, low);

    card.append(dayName, icon, condition, temperatures);
    return card;
  }

  function renderWeather(location, data) {
    if (!validWeatherResponse(data)) {
      throw new Error(
        "Weather data for this location was incomplete. Please search again."
      );
    }

    const current = data.current;
    const condition = describeWeather(current.weather_code);
    const tempUnit = data.current_units.temperature_2m || "°C";
    const windUnit = data.current_units.wind_speed_10m || "km/h";
    const humidityUnit = data.current_units.relative_humidity_2m || "%";
    const rainUnit = data.current_units.precipitation || "mm";
    const place = locationLabel(location);

    locationName.textContent = place;
    localTime.textContent = `${formatLocalTime(
      current.time,
      data.timezone,
      data.utc_offset_seconds
    )} local time`;
    currentIcon.textContent = condition.icon;
    temperature.textContent = `${Math.round(
      current.temperature_2m
    )}${tempUnit}`;
    conditionName.textContent = condition.label;
    feelsLike.textContent = `Feels like ${Math.round(
      current.apparent_temperature
    )}${data.current_units.apparent_temperature || tempUnit}`;
    currentCaption.textContent = `Current model data · ${current.time.replace(
      "T",
      " "
    )}`;
    humidity.textContent = `${current.relative_humidity_2m}${humidityUnit}`;
    wind.textContent = `${Math.round(current.wind_speed_10m)} ${windUnit}`;
    windDirection.textContent = `Direction ${Math.round(
      current.wind_direction_10m
    )}°`;
    precipitation.textContent = `${current.precipitation}${rainUnit}`;
    forecastGrid.replaceChildren(
      ...data.daily.time
        .slice(0, 5)
        .map((day, index) => createForecastCard(day, index, data))
    );

    weatherPanel.hidden = false;
    weatherPlaceholder.hidden = true;
    weatherPanel.setAttribute(
      "aria-label",
      `Current weather for ${place}`
    );
    searchStatus.textContent = `Weather loaded for ${place}.`;
  }

  async function fetchWeather(location, controller) {
    const url = new URL(forecastEndpoint);
    url.searchParams.set("latitude", String(location.latitude));
    url.searchParams.set("longitude", String(location.longitude));
    url.searchParams.set(
      "current",
      [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "is_day",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m"
      ].join(",")
    );
    url.searchParams.set(
      "daily",
      "weather_code,temperature_2m_max,temperature_2m_min"
    );
    url.searchParams.set("forecast_days", "5");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("wind_speed_unit", "kmh");

    const data = await fetchJson(url, controller.signal);
    if (activeRequest !== controller) {
      return;
    }
    renderWeather(location, data);
  }

  async function searchCity(query) {
    const controller = beginRequest();
    clearMessages();
    locationOptions.hidden = true;
    locationOptions.replaceChildren();
    setLoading(true, `Searching for ${query.trim()}…`);

    const url = new URL(geocodingEndpoint);
    url.searchParams.set("name", query.trim());
    url.searchParams.set("count", "5");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    try {
      const data = await fetchJson(url, controller.signal);
      if (activeRequest !== controller) {
        return;
      }

      const locations = Array.isArray(data.results)
        ? data.results.filter(
            (location) =>
              Number.isFinite(location.latitude) &&
              Number.isFinite(location.longitude) &&
              typeof location.name === "string"
          )
        : [];

      if (locations.length === 0) {
        throw new Error(
          `No matching city was found for “${query.trim()}”. Check the spelling and try again.`
        );
      }

      if (locations.length > 1) {
        setLoading(false);
        showLocationOptions(locations);
        return;
      }

      await fetchWeather(locations[0], controller);
    } catch (error) {
      if (error.name !== "AbortError" && activeRequest === controller) {
        setError(error.message);
      }
    } finally {
      if (activeRequest === controller) {
        setLoading(false);
        activeRequest = null;
      }
    }
  }

  async function loadSelectedLocation(location) {
    const controller = beginRequest();
    clearMessages();
    locationOptions.hidden = true;
    setLoading(true, `Loading weather for ${location.name}…`);
    try {
      await fetchWeather(location, controller);
    } catch (error) {
      if (error.name !== "AbortError" && activeRequest === controller) {
        setError(error.message);
      }
    } finally {
      if (activeRequest === controller) {
        setLoading(false);
        activeRequest = null;
      }
    }
  }

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = cityInput.value.trim();
    if (query.length < 2) {
      cityInput.setCustomValidity("Enter at least two characters to search.");
      cityInput.reportValidity();
      cityInput.setCustomValidity("");
      return;
    }
    searchCity(query);
  });

  locationOptions.addEventListener("click", (event) => {
    const button = event.target.closest(".location-option");
    if (!button || !locationOptions.contains(button)) {
      return;
    }

    loadSelectedLocation({
      name: button.dataset.name,
      admin1: button.dataset.admin1,
      country: button.dataset.country,
      latitude: Number(button.dataset.latitude),
      longitude: Number(button.dataset.longitude)
    });
  });

  if (navigator.onLine === false) {
    setError(
      "You appear to be offline. Connect to the internet to load current weather."
    );
  } else {
    searchCity("Chennai");
  }
})();
