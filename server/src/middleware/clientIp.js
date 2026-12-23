import net from 'node:net';

// The address rate limits count by. On Render every request comes through Cloudflare, which writes
// the visitor's address into CF-Connecting-IP and replaces any value the visitor sent. req.ip is no
// use there: it is a Cloudflare address that changes from request to request, so nobody ever hit a limit.
// X-Forwarded-For is never read for this, because its left side is whatever the visitor typed.
// shortcut: on a host that is not behind Cloudflare set TRUST_CLOUDFLARE_IP=false, or anyone could send this header.
export function clientIp(req) {
  const cf = req.get('cf-connecting-ip')?.trim();
  if (cf && net.isIP(cf) && process.env.TRUST_CLOUDFLARE_IP !== 'false') return cf;
  return req.ip;
}
