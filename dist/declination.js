// Phone compasses point to magnetic north, but the qibla angle is from true north.
// This is the difference in degrees (east is positive), from NOAA's World Magnetic
// Model WMM2025: public domain, valid from 2025 to the end of 2029.
// https://www.ncei.noaa.gov/products/world-magnetic-model
// Each entry is g,h and their yearly change, for n = 1..12 and m = 0..n.
const COEFFICIENTS = `
  -29351.8,0,12,0; -1410.8,4545.4,9.7,-21.5; -2556.6,0,-11.6,0; 2951.1,-3133.6,-5.2,-27.7; 1649.3,-815.1,-8,-12.1;
  1361,0,-1.3,0; -2404.1,-56.6,-4.2,4; 1243.8,237.5,0.4,-0.3; 453.6,-549.5,-15.6,-4.1; 895,0,-1.6,0;
  799.5,278.6,-2.4,-1.1; 55.7,-133.9,-6,4.1; -281.1,212,5.6,1.6; 12.1,-375.6,-7,-4.4; -233.2,0,0.6,0;
  368.9,45.4,1.4,-0.5; 187.2,220.2,0,2.2; -138.7,-122.9,0.6,0.4; -142,43,2.2,1.7; 20.9,106.1,0.9,1.9;
  64.4,0,-0.2,0; 63.8,-18.4,-0.4,0.3; 76.9,16.8,0.9,-1.6; -115.7,48.8,1.2,-0.4; -40.9,-59.8,-0.9,0.9;
  14.9,10.9,0.3,0.7; -60.7,72.7,0.9,0.9; 79.5,0,-0,0; -77,-48.9,-0.1,0.6; -8.8,-14.4,-0.1,0.5;
  59.3,-1,0.5,-0.8; 15.8,23.4,-0.1,0; 2.5,-7.4,-0.8,-1; -11.1,-25.1,-0.8,0.6; 14.2,-2.3,0.8,-0.2;
  23.2,0,-0.1,0; 10.8,7.1,0.2,-0.2; -17.5,-12.6,0,0.5; 2,11.4,0.5,-0.4; -21.7,-9.7,-0.1,0.4;
  16.9,12.7,0.3,-0.5; 15,0.7,0.2,-0.6; -16.8,-5.2,-0,0.3; 0.9,3.9,0.2,0.2; 4.6,0,-0,0;
  7.8,-24.8,-0.1,-0.3; 3,12.2,0.1,0.3; -0.2,8.3,0.3,-0.3; -2.5,-3.3,-0.3,0.3; -13.1,-5.2,0,0.2;
  2.4,7.2,0.3,-0.1; 8.6,-0.6,-0.1,-0.2; -8.7,0.8,0.1,0.4; -12.9,10,-0.1,0.1; -1.3,0,0.1,0;
  -6.4,3.3,0,0; 0.2,0,0.1,-0; 2,2.4,0.1,-0.2; -1,5.3,-0,0.1; -0.6,-9.1,-0.3,-0.1;
  -0.9,0.4,0,0.1; 1.5,-4.2,-0.1,0; 0.9,-3.8,-0.1,-0.1; -2.7,0.9,-0,0.2; -3.9,-9.1,-0,-0;
  2.9,0,0,0; -1.5,0,-0,-0; -2.5,2.9,0,0.1; 2.4,-0.6,0,-0; -0.6,0.2,0,0.1;
  -0.1,0.5,-0.1,-0; -0.6,-0.3,0,-0; -0.1,-1.2,-0,0.1; 1.1,-1.7,-0.1,-0; -1,-2.9,-0.1,0;
  -0.2,-1.8,-0.1,0; 2.6,-2.3,-0.1,0; -2,0,0,0; -0.2,-1.3,0,-0; 0.3,0.7,-0,0;
  1.2,1,-0,-0.1; -1.3,-1.4,-0,0.1; 0.6,-0,-0,-0; 0.6,0.6,0.1,-0; 0.5,-0.1,-0,-0;
  -0.1,0.8,0,0; -0.4,0.1,0,-0; -0.2,-1,-0.1,-0; -1.3,0.1,-0,0; -0.7,0.2,-0.1,-0.1;
`.trim().split(';').filter(Boolean).map((entry) => entry.split(',').map(Number));

export function declination(lat, lon, date, km = 0) {
  const years = (date - Date.UTC(2025, 0, 1)) / (365.25 * 864e5);
  const rad = Math.PI / 180;
  const phi = lat * rad;
  // Geodetic (WGS84) to geocentric.
  const a = 6378.137;
  const e2 = 0.00669437999014;
  const rc = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const p = (rc + km) * Math.cos(phi);
  const z = (rc * (1 - e2) + km) * Math.sin(phi);
  const r = Math.hypot(p, z);
  const sin = z / r; // sine of the geocentric latitude
  const cos = Math.max(p / r, 1e-10);
  // Schmidt semi-normalised Legendre functions of colatitude, and their slopes.
  const P = [[1]];
  const dP = [[0]];
  let north = 0;
  let east = 0;
  let down = 0;
  let index = 0;
  for (let n = 1; n <= 12; n += 1) {
    P[n] = [];
    dP[n] = [];
    const scale = (6371.2 / r) ** (n + 2);
    for (let m = 0; m <= n; m += 1) {
      if (m === n) {
        const k = n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n));
        P[n][m] = k * cos * P[n - 1][m - 1];
        dP[n][m] = k * (cos * dP[n - 1][m - 1] + sin * P[n - 1][m - 1]);
      } else {
        const k = Math.sqrt(n * n - m * m);
        const j = Math.sqrt((n - 1) ** 2 - m * m) || 0;
        P[n][m] = ((2 * n - 1) * sin * P[n - 1][m] - j * (P[n - 2]?.[m] ?? 0)) / k;
        dP[n][m] = ((2 * n - 1) * (sin * dP[n - 1][m] - cos * P[n - 1][m]) - j * (dP[n - 2]?.[m] ?? 0)) / k;
      }
      const [g0, h0, gd, hd] = COEFFICIENTS[index];
      index += 1;
      const g = g0 + gd * years;
      const h = h0 + hd * years;
      const c = Math.cos(m * lon * rad);
      const s = Math.sin(m * lon * rad);
      north += scale * (g * c + h * s) * dP[n][m];
      east += scale * m * (g * s - h * c) * P[n][m] / cos;
      down -= scale * (n + 1) * (g * c + h * s) * P[n][m];
    }
  }
  // Back from geocentric to geodetic north.
  const psi = Math.atan2(z, p) - phi;
  return Math.atan2(east, north * Math.cos(psi) - down * Math.sin(psi)) / rad;
}
