export function databaseError(error) {
  const code =
    typeof error?.code === 'string' && /^[A-Z0-9_]{1,64}$/.test(error.code)
      ? error.code
      : 'UNKNOWN';
  const message = String(error?.message ?? '');
  if (
    [
      'SELF_SIGNED_CERT_IN_CHAIN',
      'DEPTH_ZERO_SELF_SIGNED_CERT',
      'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
      'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
    ].includes(code)
  )
    return (
      'TLS certificate verification failed [' +
      code +
      ']. Download the CA certificate from Supabase Database Settings → SSL configuration, then run npm run db:certificate -- "PATH-TO-CERTIFICATE". Keep TLS verification enabled.'
    );
  if (code === 'CERT_HAS_EXPIRED')
    return 'The database certificate has expired. Download the current CA certificate from Supabase and check the computer clock.';
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID')
    return 'The TLS certificate does not match the hostname. Copy the exact pooler hostname from Supabase Connect.';
  if (/tenant\s*(?:\/|or)\s*user\b.*?not\s+found/i.test(message))
    return (
      'Supabase could not find the configured project/login [' +
      code +
      ']. Check whether the project is paused and resume it in the dashboard. If it is active, copy its current Transaction pooler connection details again.'
    );
  if (
    code === '28P01' ||
    code === '28000' ||
    /password authentication failed/i.test(message)
  )
    return (
      'Database authentication failed [' +
      code +
      ']. Check the project-specific pooler username and database password in your private configuration.'
    );
  if (
    [
      'CONNECT_TIMEOUT',
      'ETIMEDOUT',
      'ECONNREFUSED',
      'ENOTFOUND',
      'EAI_AGAIN',
      'ECONNRESET',
    ].includes(code)
  )
    return (
      'Database network connection failed [' +
      code +
      ']. Check the pooler host/port, project status and network restrictions. Run npm run db:diagnose for a read-only network/TLS check.'
    );
  if (code === 'ENOENT')
    return 'A required local file is missing. Check DATABASE_CA_FILE in .env.server and the downloaded certificate path.';
  if (code === '42501')
    return 'Database permission denied [42501]. Run setup with the project owner database connection.';
  if (message.startsWith('An applied migration changed:'))
    return 'An applied migration checksum changed. Restore the applied SQL file and put new changes in a new migration.';
  if (
    /Fill DATABASE_URL|DATABASE_URL must|Check the database URL/.test(message)
  )
    return 'Database configuration is missing or invalid. Configure DATABASE_URL locally using SUPABASE-SETUP.md.';
  return (
    'Database operation failed [' +
    code +
    ']. No credentials or raw server messages were printed. See SUPABASE-SETUP.md.'
  );
}
