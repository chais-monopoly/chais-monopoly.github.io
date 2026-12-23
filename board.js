const street = (name, group, price, rent) => ({ name, group, price, rent, type: 'street' });
const space = (name, type, icon, note) => ({ name, type, icon, note });

export const groups = {
  coast: { name: 'Coast', colour: '#56b8aa' },
  market: { name: 'Market', colour: '#ed9d60' },
  north: { name: 'North', colour: '#a395df' },
  capital: { name: 'Capital', colour: '#e987a7' },
  station: { name: 'Rail', colour: '#92a8bf' },
  culture: { name: 'Culture', colour: '#e8bd56' },
  city: { name: 'City', colour: '#76a1e5' },
};
const rail = (name) => ({ ...street(name, 'station', 180, 40), icon: '⇄' });

export const board = [
  space('Payday', 'start', '↗', '+£180 per lap'),
  street('Brighton Lanes', 'coast', 90, 20),
  space('Big Break', 'break', '✦', 'Cash or gamble'),
  street('Whitby Harbour', 'coast', 100, 24),
  rail('Bristol Parkway'),
  street('Bath Parade', 'market', 130, 30),
  street('York Shambles', 'market', 140, 34),
  space('Bank Holiday', 'bonus', '☀', 'Collect £80'),
  street('Leeds Arcades', 'north', 160, 40),
  space('Council Bill', 'tax', '£', 'Pay £75'),
  street('Manchester NQ', 'north', 170, 45),
  rail('Crewe Junction'),
  street('Glasgow West End', 'capital', 190, 50),
  space('Big Break', 'break', '✦', 'Cash or gamble'),
  space('Roadworks', 'delay', '⚒', 'Pay £60'),
  street('Edinburgh Mile', 'capital', 210, 54),
  street('Cardiff Bay', 'culture', 230, 60),
  space('Night Market', 'bonus', '☾', 'Collect £80'),
  rail('Newcastle Central'),
  street('Liverpool Docks', 'culture', 250, 68),
  space('Big Break', 'break', '✦', 'Cash or gamble'),
  space('Festival Ground', 'bonus', '♫', 'Collect £80'),
  street('Birmingham Digbeth', 'city', 270, 74),
  street('Belfast Cathedral Quarter', 'city', 290, 80),
  rail('London St Pancras'),
  space('Council Bill', 'tax', '£', 'Pay £75'),
  street('London South Bank', 'city', 330, 90),
  space('Big Break', 'break', '✦', 'Cash or gamble'),
];

export const pawns = [
  { colour: '#f3ad44', icon: '◆' }, { colour: '#57cbb8', icon: '●' },
  { colour: '#b49af5', icon: '✦' }, { colour: '#f788a3', icon: '▲' },
  { colour: '#76b1fc', icon: '■' }, { colour: '#eb795e', icon: '⬟' },
  { colour: '#a8ce63', icon: '✚' }, { colour: '#e0d3b2', icon: '★' },
];

export const headlines = [
  { id: 'festival', title: 'Festival Weekend', text: 'Rent is up 50% across the board.' },
  { id: 'rail', title: 'Rail Sale', text: 'Stations are £50 cheaper when bought at list price.' },
  { id: 'refund', title: 'Council Rebate', text: 'Council Bill spaces pay you £75 this round.' },
  { id: 'jackpot', title: 'Jackpot Week', text: 'Big Break gambles pay £300 on a win.' },
  { id: 'payday', title: 'Double Payday', text: 'Passing Payday pays £360 this round.' },
  { id: 'holiday', title: 'Rent Holiday', text: 'Rent is halved across the board.' },
];
