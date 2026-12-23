const street = (name, group, price, rent) => ({ name, group, price, rent, type: 'street' });
const space = (name, type, icon, note) => ({ name, type, icon, note });

export const groups = {
  coast: { name: 'Food', colour: '#56b8aa' },
  market: { name: 'Shopping', colour: '#ed9d60' },
  north: { name: 'IT', colour: '#a395df' },
  capital: { name: 'Automotive', colour: '#e987a7' },
  station: { name: 'Travel', colour: '#92a8bf' },
  culture: { name: 'Telecom', colour: '#e8bd56' },
  city: { name: 'Delivery', colour: '#76a1e5' },
};
const travel = (name) => ({ ...street(name, 'station', 180, 40), icon: '⇄' });

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const JAIL_TILE = 14;
export const BAIL = 80;
export const LOAN_AMOUNT = 250;
export const LOAN_FEE = 35;
export const CASINO_STAKES = [25, 50, 100];

export const matchPaces = {
  blitz: { name: 'Blitz', turnMs: 30_000, auctionMs: 12_000 },
  classic: { name: 'Classic', turnMs: 60_000, auctionMs: 18_000 },
  relaxed: { name: 'Relaxed', turnMs: 90_000, auctionMs: 18_000 },
};

export const businessGoals = [
  { id: 'sectors', name: 'Branch out', task: 'Own companies in 3 sectors', target: 3, reward: 100 },
  { id: 'auctions', name: 'Win the room', task: 'Win 2 auctions', target: 2, reward: 100 },
  { id: 'upgrades', name: 'Build it up', task: 'Buy 2 upgrades', target: 2, reward: 80 },
  { id: 'trades', name: 'Shake on it', task: 'Complete a trade involving a company', target: 1, reward: 70 },
];

export function routeDistances(dice) {
  const [first, second] = dice;
  return [...new Set([Math.min(first, second), Math.max(first, second), first + second])];
}

export const board = [
  space('Payday', 'start', '↗', '+₹180 per lap'),
  street('Amul', 'coast', 90, 20),
  space('Chai Break', 'break', '✦', 'Cash or gamble'),
  street('Britannia', 'coast', 100, 24),
  travel('IRCTC'),
  street('Myntra', 'market', 130, 30),
  street('Nykaa', 'market', 140, 34),
  space('Holi Bonus', 'bonus', '☀', 'Collect ₹80'),
  street('Infosys', 'north', 160, 40),
  space('Municipal Bill', 'tax', '₹', 'Pay ₹75'),
  street('TCS', 'north', 170, 45),
  travel('IndiGo'),
  street('Maruti Suzuki', 'capital', 190, 50),
  space('Goa Casino', 'casino', '♠', 'Odd or even'),
  space('Central Jail', 'jail', '▥', 'Just visiting'),
  street('Tata Motors', 'capital', 210, 54),
  street('Jio', 'culture', 230, 60),
  space('Night Bazaar', 'bonus', '☾', 'Collect ₹80'),
  travel('Air India'),
  street('Airtel', 'culture', 250, 68),
  space('Chai Break', 'break', '✦', 'Cash or gamble'),
  space('Dandiya Night', 'bonus', '♫', 'Collect ₹80'),
  street('Swiggy', 'city', 270, 74),
  street('Zomato', 'city', 290, 80),
  travel('SpiceJet'),
  space('Go to Jail', 'arrest', '↱', 'Miss a turn or pay bail'),
  street('BigBasket', 'city', 330, 90),
  space('Chai Break', 'break', '✦', 'Cash or gamble'),
];

export const pawns = [
  { colour: '#f3ad44', icon: '◆' }, { colour: '#57cbb8', icon: '●' },
  { colour: '#b49af5', icon: '✦' }, { colour: '#f788a3', icon: '▲' },
  { colour: '#76b1fc', icon: '■' }, { colour: '#eb795e', icon: '⬟' },
  { colour: '#a8ce63', icon: '✚' }, { colour: '#e0d3b2', icon: '★' },
];

export const headlines = [
  { id: 'festival', title: 'Diwali Rush', text: 'Rent is up 50% across the board.' },
  { id: 'rail', title: 'Travel Sale', text: 'Travel companies are ₹50 cheaper when bought at list price.' },
  { id: 'refund', title: 'Municipal Rebate', text: 'Municipal Bill spaces pay you ₹75 this round.' },
  { id: 'jackpot', title: 'Jackpot Week', text: 'Chai Break gambles pay ₹300 on a win.' },
  { id: 'payday', title: 'Double Payday', text: 'Passing Payday pays ₹360 this round.' },
  { id: 'holiday', title: 'Rent Holiday', text: 'Rent is halved across the board.' },
  { id: 'scandal', title: 'Bank Scandal', text: 'The bank waives its fee on new loans this round.' },
];
