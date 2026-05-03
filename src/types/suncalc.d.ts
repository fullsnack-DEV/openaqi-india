declare module "suncalc" {
  export function getPosition(
    dateAndTime: Date,
    latitude: number,
    longitude: number,
  ): {
    /** radians */
    azimuth: number;
    /** radians, negative = below horizon */
    altitude: number;
  };
}
