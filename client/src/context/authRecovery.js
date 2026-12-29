export function shouldClearRejectedSession(
  requestToken,
  activeToken,
  storedToken,
) {
  return Boolean(
    requestToken &&
      requestToken === activeToken &&
      (!storedToken || requestToken === storedToken),
  );
}
