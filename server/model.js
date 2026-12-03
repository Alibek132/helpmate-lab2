// Эти функции готовят данные для ответа API и не зависят от базы данных.
export function publicUser(user) {
  if (!user) return null;
  const { password_hash: _passwordHash, ...safeUser } = user;
  return safeUser;
}

export function parseProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    skills: JSON.parse(profile.skills || "[]"),
  };
}
