export interface AirportRef {
  code: string;
  name: string;
  city: string;
  country: string;
}

/**
 * Curated list of major airports for autocomplete — not exhaustive. Weighted
 * toward Europe (this app's short-haul focus) plus the long-haul hubs a
 * London-based traveler would realistically type. Codes not in this list
 * still work as free-text input; they just won't suggest while typing.
 */
export const AIRPORTS: AirportRef[] = [
  { code: "LON", name: "All London airports", city: "London", country: "United Kingdom" },
  { code: "LHR", name: "Heathrow", city: "London", country: "United Kingdom" },
  { code: "LGW", name: "Gatwick", city: "London", country: "United Kingdom" },
  { code: "STN", name: "Stansted", city: "London", country: "United Kingdom" },
  { code: "LTN", name: "Luton", city: "London", country: "United Kingdom" },
  { code: "LCY", name: "London City", city: "London", country: "United Kingdom" },
  { code: "MAN", name: "Manchester Airport", city: "Manchester", country: "United Kingdom" },
  { code: "EDI", name: "Edinburgh Airport", city: "Edinburgh", country: "United Kingdom" },
  { code: "BHX", name: "Birmingham Airport", city: "Birmingham", country: "United Kingdom" },
  { code: "GLA", name: "Glasgow Airport", city: "Glasgow", country: "United Kingdom" },
  { code: "BRS", name: "Bristol Airport", city: "Bristol", country: "United Kingdom" },
  { code: "BCN", name: "El Prat", city: "Barcelona", country: "Spain" },
  { code: "MAD", name: "Barajas", city: "Madrid", country: "Spain" },
  { code: "AGP", name: "Málaga Airport", city: "Málaga", country: "Spain" },
  { code: "PMI", name: "Palma de Mallorca Airport", city: "Palma", country: "Spain" },
  { code: "ALC", name: "Alicante Airport", city: "Alicante", country: "Spain" },
  { code: "SVQ", name: "Seville Airport", city: "Seville", country: "Spain" },
  { code: "VLC", name: "Valencia Airport", city: "Valencia", country: "Spain" },
  { code: "IBZ", name: "Ibiza Airport", city: "Ibiza", country: "Spain" },
  { code: "LIS", name: "Humberto Delgado", city: "Lisbon", country: "Portugal" },
  { code: "OPO", name: "Porto Airport", city: "Porto", country: "Portugal" },
  { code: "FAO", name: "Faro Airport", city: "Faro", country: "Portugal" },
  { code: "CDG", name: "Charles de Gaulle", city: "Paris", country: "France" },
  { code: "ORY", name: "Orly", city: "Paris", country: "France" },
  { code: "NCE", name: "Côte d'Azur Airport", city: "Nice", country: "France" },
  { code: "LYS", name: "Lyon–Saint-Exupéry", city: "Lyon", country: "France" },
  { code: "MRS", name: "Marseille Provence Airport", city: "Marseille", country: "France" },
  { code: "TLS", name: "Toulouse–Blagnac", city: "Toulouse", country: "France" },
  { code: "FCO", name: "Leonardo da Vinci (Fiumicino)", city: "Rome", country: "Italy" },
  { code: "MXP", name: "Malpensa", city: "Milan", country: "Italy" },
  { code: "LIN", name: "Linate", city: "Milan", country: "Italy" },
  { code: "BGY", name: "Il Caravaggio (Orio al Serio)", city: "Bergamo", country: "Italy" },
  { code: "VCE", name: "Marco Polo", city: "Venice", country: "Italy" },
  { code: "NAP", name: "Naples Airport", city: "Naples", country: "Italy" },
  { code: "BLQ", name: "Bologna Airport", city: "Bologna", country: "Italy" },
  { code: "PSA", name: "Pisa Airport", city: "Pisa", country: "Italy" },
  { code: "CTA", name: "Catania Airport", city: "Catania", country: "Italy" },
  { code: "PMO", name: "Palermo Airport", city: "Palermo", country: "Italy" },
  { code: "AMS", name: "Schiphol", city: "Amsterdam", country: "Netherlands" },
  { code: "EIN", name: "Eindhoven Airport", city: "Eindhoven", country: "Netherlands" },
  { code: "BRU", name: "Brussels Airport", city: "Brussels", country: "Belgium" },
  { code: "CRL", name: "Brussels South (Charleroi)", city: "Charleroi", country: "Belgium" },
  { code: "BER", name: "Brandenburg", city: "Berlin", country: "Germany" },
  { code: "MUC", name: "Munich Airport", city: "Munich", country: "Germany" },
  { code: "FRA", name: "Frankfurt Airport", city: "Frankfurt", country: "Germany" },
  { code: "HAM", name: "Hamburg Airport", city: "Hamburg", country: "Germany" },
  { code: "CGN", name: "Cologne Bonn Airport", city: "Cologne", country: "Germany" },
  { code: "DUS", name: "Düsseldorf Airport", city: "Düsseldorf", country: "Germany" },
  { code: "STR", name: "Stuttgart Airport", city: "Stuttgart", country: "Germany" },
  { code: "VIE", name: "Vienna International", city: "Vienna", country: "Austria" },
  { code: "SZG", name: "Salzburg Airport", city: "Salzburg", country: "Austria" },
  { code: "ZRH", name: "Zurich Airport", city: "Zurich", country: "Switzerland" },
  { code: "GVA", name: "Geneva Airport", city: "Geneva", country: "Switzerland" },
  { code: "DUB", name: "Dublin Airport", city: "Dublin", country: "Ireland" },
  { code: "ORK", name: "Cork Airport", city: "Cork", country: "Ireland" },
  { code: "CPH", name: "Copenhagen Airport", city: "Copenhagen", country: "Denmark" },
  { code: "OSL", name: "Oslo Airport", city: "Oslo", country: "Norway" },
  { code: "BGO", name: "Bergen Airport", city: "Bergen", country: "Norway" },
  { code: "ARN", name: "Stockholm Arlanda", city: "Stockholm", country: "Sweden" },
  { code: "GOT", name: "Gothenburg Landvetter", city: "Gothenburg", country: "Sweden" },
  { code: "HEL", name: "Helsinki Airport", city: "Helsinki", country: "Finland" },
  { code: "KEF", name: "Keflavík International", city: "Reykjavík", country: "Iceland" },
  { code: "WAW", name: "Warsaw Chopin", city: "Warsaw", country: "Poland" },
  { code: "KRK", name: "Kraków Airport", city: "Kraków", country: "Poland" },
  { code: "GDN", name: "Gdańsk Airport", city: "Gdańsk", country: "Poland" },
  { code: "PRG", name: "Václav Havel Airport", city: "Prague", country: "Czechia" },
  { code: "BUD", name: "Budapest Ferenc Liszt", city: "Budapest", country: "Hungary" },
  { code: "OTP", name: "Henri Coandă", city: "Bucharest", country: "Romania" },
  { code: "SOF", name: "Sofia Airport", city: "Sofia", country: "Bulgaria" },
  { code: "ATH", name: "Eleftherios Venizelos", city: "Athens", country: "Greece" },
  { code: "SKG", name: "Thessaloniki Airport", city: "Thessaloniki", country: "Greece" },
  { code: "HER", name: "Heraklion Airport", city: "Heraklion (Crete)", country: "Greece" },
  { code: "JTR", name: "Santorini Airport", city: "Santorini", country: "Greece" },
  { code: "RHO", name: "Rhodes Airport", city: "Rhodes", country: "Greece" },
  { code: "CFU", name: "Corfu Airport", city: "Corfu", country: "Greece" },
  { code: "LCA", name: "Larnaca Airport", city: "Larnaca", country: "Cyprus" },
  { code: "SPU", name: "Split Airport", city: "Split", country: "Croatia" },
  { code: "DBV", name: "Dubrovnik Airport", city: "Dubrovnik", country: "Croatia" },
  { code: "ZAG", name: "Zagreb Airport", city: "Zagreb", country: "Croatia" },
  { code: "TIA", name: "Tirana International", city: "Tirana", country: "Albania" },
  { code: "IST", name: "Istanbul Airport", city: "Istanbul", country: "Turkey" },
  { code: "SAW", name: "Sabiha Gökçen", city: "Istanbul", country: "Turkey" },
  { code: "AYT", name: "Antalya Airport", city: "Antalya", country: "Turkey" },
  { code: "RAK", name: "Marrakesh Menara", city: "Marrakesh", country: "Morocco" },
  { code: "CMN", name: "Mohammed V International", city: "Casablanca", country: "Morocco" },
  { code: "DXB", name: "Dubai International", city: "Dubai", country: "United Arab Emirates" },
  { code: "AUH", name: "Abu Dhabi International", city: "Abu Dhabi", country: "United Arab Emirates" },
  { code: "DOH", name: "Hamad International", city: "Doha", country: "Qatar" },
  { code: "TLV", name: "Ben Gurion Airport", city: "Tel Aviv", country: "Israel" },
  { code: "JFK", name: "John F. Kennedy International", city: "New York", country: "United States" },
  { code: "EWR", name: "Newark Liberty International", city: "New York", country: "United States" },
  { code: "BOS", name: "Logan International", city: "Boston", country: "United States" },
  { code: "ORD", name: "O'Hare International", city: "Chicago", country: "United States" },
  { code: "LAX", name: "Los Angeles International", city: "Los Angeles", country: "United States" },
  { code: "SFO", name: "San Francisco International", city: "San Francisco", country: "United States" },
  { code: "MIA", name: "Miami International", city: "Miami", country: "United States" },
  { code: "YYZ", name: "Toronto Pearson", city: "Toronto", country: "Canada" },
  { code: "YUL", name: "Montréal–Trudeau", city: "Montreal", country: "Canada" },
  { code: "SIN", name: "Changi Airport", city: "Singapore", country: "Singapore" },
  { code: "HKG", name: "Hong Kong International", city: "Hong Kong", country: "Hong Kong" },
  { code: "NRT", name: "Narita International", city: "Tokyo", country: "Japan" },
  { code: "HND", name: "Haneda Airport", city: "Tokyo", country: "Japan" },
  { code: "BKK", name: "Suvarnabhumi Airport", city: "Bangkok", country: "Thailand" },
];

/** Simple prefix/substring match over code, name, and city — good enough for a typeahead of this size. */
export function searchAirports(query: string, limit = 8): AirportRef[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const starts: AirportRef[] = [];
  const contains: AirportRef[] = [];

  for (const airport of AIRPORTS) {
    const haystack = `${airport.code} ${airport.city} ${airport.name}`.toLowerCase();
    if (airport.code.toLowerCase().startsWith(q) || airport.city.toLowerCase().startsWith(q)) {
      starts.push(airport);
    } else if (haystack.includes(q)) {
      contains.push(airport);
    }
  }

  return [...starts, ...contains].slice(0, limit);
}
