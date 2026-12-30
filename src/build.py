"""Build one offline HTML. No dependency downloads or private test inputs."""
import re
from pathlib import Path
src=Path(__file__).resolve().parent
dest=src.parent/'index.html'
def load(name):
    return (src/name).read_text('utf-8')
def replace(match):
    name=match.group(1)
    if name.startswith('icon:'):
        return '<svg class="i" aria-hidden="true"><use href="#'+name[5:]+'"/></svg>'
    if name.endswith('.js'):
        return '\n'+load(name)+'\n'
    return render(load(name))
def render(body):
    return re.sub(r'@@([a-z0-9:.]+)@@',replace,body)
dest.parent.mkdir(exist_ok=True)
dest.write_text(render(load("page.html")),encoding="utf-8")
print(dest,dest.stat().st_size)

