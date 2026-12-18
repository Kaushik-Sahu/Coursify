function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function exactInsensitiveRegex(value = '') {
  return new RegExp(`^${escapeRegex(value.trim())}$`, 'i');
}

function roleLabel(role) {
  if (role === 'Admin') return 'Creator';
  if (role === 'SuperAdmin') return 'SuperAdmin';
  return 'User';
}

function roleSlug(role) {
  if (role === 'Admin') return 'admin';
  if (role === 'SuperAdmin') return 'superadmin';
  return 'user';
}

module.exports = { escapeRegex, exactInsensitiveRegex, roleLabel, roleSlug };
