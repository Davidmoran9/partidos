const fs = require('fs');
const path = require('path');
const { byName, LEAGUE } = require('../config');
const { roundRobin } = require('../services/fixture');

const teamsRaw = require('./equipos.json');
const rules = fs.readFileSync(path.join(__dirname, 'reglamento.txt'), 'utf8');

function makeMatches(teams) {
  const matches = [];
  Object.values(byName).forEach(cat => {
    const ids = teams.filter(t => t.category === cat.slug).map(t => t.id);
    roundRobin(ids).forEach(round => {
      round.pairs.forEach(([home, away], i) => {
        matches.push(blankMatch({ category: cat.slug, round: round.number, homeTeamId: home, awayTeamId: away, id: `m-${cat.slug}-${round.number}-${i + 1}` }));
      });
    });
  });
  return matches;
}

function blankMatch(over) {
  return Object.assign({
    stage: 'Etapa 1', date: '', time: '', venue: LEAGUE.venue,
    homeScore: null, awayScore: null, status: 'Programado',
    vocalClub: '', vocalPerson: '', referee: '', refereeRating: 'BUENO',
    vocalReport: '', refereeReport: '',
    roster: { home: {}, away: {} }, signatures: {}, updatedAt: null
  }, over);
}

function build() {
  const teams = teamsRaw.map(t => ({
    id: t.id, name: t.name, category: byName[t.category].slug,
    delegate: t.delegate, guaranteePaid: t.guaranteePaid, logo: ''
  }));

  // Datos de ejemplo conservados tal cual del HTML original.
  const players = [
    { id: 'pl-1', name: 'Carlos Pineda Jr.', number: '10', cedula: '1720458912', teamId: 'max-1', passType: 'Definitivo', originTeam: 'NUEVA GENERACIÓN', position: 'Volante', baseGoals: 2, baseYellow: 1, baseRed: 0, photo: '' },
    { id: 'pl-2', name: 'Kevin Salazar', number: '9', cedula: '1723890145', teamId: 'max-2', passType: 'A préstamo', originTeam: 'Deportivo La Argelia', position: 'Delantero', baseGoals: 1, baseYellow: 0, baseRed: 0, photo: '' },
    { id: 'pl-3', name: 'Andrés Morales', number: '7', cedula: '1719562301', teamId: 'pri-1', passType: 'Definitivo', originTeam: 'MANCHESTER CITY', position: 'Delantero', baseGoals: 3, baseYellow: 1, baseRed: 0, photo: '' },
    { id: 'pl-4', name: 'Valeria Guamán', number: '10', cedula: '1725671234', teamId: 'fem-1', passType: 'Definitivo', originTeam: 'REAL JUVENIL', position: 'Delantera', baseGoals: 2, baseYellow: 0, baseRed: 0, photo: '' }
  ];

  const sanctions = [
    { id: 'san-1', teamId: 'max-3', person: 'Jugador #8 - Santos FC', reason: 'Art. 94 - Tarjeta amarilla en Fecha 1', matchesSuspended: 0, fine: 0.5, pointsLost: 0, paid: false, auto: false, matchId: '', playerId: '', date: '2026-06-14', createdBy: 'Comisión de Sanciones' }
  ];

  const transactions = [
    { id: 'tx-1', date: '2026-06-05', club: 'NUEVA GENERACIÓN', category: 'maxima', concept: 'Garantía Senior (Art. 19)', type: 'ingreso', amount: 80, sanctionId: '' },
    { id: 'tx-2', date: '2026-06-05', club: 'NUEVA GENERACIÓN', category: 'maxima', concept: 'Inscripción Categoría Máxima (Art. 19)', type: 'ingreso', amount: 40, sanctionId: '' },
    { id: 'tx-3', date: '2026-06-06', club: 'MANCHESTER CITY', category: 'primera', concept: 'Inscripción Categoría Primera (Art. 19)', type: 'ingreso', amount: 40, sanctionId: '' },
    { id: 'tx-4', date: '2026-06-07', club: 'REAL JUVENIL', category: 'femenino', concept: 'Inscripción Categoría Femenino (Art. 19)', type: 'ingreso', amount: 35, sanctionId: '' }
  ];

  return {
    settings: { seasonName: LEAGUE.season, rules },
    teams, players, matches: makeMatches(teams), sanctions, transactions, documents: []
  };
}

module.exports = { build, makeMatches, blankMatch, rulesText: rules };
