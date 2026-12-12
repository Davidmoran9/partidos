const path = require('path');

const CATEGORIES = [
  {
    slug: 'maxima', name: 'Categoría Máxima', short: 'Máxima', expected: 12, direct: 4, total: 8, relegation: 2,
    description: '12 equipos · Todos contra todos (11 fechas) · Clasifican los 4 primeros por etapa más la tabla acumulada (8 al cuadrangular final) · Los 2 últimos descienden a Primera.'
  },
  {
    slug: 'primera', name: 'Categoría Primera', short: 'Primera', expected: 15, direct: 3, total: 8, relegation: 0,
    description: '15 equipos · Todos contra todos (15 fechas, 1 descanso por fecha) · Clasifican los 3 primeros por etapa más la acumulada (8 a la liguilla) · Campeón y vicecampeón ascienden a Máxima.'
  },
  {
    slug: 'femenino', name: 'Categoría Femenino', short: 'Femenino', expected: 11, direct: 4, total: 8, relegation: 0,
    description: '11 equipos · Todos contra todos (11 fechas, 1 descanso por fecha) · Clasifican los 4 primeros por etapa más la acumulada (8 a la liguilla) · Campeón y vicecampeón van al torneo de campeones.'
  }
];

const bySlug = Object.fromEntries(CATEGORIES.map(c => [c.slug, c]));
const byName = Object.fromEntries(CATEGORIES.map(c => [c.name, c]));

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  DATA_FILE: process.env.DATA_FILE || path.join(__dirname, '..', '..', 'data', 'db.json'),
  BASIC_AUTH_USER: process.env.BASIC_AUTH_USER || '',
  BASIC_AUTH_PASS: process.env.BASIC_AUTH_PASS || '',
  CATEGORIES, bySlug, byName,
  LEAGUE: {
    name: 'Liga Deportiva Barrial "El Mirador"',
    short: 'El Mirador',
    decree: 'Acuerdo Ministerial No. 3865',
    founded: '15 de septiembre de 1992',
    venue: 'Cancha Barrio El Mirador Alto',
    sector: 'Sector La Argelia · Quito, Ecuador',
    season: 'Campeonato Oficial 2026–2027'
  },
  POINTS: { win: 3, draw: 1, loss: 0 },
  FEES: { yellow: 0.5, red: 1 },
  MATCH_STATUS: ['Programado', 'Jugado', 'Walkover', 'Suspendido'],
  REFEREE_RATINGS: ['MUY BUENO', 'BUENO', 'REGULAR', 'MALA'],
  PASS_TYPES: ['Definitivo', 'A préstamo'],
  POSITIONS: ['Arquero', 'Defensa', 'Volante', 'Delantero', 'Jugador']
};
