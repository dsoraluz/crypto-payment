require('dotenv').config();
const axios = require('axios');

const COIN_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  LTC: 'litecoin',
};

async function getUsdRate(symbol) {
  const id = COIN_IDS[symbol.toUpperCase()];
  if (!id) throw new Error(`Unsupported symbol: ${symbol}`);
  const { data } = await axios.get(
    'https://api.coingecko.com/api/v3/simple/price',
    { params: { ids: id, vs_currencies: 'usd' } }
  );
  return data[id].usd; // e.g. 48250.12
}

async function convertUsdToCoin(usd, symbol) {
  const usdRate = await getUsdRate(symbol); // USD per 1 coin
  return Number((usd / usdRate).toFixed(8)); // coin amount for given USD
}

module.exports = { getUsdRate, convertUsdToCoin };

