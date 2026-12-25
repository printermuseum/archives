import test from 'node:test';
import assert from 'node:assert/strict';
import { markdown } from '../../site/md.mjs';

test('guides: lists hold code, tables and links work, HTML is shown as text', () => {
  const h = markdown('## Two words\n\nHello `a|b<c>` **bold** <script>x</script>\nmore\n\n1. First:\n\n   ```bash\n   run it\n     deeper\n   ```\n\n2. Second\n   - in\n   - side\n3. Third\n\n| A | B |\n|---|---|\n| [x](https://e.com/a_(b)) | `y` |\n\n- one\n- two');
  assert.match(h, /<h2 id="two-words">/);
  assert.match(h, /<code>a\|b&lt;c&gt;<\/code> <strong>bold<\/strong> &lt;script&gt;/);
  assert.equal(h.match(/<ol/g).length, 1);
  assert.match(h, /<li>First:\n<pre tabindex="0"><code>run it\n  deeper<\/code><\/pre><\/li><li>Second\n<ul><li>in<\/li><li>side<\/li><\/ul><\/li><li>Third<\/li>/);
  assert.match(h, /<th scope="col">A<\/th>/);
  assert.match(h, /<ul><li>one<\/li><li>two<\/li><\/ul>$/);
  assert.ok(!markdown('[x](javascript:alert(1))').includes('<a'));
});
