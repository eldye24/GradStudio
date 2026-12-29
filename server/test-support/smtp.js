import { createServer } from 'node:net';

// Offline SMTP peer: rejection before DATA, lost acknowledgment after DATA, or success.
export async function smtpPeer(t, mode = 'ok') {
  const messages = [],
    sockets = new Set();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    if (mode === 'hang') return;
    socket.write('220 local test\r\n');
    let buffer = '',
      data = false,
      body = '';
    socket.on('data', (chunk) => {
      buffer += chunk.toString();
      let i;
      while ((i = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (data) {
          if (line !== '.') {
            body += line + '\r\n';
            continue;
          }
          messages.push(body);
          data = false;
          if (mode === 'lost') {
            socket.destroy();
            return;
          }
          socket.write('250 queued\r\n');
        } else if (/^(EHLO|HELO)/.test(line)) socket.write('250 local\r\n');
        else if (/^MAIL/.test(line))
          socket.write(mode === 'refuse' ? '550 rejected\r\n' : '250 OK\r\n');
        else if (/^RCPT/.test(line)) socket.write('250 OK\r\n');
        else if (line === 'DATA') {
          data = true;
          socket.write('354 Send message\r\n');
        } else if (line === 'QUIT') socket.end('221 bye\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    for (const s of sockets) s.destroy();
    await new Promise((resolve) => server.close(resolve));
  });
  return { port: server.address().port, messages };
}
