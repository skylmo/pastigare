"""Integration test using local PostgreSQL CLI or PG_DOCKER_CONTAINER."""
import importlib.util
import os
import pathlib
import subprocess
import tempfile
import uuid

root = pathlib.Path(__file__).resolve().parents[1]
(root / 'artifacts').mkdir(exist_ok=True)
spec = importlib.util.spec_from_file_location('backup', root / 'deploy/backup.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
configured = os.environ.get('TEST_DATABASE_URL') or module.load_database_url(root)
url, _, env = module.connection(configured)
parsed = module.urllib.parse.urlsplit(url)
if parsed.hostname not in ('localhost', '127.0.0.1', '::1'):
    raise RuntimeError('Collaudo backup consentito solo su PostgreSQL locale.')
name = 'pastigare_test_backup_' + uuid.uuid4().hex
restored = name + '_restore'
server = module.urllib.parse.urlunsplit(parsed._replace(path='/postgres'))
source = module.urllib.parse.urlunsplit(parsed._replace(path='/' + name))
destination = module.urllib.parse.urlunsplit(parsed._replace(path='/' + restored))


def sql(db, statement):
    return subprocess.run(module.postgres_command('psql', env) + ['--dbname', db, '-X', '-v', 'ON_ERROR_STOP=1', '-tA'], input=statement, text=True, capture_output=True, env=env, check=True).stdout.strip()


try:
    sql(server, 'CREATE DATABASE "' + name + '";')
    sql(server, 'CREATE DATABASE "' + restored + '";')
    sql(source, "CREATE TABLE meals (id INTEGER PRIMARY KEY, code TEXT, collected BOOLEAN); INSERT INTO meals VALUES (1, 'CODICE-VERIFICABILE', true);")
    with tempfile.TemporaryDirectory(prefix='backup-test-', dir=root / 'artifacts') as folder:
        backup = module.backup(source, folder)
        with backup.open('rb') as archive:
            subprocess.run(module.postgres_command('pg_restore', env) + ['--dbname', destination, '--no-owner', '--no-acl', '--exit-on-error'], stdin=archive, env=env, check=True)
        assert sql(destination, 'SELECT id,code,collected FROM meals;') == '1|CODICE-VERIFICABILE|t'
        try:
            missing = module.urllib.parse.urlunsplit(parsed._replace(path='/pastigare_test_missing_' + uuid.uuid4().hex))
            module.backup(missing, folder)
            raise AssertionError('Backup inesistente riuscito')
        except subprocess.CalledProcessError:
            pass
        assert backup.exists()
        assert not list(pathlib.Path(folder).glob('*.tmp'))
finally:
    for database in (restored, name):
        assert database.startswith('pastigare_test_backup_') and database.replace('_', '').isalnum()
        sql(server, 'DROP DATABASE IF EXISTS "' + database + '" WITH (FORCE);')
print('PASS: backup PostgreSQL, ripristino dati e conservazione su errore.')
