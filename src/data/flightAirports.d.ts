export type FlightAirport = {
  code: string;
  name: string;
  city: string;
  country: string;
  aliases?: string[];
};

export const flightAirports: FlightAirport[];
export const flightAirportCodes: Set<string>;
