#!/usr/bin/env python3
"""PostgreSQL consistent online backup. Retain the last 14 verified dumps."""
import argparse
import datetime
import pathlib
import os
import subprocess
import urllib.parse

def load_database_url(root):
    value = os.environ.get('DATABASE_URL')
    if not value and (root / '.env').exists():
        for line in (root / '.env').read_text(encoding='utf-8').splitlines():
            if line.startswith('DATABASE_URL='):
                value = line.split('=', 1)[1].strip().strip('"\'')
                break
    return value


def postgres_command(tool, env):
    container = env.get('PG_DOCKER_CONTAINER')
    return ['docker', 'exec', '-i', '-e', 'PGPASSWORD', container, tool] if container else [tool]


def connection(url):
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme not in ('postgres', 'postgresql') or not parsed.hostname or not parsed.path.strip('/'):
        raise ValueError('Configurare DATABASE_URL PostgreSQL o usare --database.')
    env = os.environ.copy()
    if parsed.password is not None:
        env['PGPASSWORD'] = urllib.parse.unquote(parsed.password)
    username = urllib.parse.quote(urllib.parse.unquote(parsed.username or ''), safe='')
    host = parsed.hostname
    if ':' in host:
        host = '[' + host + ']'
    authority = (username + '@' if username else '') + host + (':' + str(parsed.port) if parsed.port else '')
    # Prisma's schema is a dump filter, not a libpq connection option.
    params = urllib.parse.parse_qs(parsed.query)
    schema = params.pop('schema', [None])[0]
    params.pop('connection_limit', None)
    params.pop('pool_timeout', None)
    sanitized = urllib.parse.urlunsplit(('postgresql', authority, parsed.path, urllib.parse.urlencode(params, doseq=True), ''))
    return sanitized, schema, env


def backup(database, destination):
    url, schema, env = connection(database or '')
    destination = pathlib.Path(destination).resolve()
    destination.mkdir(parents=True, exist_ok=True, mode=0o700)
    os.umask(0o077)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    target = destination / ('pastigare-' + stamp + '.dump')
    temporary = target.with_suffix('.tmp')
    try:
        args = postgres_command('pg_dump', env) + ['--dbname', url, '--format=custom', '--no-owner', '--no-acl']
        if schema:
            args += ['--schema', schema]
        with temporary.open('wb') as output:
            subprocess.run(args, env=env, stdout=output, check=True)
        with temporary.open('rb') as archive:
            result = subprocess.run(postgres_command('pg_restore', env) + ['--list'], env=env, stdin=archive, capture_output=True, check=True)
        if not result.stdout.strip():
            raise RuntimeError('Backup vuoto o non valido.')
        temporary.replace(target)
        for old in sorted(destination.glob('pastigare-*.dump'), reverse=True)[14:]:
            old.unlink()
        return target
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == '__main__':
    root = pathlib.Path(__file__).resolve().parent
    parser = argparse.ArgumentParser()
    parser.add_argument('--database', default=load_database_url(root))
    parser.add_argument('--destination', default=str(root / 'backups'))
    args = parser.parse_args()
    print('Backup verificato:', backup(args.database, args.destination))
