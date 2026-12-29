import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

// PAY 2.1.0 sortObject semantics: encodeURIComponent, spaces become + in values.
// The URL must contain exactly the bytes that were signed, with no second encoding.
export function canonicalize(fields) {
  return Object.keys(fields)
    .filter(
      (key) =>
        !['vnp_SecureHash', 'vnp_SecureHashType'].includes(key) &&
        fields[key] !== undefined &&
        fields[key] !== null &&
        fields[key] !== '',
    )
    .sort()
    .map(
      (key) =>
        encodeURIComponent(key) +
        '=' +
        encodeURIComponent(fields[key]).replaceAll('%20', '+'),
    )
    .join('&');
}

export function gatewayConfig(config) {
  const gateway = config.vnpay;
  if (
    !gateway ||
    !/^[A-Za-z0-9]{8}$/.test(gateway.tmnCode ?? '') ||
    typeof gateway.hashSecret !== 'string' ||
    !gateway.hashSecret.trim() ||
    gateway.url !== 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html' ||
    gateway.returnUrl !== 'http://localhost:4173/payment/vnpay-return'
  ) {
    throw new Error('Payment gateway is not configured');
  }
  return gateway;
}

const providerTime = (date) =>
  new Date(date.getTime() + 7 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/[-:T]/g, '');

export function checkoutUrl(gateway, session) {
  const amount = BigInt(session.amount);
  const wire = (amount * 100n).toString();
  if (
    amount < 1n ||
    !/^\d{1,12}$/.test(wire) ||
    !/^[A-Za-z0-9]{1,100}$/.test(session.reference) ||
    !/^[A-Za-z0-9 ]{1,255}$/.test(session.orderInfo) ||
    !isIP(session.ip) ||
    session.ip.length < 7 ||
    session.ip.length > 45
  )
    throw new Error('Invalid provider checkout fields');
  const fields = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: gateway.tmnCode,
    vnp_Amount: wire,
    vnp_CurrCode: 'VND',
    vnp_CreateDate: providerTime(session.createdAt),
    vnp_ExpireDate: providerTime(session.expiresAt),
    vnp_IpAddr: session.ip,
    vnp_Locale: 'vn',
    vnp_OrderInfo: session.orderInfo,
    vnp_OrderType: 'other',
    vnp_ReturnUrl: gateway.returnUrl,
    vnp_TxnRef: session.reference,
  };
  const canonical = canonicalize(fields);
  const hash = createHmac('sha512', gateway.hashSecret)
    .update(canonical, 'utf8')
    .digest('hex');
  return gateway.url + '?' + canonical + '&vnp_SecureHash=' + hash;
}
