// The one demo match. Teams and players are made up.
export const MATCH_ID = 'demo';

export const TEAMS = [
  {
    name: 'Harbor Hawks',
    short: 'HH',
    captain: 'R. Menon',
    players: ['R. Menon', 'S. Kulkarni', 'A. Verma', 'D. Nair', 'K. Iyer', 'P. Bose', 'T. Sethi', 'M. Gill', 'V. Rao', 'N. Joshi', 'H. Dutta'],
  },
  {
    name: 'Dune Lions',
    short: 'DL',
    captain: 'J. Malik',
    players: ['J. Malik', 'F. Qureshi', 'C. Reddy', 'B. Thakur', 'L. Pillai', 'G. Saxena', 'O. Mehra', 'E. Khanna', 'Z. Ahmed', 'Y. Patil', 'U. Shah'],
  },
];

// Team that bats in a given innings (1 or 2).
export const battingTeam = (innings) => TEAMS[innings - 1];
export const bowlingTeam = (innings) => TEAMS[2 - innings];

export const matchInfo = (oversPerInnings) => ({
  id: MATCH_ID,
  title: `${TEAMS[0].name} vs ${TEAMS[1].name}`,
  teams: TEAMS.map(({ name, short, captain }) => ({ name, short, captain })),
  oversPerInnings,
  status: 'live',
});
