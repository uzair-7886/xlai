// Excelize (Go, BSD-3) — fallback A in docs/04 §2. Needs a small Go CLI; not built yet because the
// Go toolchain is not installed on the spike machine. Only needed if IronCalc fails gate G0.
import { execFileSync } from 'node:child_process';

function goVersion() {
  try {
    return execFileSync('go', ['version'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

export default {
  id: 'excelize',
  name: 'Excelize',
  version: '—',
  license: 'BSD-3-Clause',
  readsXlsx: true,
  evaluatesOnLoad: false,

  available() {
    const go = goVersion();
    if (!go) return { ok: false, reason: 'Go toolchain not installed; the Excelize CLI was not built' };
    return { ok: false, reason: `${go} found, but the Excelize CLI adapter is not written yet` };
  },
};
