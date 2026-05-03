import type { AqiCategory, WeatherCondition } from "./types";

export type AirCopy = {
  headline: string;
  subline: string;
  highlight: string;
};

/**
 * Baseline hero lines per weather. Rotates on the home screen; AQI buckets append
 * tone-specific lines below via `whenAirKind` / `whenAirRough`.
 *
 * No remote “headline API” exists from CPCB/WAQI/OpenWeather — indices only.
 * Copy stays on-device for reliability (offline, privacy, latency).
 */
const core: Record<WeatherCondition, AirCopy[]> = {
  clear: [
    {
      headline: "Air feels open enough today.",
      subline: "Good window — still recheck before dusk.",
      highlight: "open",
    },
    {
      headline: "Sky reads steady through noon.",
      subline: "Shift plans if wind swings.",
      highlight: "steady",
    },
    {
      headline: "Breathable stretches lie ahead.",
      subline: "Take calm breaks between errands.",
      highlight: "Breathable",
    },
    {
      headline: "Air invites lighter outings.",
      subline: "Keep tabs when traffic builds.",
      highlight: "lighter",
    },
    {
      headline: "Today favors gentle exposure.",
      subline: "Midday shade still pays off.",
      highlight: "gentle",
    },
    {
      headline: "Air stays forgiving near dawn.",
      subline: "Save harder effort for cooler hours.",
      highlight: "forgiving",
    },
  ],
  haze: [
    {
      headline: "Air is workable, not effortless.",
      subline: "Plan lighter outdoor blocks.",
      highlight: "workable",
    },
    {
      headline: "The air asks for a slower pace.",
      subline: "Keep intense spells short.",
      highlight: "slower",
    },
    {
      headline: "Haze stacks closer to roads.",
      subline: "Side streets can read cleaner.",
      highlight: "stacks",
    },
    {
      headline: "Particles linger near ground.",
      subline: "Elevated floors breathe easier.",
      highlight: "linger",
    },
    {
      headline: "Air softens after cooler nights.",
      subline: "Morning walks beat noon hangs.",
      highlight: "softens",
    },
    {
      headline: "Visibility masks tiny drift.",
      subline: "Trust instruments over guesswork.",
      highlight: "Visibility",
    },
    {
      headline: "Mixing stays shallow today.",
      subline: "Wind shifts could unlock pockets.",
      highlight: "shallow",
    },
    {
      headline: "Air rewards patience outside.",
      subline: "Split workouts across windows.",
      highlight: "patience",
    },
  ],
  wind: [
    {
      headline: "Air can change block by block.",
      subline: "Wind may clear pockets nearby.",
      highlight: "change",
    },
    {
      headline: "Air is moving, not settled.",
      subline: "Recheck before longer exposure.",
      highlight: "moving",
    },
    {
      headline: "Gusts shear stagnant pockets.",
      subline: "Coastal lanes often refresh first.",
      highlight: "stagnant",
    },
    {
      headline: "Channels steer cleaner ribbons.",
      subline: "Sheltered pockets lag behind.",
      highlight: "cleaner",
    },
    {
      headline: "Air reshuffles every hour.",
      subline: "Watch stations upwind of you.",
      highlight: "reshuffles",
    },
    {
      headline: "Breeze trades warmth for clarity.",
      subline: "Dress for dust when gusts arrive.",
      highlight: "clarity",
    },
  ],
  heat: [
    {
      headline: "Air is workable with shade.",
      subline: "Keep midday effort light.",
      highlight: "shade",
    },
    {
      headline: "Air needs shorter routes.",
      subline: "Heat can hold haze near roads.",
      highlight: "shorter",
    },
    {
      headline: "Thermals trap irritants low.",
      subline: "Higher floors may feel clearer.",
      highlight: "trap",
    },
    {
      headline: "Sun cooks ozone at pavement.",
      subline: "Trees buy cooler, calmer minutes.",
      highlight: "cooler",
    },
    {
      headline: "Afternoon air asks for pauses.",
      subline: "Hydrate before you feel thirsty.",
      highlight: "pauses",
    },
    {
      headline: "Heat steepens pollution spikes.",
      subline: "Evening breeze can soften readings.",
      highlight: "spikes",
    },
    {
      headline: "Urban corridors bake longest.",
      subline: "Seek cross-breeze alleys when possible.",
      highlight: "Urban",
    },
    {
      headline: "Air relaxes after sundown.",
      subline: "Still mind humidity indoors.",
      highlight: "relaxes",
    },
  ],
  rain: [
    {
      headline: "Air may ease after rain.",
      subline: "Dust settles — recheck soon.",
      highlight: "ease",
    },
    {
      headline: "Washouts scrub coarse particles.",
      subline: "Fine PM can rebound overnight.",
      highlight: "scrub",
    },
    {
      headline: "Rain rinses rooftops first.",
      subline: "Street splash can stir residue.",
      highlight: "rinses",
    },
    {
      headline: "Moist air feels heavier briefly.",
      subline: "Clearing skies reopen mixing.",
      highlight: "heavier",
    },
    {
      headline: "Petrichor masks lingering ozone.",
      subline: "Still verify sensor readings.",
      highlight: "masks",
    },
    {
      headline: "Showers dilute surface dust.",
      subline: "Traffic rebound follows dryness.",
      highlight: "dilute",
    },
  ],
  snow: [
    {
      headline: "Air needs brief exposure.",
      subline: "Cold can hold particles low.",
      highlight: "brief",
    },
    {
      headline: "Crisp layers trap smoke pockets.",
      subline: "Warm wraps matter near stoves.",
      highlight: "Crisp",
    },
    {
      headline: "Still air hugs valleys tighter.",
      subline: "Ridge lines ventilate sooner.",
      highlight: "valleys",
    },
    {
      headline: "Dry chill stings lungs faster.",
      subline: "Humidify indoor recovery.",
      highlight: "stings",
    },
    {
      headline: "Ice crystals scatter weak light.",
      subline: "AQI still shifts hour to hour.",
      highlight: "scatter",
    },
  ],
};

/** Appended when AQI is Good or Satisfactory — lighter encouragement */
const whenAirKind: Partial<Record<WeatherCondition, AirCopy[]>> = {
  clear: [
    {
      headline: "Numbers stay kind today.",
      subline: "Stretch legs without overthinking.",
      highlight: "kind",
    },
    {
      headline: "Air keeps easy cadence.",
      subline: "Kids can play with normal breaks.",
      highlight: "easy",
    },
  ],
  haze: [
    {
      headline: "Levels stay inside comfort.",
      subline: "Sensitive folks still pace outings.",
      highlight: "comfort",
    },
  ],
  heat: [
    {
      headline: "Heat stays manageable now.",
      subline: "Water beats wildest forecasts.",
      highlight: "manageable",
    },
    {
      headline: "AQI cooperates with shade breaks.",
      subline: "Skip hero efforts at noon.",
      highlight: "cooperates",
    },
  ],
  wind: [
    {
      headline: "Fresh streams arrive often.",
      subline: "Lean into gusty afternoons.",
      highlight: "Fresh",
    },
  ],
  rain: [
    {
      headline: "Wash cycles help readings.",
      subline: "Enjoy cooler walks between showers.",
      highlight: "help",
    },
  ],
  snow: [
    {
      headline: "Cold air stays breathable.",
      subline: "Layers beat rushing indoors.",
      highlight: "breathable",
    },
  ],
};

/** Appended when AQI is Poor, Very Poor, or Severe — firmer guidance */
const whenAirRough: Partial<Record<WeatherCondition, AirCopy[]>> = {
  clear: [
    {
      headline: "Even blue skies hide spikes.",
      subline: "Shorten outings until bands ease.",
      highlight: "spikes",
    },
    {
      headline: "Air demands tighter limits.",
      subline: "Masks help near traffic seams.",
      highlight: "tighter",
    },
  ],
  haze: [
    {
      headline: "Haze packs harder today.",
      subline: "Prioritize indoor recovery.",
      highlight: "harder",
    },
    {
      headline: "Particles crowd every breath.",
      subline: "Kids and elders trim exposure.",
      highlight: "crowd",
    },
  ],
  heat: [
    {
      headline: "Heat plus smog stacks risk.",
      subline: "Rotate errands before peak sun.",
      highlight: "stacks",
    },
    {
      headline: "Air refuses easy exits.",
      subline: "Filtration beats hope indoors.",
      highlight: "refuses",
    },
  ],
  wind: [
    {
      headline: "Dust rides gusts inland.",
      subline: "Seal windows when brownouts brew.",
      highlight: "Dust",
    },
  ],
  rain: [
    {
      headline: "Rain cannot erase chemistry.",
      subline: "AQI may rebound once roads dry.",
      highlight: "chemistry",
    },
  ],
  snow: [
    {
      headline: "Cold traps smoke near stoves.",
      subline: "Ventilate safely after burns.",
      highlight: "traps",
    },
  ],
};

function dedupeCopies(items: AirCopy[]): AirCopy[] {
  const seen = new Set<string>();
  const out: AirCopy[] = [];
  for (const item of items) {
    const key = `${item.headline}|${item.subline}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** All rotating lines for this weather × AQI bucket (deduped). */
export function getAirCopyList(
  condition: WeatherCondition,
  category?: AqiCategory,
): AirCopy[] {
  const base = core[condition] ?? core.haze;
  const cat = category ?? "Moderate";
  let extra: AirCopy[] | undefined;
  if (cat === "Good" || cat === "Satisfactory") {
    extra = whenAirKind[condition];
  } else if (cat === "Poor" || cat === "Very Poor" || cat === "Severe") {
    extra = whenAirRough[condition];
  }
  const merged = extra?.length ? [...base, ...extra] : [...base];
  return dedupeCopies(merged);
}

/** Single snapshot — first variant (legacy callers). */
export function getAirCopy(
  condition: WeatherCondition,
  category?: AqiCategory,
): AirCopy {
  const list = getAirCopyList(condition, category);
  return list[0];
}
