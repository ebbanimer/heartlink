import net from 'node:net';
import tls from 'node:tls';
export function verifyDatabaseTls(
  connectionString,
  options = {},
  timeout = 10000,
) {
  const url = new URL(connectionString);
  return new Promise((resolve, reject) => {
    let finished = false,
      secure;
    const socket = net.connect({
      host: url.hostname,
      port: Number(url.port || 5432),
    });
    const timer = setTimeout(() => {
      const error = Error('Database TLS negotiation timed out');
      error.code = 'CONNECT_TIMEOUT';
      finish(error);
    }, timeout);
    function finish(error) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      secure?.destroy();
      socket.destroy();
      if (error) reject(error);
      else resolve();
    }
    socket.once('error', finish);
    socket.once('connect', () =>
      socket.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47])),
    );
    socket.once('data', (data) => {
      if (data[0] !== 83) {
        const error = Error('Database requires TLS support');
        error.code = 'TLS_NOT_SUPPORTED';
        finish(error);
        return;
      }
      secure = tls.connect(
        {
          socket,
          servername: url.hostname,
          ...(typeof options.ssl === 'object' && options.ssl.ca
            ? { ca: options.ssl.ca }
            : {}),
          rejectUnauthorized: true,
        },
        () => finish(),
      );
      secure.once('error', finish);
    });
  });
}
