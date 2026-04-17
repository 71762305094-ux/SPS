const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  console.log(`[AUTH] ${req.method} ${req.path} - Token: ${req.headers.authorization ? 'present' : 'missing'}`);
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    console.log(`[AUTH] No token provided for ${req.method} ${req.path}`);
    return res.status(401).json({ message: 'No token provided' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    console.log(`[AUTH] Authenticated user: ${req.user.id}, role: ${req.user.role} for ${req.method} ${req.path}`);
    next();
  } catch (error) {
    console.log(`[AUTH] Invalid token for ${req.method} ${req.path}:`, error.message);
    res.status(401).json({ message: 'Invalid token' });
  }
};

const requireRole = (role) => (req, res, next) => {
  if (req.user.role !== role) return res.status(403).json({ message: 'Access denied' });
  next();
};

module.exports = { auth, requireRole };
