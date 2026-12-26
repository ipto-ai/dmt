// Address ranges are hints. They never prove which network or encryption is used.
export function addressHint(ip) {
  const [a, b] = ip.split(".").map(Number);
  if (a === 100 && b >= 64 && b < 128) return "shared range, may be Tailscale";
  if (a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168))
    return "private range, usually a local network";
  return "unrecognized range";
}
