
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verificar autenticación
async function auth(req, res, next) {
    try {
        const token = req.headers.authorization?.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                error: "No autorizado"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(401).json({
                error: "Usuario no encontrado"
            });
        }

        req.user = user;
        next();

    } catch (error) {
        return res.status(401).json({
            error: "Token inválido o expirado"
        });
    }
}

// Verificar rol del usuario
function onlyRole(role) {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).json({
                error: "No tienes permisos"
            });
        }

        next();
    };
}

module.exports = { auth, onlyRole };
