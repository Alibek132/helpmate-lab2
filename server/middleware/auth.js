import jwt from "jsonwebtoken";

const jwtSecret = () => process.env.JWT_SECRET || "helpmate-local-development-secret";

export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, jwtSecret(), {
    expiresIn: "8h",
  });
}

export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) {
    return res.status(401).json({ error: "Сначала войдите в аккаунт." });
  }

  try {
    req.user = jwt.verify(token, jwtSecret());
    return next();
  } catch {
    return res.status(401).json({ error: "Сессия закончилась. Войдите снова." });
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error: "Для этого действия нужна другая роль аккаунта." });
    }
    return next();
  };
}
