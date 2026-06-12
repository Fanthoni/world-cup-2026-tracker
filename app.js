const SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard?limit=200&dates=20260611-20260719";

const VANCOUVER_TIMEZONE = "America/Vancouver";

const TRACKED_TEAMS = [
  {
    key: "canada",
    displayName: "Canada",
    apiNames: ["Canada"],
    flag: "🇨🇦",
  },
  {
    key: "france",
    displayName: "France",
    apiNames: ["France"],
    flag: "🇫🇷",
  },
  {
    key: "brazil",
    displayName: "Brazil",
    apiNames: ["Brazil"],
    flag: "🇧🇷",
  },
  {
    key: "south-korea",
    displayName: "South Korea",
    apiNames: ["South Korea", "Korea Republic"],
    flag: "🇰🇷",
  },
];

const COUNTRY_FLAGS = {
  "Bosnia-Herzegovina": "🇧🇦",
  Brazil: "🇧🇷",
  Canada: "🇨🇦",
  Czechia: "🇨🇿",
  France: "🇫🇷",
  Haiti: "🇭🇹",
  Iraq: "🇮🇶",
  Mexico: "🇲🇽",
  Morocco: "🇲🇦",
  Norway: "🇳🇴",
  Qatar: "🇶🇦",
  Scotland: "🏴",
  Senegal: "🇸🇳",
  "South Africa": "🇿🇦",
  "South Korea": "🇰🇷",
  Switzerland: "🇨🇭",
};

const teamGrid = document.querySelector("#team-grid");
const refreshButton = document.querySelector("#refresh-button");
const lastUpdated = document.querySelector("#last-updated");
const cardTemplate = document.querySelector("#team-card-template");

refreshButton.addEventListener("click", () => {
  loadScoreboard();
});

loadScoreboard();

async function loadScoreboard() {
  lastUpdated.textContent = "Refreshing live scoreboard...";
  refreshButton.disabled = true;

  try {
    const response = await fetch(SCOREBOARD_URL);

    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    const payload = await response.json();
    renderTeams(payload.events ?? []);
    lastUpdated.textContent = `Last updated ${formatUpdatedTime(new Date())}`;
  } catch (error) {
    renderError(error);
    lastUpdated.textContent = "Could not load the live scoreboard feed.";
  } finally {
    refreshButton.disabled = false;
  }
}

function renderTeams(events) {
  teamGrid.replaceChildren();

  for (const trackedTeam of TRACKED_TEAMS) {
    const teamEvents = events
      .filter((event) => eventHasTrackedTeam(event, trackedTeam.apiNames))
      .sort((left, right) => new Date(left.date) - new Date(right.date));

    const currentOrLatest = getCurrentOrLatestMatch(teamEvents);
    const nextMatch = getNextMatch(teamEvents);

    const card = buildCard(trackedTeam, currentOrLatest, nextMatch);
    teamGrid.append(card);
  }
}

function buildCard(trackedTeam, currentOrLatest, nextMatch) {
  const fragment = cardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".team-card");
  const team = getTrackedTeamEntry(currentOrLatest, trackedTeam.apiNames, trackedTeam.displayName);
  const liveState = currentOrLatest ? getMatchState(currentOrLatest) : "idle";

  fragment.querySelector(".team-label").textContent = "Tracked team";
  fragment.querySelector(".team-name").textContent = trackedTeam.displayName;

  const flag = fragment.querySelector(".team-flag");
  flag.textContent = trackedTeam.flag;
  flag.setAttribute("aria-label", `${trackedTeam.displayName} flag`);

  const statusPill = fragment.querySelector(".status-pill");
  const statusInfo = getStatusCopy(liveState, nextMatch);
  statusPill.textContent = statusInfo.label;
  statusPill.classList.add(statusInfo.className);

  const groupLabel = fragment.querySelector(".group-label");
  groupLabel.textContent = currentOrLatest
    ? currentOrLatest.competitions?.[0]?.type?.text ?? currentOrLatest.season?.slug?.replaceAll("-", " ") ?? "World Cup"
    : "No match found";

  const matchName = fragment.querySelector(".match-name");
  const scoreline = fragment.querySelector(".scoreline");
  const matchDetail = fragment.querySelector(".match-detail");

  if (currentOrLatest) {
    renderMatchup(matchName, currentOrLatest);
    scoreline.textContent = formatScoreline(currentOrLatest, trackedTeam.apiNames);
    matchDetail.textContent = formatCurrentMatchDetail(currentOrLatest);
  } else {
    matchName.textContent = "No current match data";
    scoreline.textContent = "Waiting for fixtures";
    matchDetail.textContent = "The live feed has not returned a World Cup match for this team yet.";
  }

  const nextName = fragment.querySelector(".next-name");
  const nextKickoff = fragment.querySelector(".next-kickoff");
  const nextVenue = fragment.querySelector(".next-venue");

  if (nextMatch) {
    renderMatchup(nextName, nextMatch);
    nextKickoff.textContent = formatKickoff(nextMatch.date);
    nextVenue.textContent = formatVenue(nextMatch);
  } else {
    nextName.textContent = "No next match scheduled yet";
    nextKickoff.textContent = "This usually means the knockout slot has not been assigned.";
    nextVenue.textContent = "";
  }

  return card;
}

function renderError(error) {
  teamGrid.replaceChildren();
  const container = document.createElement("article");
  container.className = "empty-state";
  container.innerHTML = `
    <h2>Live data unavailable</h2>
    <p>${escapeHtml(error.message)}</p>
    <p>Run this page from a local server and refresh again. The app depends on ESPN's public World Cup JSON feed.</p>
  `;
  teamGrid.append(container);
}

function eventHasTrackedTeam(event, apiNames) {
  const competitors = event.competitions?.[0]?.competitors ?? [];
  return competitors.some((competitor) => apiNames.includes(competitor.team.displayName));
}

function getCurrentOrLatestMatch(events) {
  const liveMatch = events.find((event) => getMatchState(event) === "live");
  if (liveMatch) {
    return liveMatch;
  }

  const now = Date.now();
  const completedOrStarted = events.filter((event) => new Date(event.date).getTime() <= now);

  if (completedOrStarted.length > 0) {
    return completedOrStarted.at(-1);
  }

  return events[0] ?? null;
}

function getNextMatch(events) {
  const now = Date.now();
  return (
    events.find((event) => new Date(event.date).getTime() > now) ??
    null
  );
}

function getMatchState(event) {
  const statusType = event.competitions?.[0]?.status?.type;
  if (!statusType) {
    return "idle";
  }

  if (statusType.state === "in") {
    return "live";
  }

  if (statusType.state === "post") {
    return "done";
  }

  if (statusType.state === "pre") {
    return "next";
  }

  return "idle";
}

function formatMatchName(event) {
  const competitors = event.competitions?.[0]?.competitors ?? [];
  if (competitors.length !== 2) {
    return event.name ?? "Match";
  }

  return `${competitors[0].team.displayName} vs ${competitors[1].team.displayName}`;
}

function renderMatchup(container, event) {
  const competitors = event.competitions?.[0]?.competitors ?? [];
  container.replaceChildren();

  if (competitors.length !== 2) {
    container.textContent = event.name ?? "Match";
    return;
  }

  container.append(
    buildMatchupTeam(competitors[0].team.displayName),
    buildSeparator(),
    buildMatchupTeam(competitors[1].team.displayName),
  );
}

function buildMatchupTeam(teamName) {
  const span = document.createElement("span");
  span.className = "matchup-team";

  const flag = document.createElement("span");
  flag.className = "matchup-flag";
  flag.textContent = getCountryFlag(teamName);
  flag.setAttribute("aria-hidden", "true");

  const label = document.createElement("span");
  label.textContent = teamName;

  span.append(flag, label);
  return span;
}

function buildSeparator() {
  const span = document.createElement("span");
  span.className = "matchup-separator";
  span.textContent = "vs";
  return span;
}

function formatScoreline(event, apiNames) {
  const competitors = event.competitions?.[0]?.competitors ?? [];
  if (competitors.length !== 2) {
    return "Score unavailable";
  }

  const status = getMatchState(event);
  const left = competitors[0];
  const right = competitors[1];
  const trackedCompetitor = competitors.find((competitor) =>
    apiNames.includes(competitor.team.displayName),
  );

  if (status === "next") {
    const opponent = competitors.find((competitor) => competitor !== trackedCompetitor);
    return `${trackedCompetitor?.team.displayName ?? left.team.displayName} vs ${opponent?.team.displayName ?? right.team.displayName}`;
  }

  return `${left.team.abbreviation} ${left.score} - ${right.score} ${right.team.abbreviation}`;
}

function formatCurrentMatchDetail(event) {
  const competition = event.competitions?.[0];
  const status = competition?.status?.type;
  const venue = formatVenue(event);
  const kickoff = formatKickoff(event.date);

  if (!status) {
    return kickoff;
  }

  if (status.state === "in") {
    return `Live now • ${competition.status.displayClock} • ${venue}`;
  }

  if (status.state === "post") {
    return `${status.detail} • ${kickoff} • ${venue}`;
  }

  return `${status.description} • ${kickoff} • ${venue}`;
}

function formatKickoff(dateString) {
  return new Intl.DateTimeFormat("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: VANCOUVER_TIMEZONE,
    timeZoneName: "short",
  }).format(new Date(dateString));
}

function formatUpdatedTime(date) {
  return new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZone: VANCOUVER_TIMEZONE,
    timeZoneName: "short",
  }).format(date);
}

function formatVenue(event) {
  const venue = event.competitions?.[0]?.venue;
  if (!venue) {
    return "Venue TBD";
  }

  const city = venue.address?.city;
  const country = venue.address?.country;
  const location = [city, country].filter(Boolean).join(", ");

  if (!location) {
    return venue.fullName ?? "Venue TBD";
  }

  return `${venue.fullName} • ${location}`;
}

function getStatusCopy(currentState, nextMatch) {
  if (currentState === "live") {
    return { label: "Live now", className: "live" };
  }

  if (currentState === "done") {
    return { label: "Latest result", className: "done" };
  }

  if (nextMatch) {
    return { label: "Up next", className: "next" };
  }

  return { label: "Waiting", className: "next" };
}

function getTrackedTeamEntry(event, apiNames, fallbackName) {
  const competitors = event?.competitions?.[0]?.competitors ?? [];
  return (
    competitors.find((competitor) => apiNames.includes(competitor.team.displayName))?.team ?? {
      displayName: fallbackName,
      logo: "",
    }
  );
}

function getCountryFlag(teamName) {
  return COUNTRY_FLAGS[teamName] ?? "🏳️";
}

function escapeHtml(input) {
  return input.replace(/[&<>"']/g, (character) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[character];
  });
}
