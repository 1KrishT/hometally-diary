from pathlib import Path
from base64 import b64encode
out=Path('layout.html').read_text()
for key,file in [('STYLE','style.css'),('ICONS','art.js'),('APP','app.js'),('PWA','pwa.js'),('SAFETY','safety.js'),('ROUTINE','routine.js'),('LEDGER','ledger.js'),('TOOLS','tools.js'),('GUIDE','guide.js')]:
 out=out.replace('@'+key+'@',Path(file).read_text())
for name in ['hi','nu']:
 out=out.replace('FONT'+name.upper(),b64encode(Path('fonts/'+name+'.woff').read_bytes()).decode())
out=out.replace('@LICENSES@','\n'.join(p.read_text() for p in sorted(Path('fonts').glob('*.txt'))))
# Include all deployed bytes when deciding whether to refresh the offline cache.
from hashlib import sha256
template=Path('worker-template.js').read_text()
digest=sha256(template.encode())
digest.update(out.encode())
for asset in sorted(Path('dist').rglob('*')):
 if asset.is_file() and asset.name not in ('sw.js','index.html'):
  digest.update(asset.as_posix().encode()+b'\0'+asset.read_bytes())
revision=digest.hexdigest()[:16]
Path('dist/index.html').write_text(out.replace('@VERSION@',revision))
Path('dist/sw.js').write_text(template.replace('@VERSION@',revision))
