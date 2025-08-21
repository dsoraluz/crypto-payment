/* eslint-disable react-hooks/rules-of-hooks */
import {useState, useEffect} from 'react';
import {
  reactExtension,
  BlockStack,
  InlineStack,
  Text,
  Banner,
  Button,
  Select,
  TextField,
  Image,
  useApi,
} from '@shopify/ui-extensions-react/checkout';

const OUR_LABEL  = 'Cryptocurrency';
const REFRESH_MS = 5 * 60 * 1000; // auto-refresh every 5 minutes

// ---- helpers ---------------------------------------------------------------

// Convert a decimal ETH string to a wei *decimal string* (no BigInt, no ethers)
function decimalToWeiString(amount) {
  const s = String(amount ?? '').trim();
  if (!s) return '0';

  // keep digits + at most one dot
  const cleaned = s.replace(/[^\d.]/g, '').replace(/^(\d*\.\d*).*$/, '$1');
  const [intPart = '0', fracRaw = ''] = cleaned.split('.');

  const intClean  = intPart.replace(/^0+(?=\d)/, '') || '0';
  const fracClean = (fracRaw + '0'.repeat(18)).slice(0, 18); // pad/trim to 18

  // combine and trim leading zeros
  const combined = (intClean + fracClean).replace(/^0+(?=\d)/, '') || '0';
  return combined;
}

function buildCryptoUri(symbol, address, amount) {
  const s = String(symbol || '').toUpperCase();
  if (!address) return '';

  // No amount → basic URI
  if (!amount) {
    if (s === 'BTC') return `bitcoin:${address}`;
    if (s === 'LTC') return `litecoin:${address}`;
    if (s === 'ETH') return `ethereum:${address}`;
    return address;
  }

  // With amount
  if (s === 'BTC') return `bitcoin:${address}?amount=${amount}`;     // BIP-21
  if (s === 'LTC') return `litecoin:${address}?amount=${amount}`;

  if (s === 'ETH') {
    // EIP-681 expects wei as a decimal integer
    const wei = decimalToWeiString(amount);
    return `ethereum:${address}?value=${wei}`;
  }

  return address;
}

// ---- UI --------------------------------------------------------------------

function CryptoPaymentMethod() {
  const {checkout, extension} = useApi();

  // only render inside our method
  if (extension.target !== 'purchase.checkout.payment-method.render') return null;

  const checkoutId = checkout.id;
  const usdTotal   = Number(checkout.totalAmount.amount);

  const [symbol, setSymbol]   = useState('BTC');
  const [payAmount, setAmt]   = useState('');
  const [payAddress, setAddr] = useState('');
  const [status, setStatus]   = useState('');
  const [busy, setBusy]       = useState(false);

  const [nextAt, setNextAt]   = useState(0);

  async function createNowPayment(coin) {
    try {
      setBusy(true);
      setStatus('Creating crypto invoice…');

      const res = await fetch('/api/np/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkoutId, symbol: coin, usdTotal }),
      });

      const j = await res.json();
      if (!res.ok || j.error) throw new Error(j.error || 'Failed to create payment');

      setAmt(String(j.payAmount || ''));
      setAddr(j.payAddress || '');
      setStatus(`Invoice ready (${j.status || 'pending'})`);
      setNextAt(Date.now() + REFRESH_MS);
    } catch (e) {
      setStatus(`Error: ${e.message}`);
      setAmt('');
      setAddr('');
      setNextAt(0);
    } finally {
      setBusy(false);
    }
  }

  // create/refresh when coin changes
  useEffect(() => {
    createNowPayment(symbol);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  // timer for auto-refresh countdown
  useEffect(() => {
    if (!nextAt) return;
    const id = setInterval(() => {
      if (Date.now() >= nextAt) {
        createNowPayment(symbol);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [nextAt, symbol]);

  const secondsLeft = Math.max(0, Math.floor((nextAt - Date.now()) / 1000));
  const uri = buildCryptoUri(symbol, payAddress, payAmount);
  const qrSrc = uri ? `/api/qr?data=${encodeURIComponent(uri)}` : '';

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text || '');
      setStatus('Copied to clipboard');
      setTimeout(() => setStatus(''), 1200);
    } catch {
      setStatus('Copy failed');
      setTimeout(() => setStatus(''), 1200);
    }
  }

  return (
    <BlockStack spacing="loose">
      <Banner status="info">
        <Text>
          Paying with <Text emphasis="bold">{symbol}</Text>. Auto-refresh in{' '}
          <Text emphasis="bold">{secondsLeft}s</Text>.
        </Text>
        <InlineStack spacing="tight">
          <Button onPress={() => createNowPayment(symbol)} disabled={busy}>
            Refresh now
          </Button>
        </InlineStack>
      </Banner>

      <Select
        label="Cryptocurrency"
        value={symbol}
        onChange={setSymbol}
        options={[
          {label: 'Bitcoin (BTC)',   value: 'BTC'},
          {label: 'Ethereum (ETH)',  value: 'ETH'},
          {label: 'Litecoin (LTC)',  value: 'LTC'},
        ]}
        disabled={busy}
      />

      <InlineStack spacing="tight" wrap={false}>
        <TextField label={`${symbol} Amount`} value={payAmount} readOnly />
        <Button onPress={() => copy(payAmount)} disabled={!payAmount || busy}>
          Copy amount
        </Button>
      </InlineStack>

      <InlineStack spacing="tight" wrap={false}>
        <TextField label={`${symbol} Address`} value={payAddress} readOnly />
        <Button onPress={() => copy(payAddress)} disabled={!payAddress || busy}>
          Copy address
        </Button>
      </InlineStack>

      {qrSrc ? (
        <BlockStack spacing="tight">
          <Text size="small">Scan to pay:</Text>
          <Image source={qrSrc} description={`${symbol} payment QR`} />
          <InlineStack spacing="tight">
            <Button onPress={() => copy(uri)} disabled={!uri || busy}>
              Copy payment URI
            </Button>
          </InlineStack>
        </BlockStack>
      ) : null}

      <Text size="small">
        {status || 'Select a coin to generate your payment details.'}
      </Text>
      <Text size="small">
        Send exactly this amount to the address above, then click “Complete order.”
      </Text>
    </BlockStack>
  );
}

export default reactExtension(
  'purchase.checkout.payment-method.render',
  () => <CryptoPaymentMethod />,
);
