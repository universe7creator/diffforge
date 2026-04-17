module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-License-Key');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { text1, text2, mode = 'line', format = 'html' } = req.body || {};

    if (typeof text1 !== 'string' || typeof text2 !== 'string') {
      return res.status(400).json({ error: 'Both text1 and text2 are required' });
    }

    // Diff algoritması
    const diff = computeDiff(text1, text2, mode);

    const result = {
      mode,
      stats: {
        additions: diff.filter(d => d.type === 'added').length,
        deletions: diff.filter(d => d.type === 'removed').length,
        unchanged: diff.filter(d => d.type === 'unchanged').length,
        total: diff.length
      },
      diff: format === 'html' ? renderHtml(diff, mode) : diff
    };

    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

function computeDiff(text1, text2, mode) {
  const tokens1 = tokenize(text1, mode);
  const tokens2 = tokenize(text2, mode);

  // Myers diff algorithm (simplified)
  const result = [];
  const matrix = [];
  const m = tokens1.length;
  const n = tokens2.length;

  // Initialize matrix
  for (let i = 0; i <= m; i++) {
    matrix[i] = new Array(n + 1).fill(0);
  }

  // Fill matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (tokens1[i - 1] === tokens2[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1] + 1;
      } else {
        matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
      }
    }
  }

  // Backtrack
  let i = m, j = n;
  const changes = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && tokens1[i - 1] === tokens2[j - 1]) {
      changes.unshift({ type: 'unchanged', old: tokens1[i - 1], new: tokens2[j - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
      changes.unshift({ type: 'added', old: null, new: tokens2[j - 1] });
      j--;
    } else {
      changes.unshift({ type: 'removed', old: tokens1[i - 1], new: null });
      i--;
    }
  }

  return changes;
}

function tokenize(text, mode) {
  if (mode === 'character') {
    return text.split('');
  } else if (mode === 'word') {
    return text.split(/(\s+)/);
  } else {
    // line mode (default)
    const lines = text.split('\n');
    return lines.map((line, i) => i < lines.length - 1 ? line + '\n' : line);
  }
}

function renderHtml(diff, mode) {
  const separator = mode === 'character' ? '' : (mode === 'word' ? '' : '');

  let oldHtml = '';
  let newHtml = '';
  let unifiedHtml = '';

  diff.forEach(change => {
    const oldContent = escapeHtml(change.old || '');
    const newContent = escapeHtml(change.new || '');

    if (change.type === 'unchanged') {
      oldHtml += `<span class="unchanged">${oldContent}</span>`;
      newHtml += `<span class="unchanged">${newContent}</span>`;
      unifiedHtml += `<span class="unchanged">${newContent}</span>`;
    } else if (change.type === 'removed') {
      oldHtml += `<span class="removed">${oldContent}</span>`;
      unifiedHtml += `<span class="removed">-${oldContent}</span>`;
    } else if (change.type === 'added') {
      newHtml += `<span class="added">${newContent}</span>`;
      unifiedHtml += `<span class="added">+${newContent}</span>`;
    }
  });

  return {
    sideBySide: { old: oldHtml, new: newHtml },
    unified: unifiedHtml
  };
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
